// ============================================================
// app/achats/page.tsx — tableau de bord Demandes d'achat
// Chiffres clés, chaque demande posée sur son étape du circuit,
// activité de l'entreprise et budget pour les rôles de gestion,
// dernières mises à jour.
// ============================================================

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  achatsApi,
  type DemandeAchat,
  type LigneBudgetaire,
} from "@/lib/api/achats.api";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import {
  BadgeUrgence,
  LIEN_PRIMAIRE,
  LIEN_SECONDAIRE,
  lienDemande,
  phraseDemande,
} from "@/features/achats/components/Elements";
import { STATUTS_CLOS, fcfa } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

/** Les étapes du circuit, dans l'ordre, et les statuts qui y correspondent */
const COLONNES: Array<{
  cle: string;
  titre: string;
  qui: string;
  statuts: string[];
}> = [
  {
    cle: "vous",
    titre: "Chez vous",
    qui: "À corriger ou envoyer",
    statuts: ["BROUILLON", "RETOURNEE"],
  },
  {
    cle: "n1",
    titre: "Responsable",
    qui: "Confirme le besoin",
    statuts: ["SOUMISE", "EN_VALIDATION_N1"],
  },
  {
    cle: "rh",
    titre: "RH",
    qui: "Vérifie selon le poste",
    statuts: ["EN_VALIDATION_RH"],
  },
  {
    cle: "prix",
    titre: "Prix",
    qui: "Achats cherche le prix",
    statuts: ["EN_CHIFFRAGE"],
  },
  {
    cle: "budget",
    titre: "Budget",
    qui: "Finance valide",
    statuts: ["EN_VALIDATION_FINANCE", "EN_VALIDATION_DG"],
  },
  {
    cle: "commande",
    titre: "Commande",
    qui: "Achats commande",
    statuts: ["APPROUVEE"],
  },
  {
    cle: "livraison",
    titre: "Livraison",
    qui: "Arrivée et remise",
    statuts: ["COMMANDEE", "RECEPTIONNEE"],
  },
];
const STATUTS_ENGAGES = ["APPROUVEE", "COMMANDEE", "RECEPTIONNEE", "LIVREE"];

function joursDepuis(iso: string): number {
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000),
  );
}
function ilYa(iso: string): string {
  const j = joursDepuis(iso);
  return j === 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} j`;
}
function salutation(): string {
  const h = new Date().getHours();
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

/** Fait défiler un nombre de 0 à sa valeur (une fois, au chargement) */
function useCompteur(cible: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const immediat = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let image = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      const p = immediat ? 1 : Math.min(1, (t - debut) / 700);
      setN(Math.round(cible * (1 - Math.pow(1 - p, 3))));
      if (p < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [cible]);
  return n;
}

function Nombre({ valeur }: { valeur: number }) {
  return <>{useCompteur(valeur)}</>;
}

/* ── Chiffre clé ── */
function Chiffre({
  valeur,
  libelle,
  href,
  ton = "neutre",
}: {
  valeur: React.ReactNode;
  libelle: string;
  href?: string;
  ton?: "neutre" | "alerte" | "action" | "ok";
}) {
  const couleur = {
    neutre: "text-slate-900",
    alerte: "text-red-600",
    action: "text-[#F0822A]",
    ok: "text-emerald-700",
  }[ton];
  const contenu = (
    <>
      <span
        className={`block text-[30px] leading-none font-black tracking-tight ${couleur}`}
      >
        {typeof valeur === "number" ? <Nombre valeur={valeur} /> : valeur}
      </span>
      <span className="block mt-2 text-[12px] font-semibold text-slate-500">
        {libelle}
      </span>
    </>
  );
  return href ? (
    <Link
      href={href}
      className="block px-5 sm:px-6 py-4 hover:bg-orange-50/50 transition-colors"
    >
      {contenu}
    </Link>
  ) : (
    <div className="px-5 sm:px-6 py-4">{contenu}</div>
  );
}

/* ── Le tableau : une colonne par étape, chaque demande à sa place ── */
function TableauCircuit({ demandes, moi }: { demandes: DemandeAchat[]; moi?: string }) {
  return (
    <div className="overflow-x-auto [scrollbar-width:thin]">
      <ol className="grid grid-cols-7 min-w-[980px] divide-x divide-slate-100">
        {COLONNES.map((c, i) => {
          const ici = demandes.filter((d) => c.statuts.includes(d.statut));
          const chezVous = c.cle === "vous";
          const actif = ici.length > 0;
          return (
            <li key={c.cle} className="flex flex-col min-w-0">
              <div
                className={`px-3 pt-3 pb-2.5 border-t-[3px] ${actif ? (chezVous ? "border-t-red-500" : "border-t-[#F0822A]") : "border-t-slate-200"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[13px] font-bold ${actif ? "text-slate-900" : "text-slate-400"}`}
                  >
                    {!chezVous && (
                      <span className="font-mono text-[10px] text-slate-400 mr-1">
                        {i}
                      </span>
                    )}
                    {c.titre}
                  </span>
                  <span
                    className={`min-w-5 h-5 px-1 flex items-center justify-center text-[11px] font-black ${actif ? (chezVous ? "bg-red-600 text-white" : "bg-slate-900 text-white") : "bg-slate-100 text-slate-400"}`}
                  >
                    {ici.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">{c.qui}</p>
              </div>
              <div className="flex-1 px-2 pb-3 flex flex-col gap-2 min-h-24">
                {ici.length === 0 ? (
                  <span
                    className="flex-1 border border-dashed border-slate-200"
                    aria-hidden
                  />
                ) : (
                  ici.map((d, k) => {
                    const j = joursDepuis(d.updatedAt);
                    return (
                      <Link
                        key={d.id}
                        href={lienDemande(d, moi)}
                        style={{ animationDelay: `${120 + i * 70 + k * 50}ms` }}
                        className={`group block bg-white border p-2.5 motion-safe:animate-[achats-monte_380ms_cubic-bezier(.2,.7,.3,1)_both] hover:-translate-y-0.5 hover:border-[#F0822A] hover:shadow-[0_6px_16px_-10px_rgba(15,23,42,0.35)] transition-all ${chezVous ? "border-red-200" : "border-slate-200"}`}
                      >
                        <span className="block text-[12px] font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#C25E00]">
                          {d.objet || "Sans article"}
                        </span>
                        <span className="mt-1.5 flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] text-slate-400 truncate">
                            {d.numero ?? "Brouillon"}
                          </span>
                          <span
                            className={`text-[10px] font-bold whitespace-nowrap ${j >= 5 ? "text-red-600" : "text-slate-500"}`}
                          >
                            {j === 0 ? "auj." : `${j} j`}
                          </span>
                        </span>
                        {(d.urgence === "HAUTE" ||
                          d.urgence === "CRITIQUE") && (
                          <span className="mt-1.5 block">
                            <BadgeUrgence urgence={d.urgence} />
                          </span>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ── Vue d'ensemble pour les rôles de gestion : volume par étape ── */
function FluxEntreprise({ demandes }: { demandes: DemandeAchat[] }) {
  const enCours = demandes.filter(
    (d) => !STATUTS_CLOS.includes(d.statut) && d.statut !== "BROUILLON",
  );
  const parEtape = COLONNES.slice(1).map((c) => ({
    ...c,
    n: enCours.filter((d) => c.statuts.includes(d.statut)).length,
  }));
  const max = Math.max(1, ...parEtape.map((e) => e.n));
  const annee = new Date().getFullYear();
  const engage = demandes
    .filter(
      (d) =>
        STATUTS_ENGAGES.includes(d.statut) &&
        new Date(d.soumiseLe ?? d.createdAt).getFullYear() === annee,
    )
    .reduce((t, d) => t + (d.montantFige ?? d.montantRetenu ?? 0), 0);
  const enRetard = enCours.filter(
    (d) => joursDepuis(d.updatedAt) >= 5 && d.statut !== "RETOURNEE",
  ).length;
  const remises = demandes.filter(
    (d) =>
      d.statut === "LIVREE" &&
      d.clotureeLe &&
      new Date(d.clotureeLe).getFullYear() === annee,
  ).length;

  return (
    <section className="bg-white border border-slate-200">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold text-slate-900">
          Toute l&apos;entreprise
        </h2>
        <Link
          href="/achats/toutes"
          className="text-[12px] font-bold text-[#C25E00] hover:underline"
        >
          Toutes les demandes
        </Link>
      </div>
      <dl className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-100 divide-x divide-slate-100">
        <div className="px-5 py-4">
          <dt className="text-[11px] font-semibold text-slate-500">En cours</dt>
          <dd className="text-[22px] font-black text-slate-900 leading-tight">
            {enCours.length}
          </dd>
        </div>
        <div className="px-5 py-4">
          <dt className="text-[11px] font-semibold text-slate-500">
            Bloquées depuis 5 j ou plus
          </dt>
          <dd
            className={`text-[22px] font-black leading-tight ${enRetard ? "text-red-600" : "text-slate-900"}`}
          >
            {enRetard}
          </dd>
        </div>
        <div className="px-5 py-4 border-t sm:border-t-0 border-slate-100">
          <dt className="text-[11px] font-semibold text-slate-500">
            Engagé en {annee}
          </dt>
          <dd className="text-[18px] font-black text-slate-900 leading-tight mt-1 whitespace-nowrap">
            {fcfa(engage)}
          </dd>
        </div>
        <div className="px-5 py-4 border-t sm:border-t-0 border-slate-100">
          <dt className="text-[11px] font-semibold text-slate-500">
            Matériel remis en {annee}
          </dt>
          <dd className="text-[22px] font-black text-emerald-700 leading-tight">
            {remises}
          </dd>
        </div>
      </dl>
      <ul className="p-5 flex flex-col gap-2.5">
        {parEtape.map((e) => (
          <li
            key={e.cle}
            className="grid grid-cols-[7.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-[12px]"
          >
            <span className="font-semibold text-slate-700 truncate">
              {e.titre}
            </span>
            <span className="h-2.5 bg-slate-100">
              <span
                className="block h-full bg-[#F0822A] origin-left motion-safe:animate-[achats-remplit_700ms_cubic-bezier(.2,.7,.3,1)_both]"
                style={{ width: `${(e.n / max) * 100}%` }}
              />
            </span>
            <span className="text-right font-black text-slate-900">{e.n}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Budget de l'exercice (Finance) ── */
function BudgetExercice() {
  const [lignes, setLignes] = useState<LigneBudgetaire[] | null>(null);
  useEffect(() => {
    let vivant = true;
    achatsApi
      .lignesBudgetaires(new Date().getFullYear())
      .then((l) => vivant && setLignes(l.filter((x) => x.actif)))
      .catch(() => vivant && setLignes([]));
    return () => {
      vivant = false;
    };
  }, []);
  if (!lignes) return null;
  const dotation = lignes.reduce((t, l) => t + l.dotation, 0);
  const consomme = lignes.reduce((t, l) => t + l.consomme, 0);
  return (
    <section className="bg-white border border-slate-200">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold text-slate-900">
          Budget {new Date().getFullYear()}
        </h2>
        <Link
          href="/achats/finance"
          className="text-[12px] font-bold text-[#C25E00] hover:underline"
        >
          Lignes budgétaires
        </Link>
      </div>
      {lignes.length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-slate-500">
          Aucune ligne budgétaire pour cet exercice. Créez-en une dans Finance.
        </p>
      ) : (
        <div className="p-5 flex flex-col gap-4">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              Consommé sur l&apos;ensemble
            </p>
            <p className="text-[20px] font-black text-slate-900">
              {dotation ? Math.round((consomme / dotation) * 100) : 0}
              <span className="text-[13px] text-slate-500"> %</span>
              <span className="ml-2 text-[12px] font-semibold text-slate-500">
                {fcfa(consomme)} sur {fcfa(dotation)}
              </span>
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {lignes.slice(0, 5).map((l) => {
              const taux = l.dotation
                ? Math.min(100, (l.consomme / l.dotation) * 100)
                : 0;
              return (
                <li key={l.id}>
                  <div className="flex justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-slate-800 truncate">
                      {l.libelle}
                    </span>
                    <span
                      className={`whitespace-nowrap font-bold ${taux >= 90 ? "text-red-600" : "text-slate-600"}`}
                    >
                      {fcfa(l.disponible)} dispo.
                    </span>
                  </div>
                  <span className="mt-1 block h-1.5 bg-slate-100">
                    <span
                      className={`block h-full ${taux >= 90 ? "bg-red-500" : taux >= 70 ? "bg-amber-500" : "bg-emerald-600"}`}
                      style={{ width: `${taux}%` }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function TableauDeBordAchats() {
  const { profil, chargement, aRole } = useAchats();
  const gestion = aRole(
    "RH",
    "ACHATS",
    "FINANCE",
    "DG",
    "AUDITEUR",
    "ADMIN_ACHATS",
  );
  const finance = aRole("FINANCE", "DG", "ADMIN_ACHATS", "AUDITEUR");
  const mes = useDemandes("mes", !!profil);
  const aTraiter = useDemandes("a-traiter", !!profil);
  const toutes = useDemandes("toutes", !!profil && gestion);

  if (chargement || !profil) return <Chargement nombre={2} />;
  const demandes = mes.demandes ?? [];
  const enCours = demandes.filter((d) => !STATUTS_CLOS.includes(d.statut));
  const aCorriger = demandes.filter(
    (d) => d.statut === "RETOURNEE" && d.demandeurId === profil.id,
  ).length;
  const annee = new Date().getFullYear();
  const remises = demandes.filter(
    (d) =>
      d.statut === "LIVREE" &&
      d.clotureeLe &&
      new Date(d.clotureeLe).getFullYear() === annee,
  ).length;
  const urgentes = aTraiter.demandes ?? [];
  const recentes = [...demandes]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const prenom = (profil.nom ?? "").trim().split(/\s+/)[0];
  const aujourdhui = new Date().toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Salutation et chiffres clés */}
      <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] animate-fade-in">
        <div className="p-5 sm:p-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-slate-400 first-letter:uppercase">
              {aujourdhui}
            </p>
            <h1 className="mt-1 text-[28px] sm:text-[34px] leading-tight font-black tracking-tight text-slate-900 truncate">
              {salutation()} {prenom}
              <span className="text-[#F0822A]">.</span>
            </h1>
            <p className="mt-1 text-[14px] text-slate-600">
              {urgentes.length > 0
                ? `${urgentes.length} demande${urgentes.length > 1 ? "s attendent" : " attend"} votre décision.`
                : enCours.length > 0
                  ? "Vos demandes avancent. Voici où elles en sont."
                  : "Un besoin en matériel ? Décrivez-le, le service Achats s'occupe du prix."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <Link
              href="/achats/nouvelle"
              className={`${LIEN_PRIMAIRE} h-11 px-5`}
            >
              Exprimer un besoin
            </Link>
            <Link
              href={urgentes.length ? "/achats/a-traiter" : "/achats/demandes"}
              className={`${LIEN_SECONDAIRE} h-11 px-5`}
            >
              {urgentes.length ? "Traiter" : "Mes demandes"}
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-100 divide-x divide-slate-100 [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-slate-100 lg:[&>*:nth-child(n+3)]:border-t-0">
          <Chiffre
            valeur={urgentes.length}
            libelle="Attendent votre décision"
            href="/achats/a-traiter"
            ton={urgentes.length ? "action" : "neutre"}
          />
          <Chiffre
            valeur={enCours.length}
            libelle="Mes demandes en cours"
            href="/achats/demandes"
          />
          <Chiffre
            valeur={aCorriger}
            libelle="À corriger"
            href="/achats/demandes"
            ton={aCorriger ? "alerte" : "neutre"}
          />
          <Chiffre
            valeur={remises}
            libelle={`Matériel reçu en ${annee}`}
            ton={remises ? "ok" : "neutre"}
          />
        </div>
      </section>

      {!profil.superieur && (
        <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 p-4 flex gap-3 text-sm text-amber-900">
          <IconeAttention className="shrink-0 text-amber-600" />
          <p>
            Aucun responsable n&apos;est renseigné pour vous dans
            l&apos;annuaire. Une demande doit d&apos;abord être validée par
            votre responsable : prévenez les ressources humaines.
          </p>
        </div>
      )}

      {/* Où en sont mes demandes */}
      <section className="bg-white border border-slate-200">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900">
              Où en sont mes demandes
            </h2>
            <p className="text-[12px] text-slate-500">
              Chaque demande est posée sur l&apos;étape où elle se trouve.
            </p>
          </div>
          <Link
            href="/achats/demandes"
            className="text-[12px] font-bold text-[#C25E00] hover:underline"
          >
            Toutes mes demandes
          </Link>
        </div>
        {mes.demandes === null ? (
          <div className="p-5">
            <Chargement nombre={1} />
          </div>
        ) : enCours.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-bold text-slate-800">
              Aucune demande en cours
            </p>
            <p className="text-[13px] text-slate-500 mt-1">
              Un ordinateur qui fatigue, un écran en plus, une chaise ? Décrivez
              le besoin, on s&apos;occupe du reste.
            </p>
            <Link href="/achats/nouvelle" className={`${LIEN_PRIMAIRE} mt-4`}>
              Exprimer un besoin
            </Link>
          </div>
        ) : (
          <TableauCircuit demandes={enCours} moi={profil.id} />
        )}
      </section>

      <div
        className={`grid gap-6 items-start ${gestion ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}
      >
        {gestion && toutes.demandes ? (
          <FluxEntreprise demandes={toutes.demandes} />
        ) : null}

        <div className="flex flex-col gap-6 min-w-0">
          {finance && <BudgetExercice />}

          {/* Dernières mises à jour : seulement s'il y en a */}
          {recentes.length > 0 && (
            <section className="bg-white border border-slate-200">
              <h2 className="px-5 py-3.5 border-b border-slate-100 text-[15px] font-bold text-slate-900">
                Dernières mises à jour
              </h2>
              <ol className="p-5 flex flex-col gap-4 relative">
                {recentes.map((d, i) => (
                  <li key={d.id} className="flex gap-3">
                    <span
                      className={`mt-1.5 w-2 h-2 shrink-0 ${i === 0 ? "bg-[#F0822A]" : d.statut === "RETOURNEE" ? "bg-red-500" : d.statut === "LIVREE" ? "bg-emerald-600" : "bg-slate-300"}`}
                      aria-hidden
                    />
                    <Link
                      href={lienDemande(d, profil.id)}
                      className="group min-w-0 flex-1"
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px] font-bold text-slate-900 truncate group-hover:text-[#C25E00]">
                          {d.objet}
                        </span>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {ilYa(d.updatedAt)}
                        </span>
                      </span>
                      <span
                        className={`block text-[12px] ${d.statut === "RETOURNEE" ? "text-red-700" : "text-slate-500"}`}
                      >
                        {phraseDemande(d, profil.id)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
