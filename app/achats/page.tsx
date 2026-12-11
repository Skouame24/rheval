// ============================================================
// app/achats/page.tsx — accueil de l'application Demandes d'achat
// Salutation comme le portail, ce qui attend la personne, ses demandes
// en cours, et le circuit qu'une demande va suivre.
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { LIEN_PRIMAIRE, LIEN_SECONDAIRE, ListeDemandes } from "@/features/achats/components/Elements";
import { STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

function salutation(): string {
  const h = new Date().getHours();
  return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour";
}

export default function AccueilAchats() {
  const { profil, chargement } = useAchats();
  const mes = useDemandes("mes", !!profil);
  const aTraiter = useDemandes("a-traiter", !!profil);

  if (chargement || !profil) return <Chargement nombre={2} />;
  const enCours = mes.demandes?.filter((d) => !STATUTS_CLOS.includes(d.statut)) ?? null;
  const aCorriger = enCours?.filter((d) => d.statut === "RETOURNEE" && d.demandeurId === profil.id).length ?? 0;
  const urgentes = aTraiter.demandes ?? [];
  const prenom = (profil.nom ?? "").trim().split(/\s+/)[0];
  const aujourdhui = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const resume =
    enCours === null
      ? "Exprimez un besoin en matériel et suivez-le jusqu'à sa remise."
      : enCours.length === 0
        ? "Aucune demande en cours. Un besoin en matériel ? Décrivez-le, sans prix : le service Achats s'en charge."
        : `${enCours.length} demande${enCours.length > 1 ? "s" : ""} en cours${aCorriger ? `, dont ${aCorriger} à corriger` : ""}.`;

  const circuit = [
    { qui: "Vous", quoi: "Décrivez le besoin, sans prix" },
    { qui: profil.superieur?.nom ?? "Votre N+1", quoi: "Confirme le besoin" },
    { qui: "Ressources humaines", quoi: "Selon le matériel" },
    { qui: "Service Achats", quoi: "Trouve le prix, avec devis" },
    { qui: "Finance", quoi: "Valide le budget" },
    { qui: "Service Achats", quoi: "Commande et vous remet le matériel" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Salutation */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between pt-1 sm:pt-3 animate-fade-in">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-400 first-letter:uppercase">{aujourdhui}</p>
          <h1 className="mt-1 text-[28px] sm:text-[36px] leading-tight font-black tracking-tight text-slate-900 truncate">
            {salutation()} {prenom}
            <span className="text-[#F0822A]">.</span>
          </h1>
          <p className="mt-1.5 text-sm sm:text-[15px] text-slate-600 max-w-xl">{resume}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <Link href="/achats/nouvelle" className={`${LIEN_PRIMAIRE} h-11 px-5`}>
            Exprimer un besoin
          </Link>
          <Link href="/achats/demandes" className={`${LIEN_SECONDAIRE} h-11 px-5`}>
            Mes demandes
          </Link>
        </div>
      </section>

      {/* Ce qui attend la personne connectée */}
      {urgentes.length > 0 && (
        <section className="bg-slate-900 text-white">
          <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
            <div className="flex items-center gap-3">
              <span className="relative flex w-2.5 h-2.5">
                <span className="absolute inset-0 bg-[#F0822A] motion-safe:animate-ping opacity-60" />
                <span className="relative w-2.5 h-2.5 bg-[#F0822A]" />
              </span>
              <p className="text-[15px] font-bold">
                {urgentes.length} demande{urgentes.length > 1 ? "s attendent" : " attend"} votre décision
              </p>
            </div>
            <Link href="/achats/a-traiter" className="h-9 px-4 inline-flex items-center bg-[#F0822A] hover:bg-[#D96F1D] text-[13px] font-bold transition-colors">
              Tout traiter
            </Link>
          </div>
          <ul className="divide-y divide-white/10">
            {urgentes.slice(0, 3).map((d) => (
              <li key={d.id}>
                <Link href={`/achats/demandes/${d.id}`} className="group px-5 sm:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-white/5 transition-colors">
                  <span className="font-mono text-[11px] text-slate-400 w-28 shrink-0">{d.numero}</span>
                  <span className="flex-1 min-w-0 truncate text-[13px] font-semibold">{d.objet}</span>
                  <span className="text-[12px] text-slate-400">{d.demandeurNom}</span>
                  {(d.urgence === "HAUTE" || d.urgence === "CRITIQUE") && <span className="text-[11px] font-bold text-red-300">{d.urgence === "CRITIQUE" ? "Bloquante" : "Urgente"}</span>}
                  <span className="text-[12px] font-bold text-[#F0822A] group-hover:underline">Ouvrir</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!profil.superieur && (
        <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 p-4 flex gap-3 text-sm text-amber-900">
          <IconeAttention className="shrink-0 text-amber-600" />
          <p>
            Aucun responsable (N+1) n&apos;est renseigné pour vous dans l&apos;annuaire. Une demande doit d&apos;abord être validée par votre N+1 : prévenez les
            ressources humaines pour qu&apos;elles complètent l&apos;annuaire.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
        {/* Demandes en cours */}
        <section className="bg-white border border-slate-200">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-bold text-slate-900">Mes demandes en cours</h2>
            <Link href="/achats/demandes" className="text-[12px] font-bold text-[#C25E00] hover:underline">
              Tout voir
            </Link>
          </div>
          {enCours === null ? (
            <div className="p-5">
              <Chargement nombre={2} />
            </div>
          ) : enCours.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-bold text-slate-800">Rien en cours</p>
              <p className="text-[13px] text-slate-500 mt-1">Un ordinateur qui fatigue, un écran en plus, une chaise ? Décrivez le besoin, on s&apos;occupe du reste.</p>
              <Link href="/achats/nouvelle" className={`${LIEN_PRIMAIRE} mt-4`}>
                Exprimer un besoin
              </Link>
            </div>
          ) : (
            <ListeDemandes demandes={enCours.slice(0, 5)} moi={profil.id} />
          )}
        </section>

        {/* Le circuit */}
        <aside className="bg-white border border-slate-200">
          <h2 className="px-5 py-3.5 border-b border-slate-100 text-[15px] font-bold text-slate-900">Le chemin d&apos;une demande</h2>
          <ol className="p-5 flex flex-col">
            {circuit.map((e, i) => (
              <li key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={`w-6 h-6 shrink-0 flex items-center justify-center text-[11px] font-black ${i === 0 ? "bg-[#F0822A] text-white" : "bg-white border-2 border-slate-200 text-slate-500"}`}>{i + 1}</span>
                  {i < circuit.length - 1 && <span aria-hidden className="w-0.5 flex-1 min-h-3 bg-slate-200" />}
                </div>
                <div className="pb-3.5 min-w-0">
                  <p className="text-[13px] font-bold text-slate-900 leading-6 truncate">{e.qui}</p>
                  <p className="text-[12px] text-slate-500">{e.quoi}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="px-5 pb-5 -mt-1 text-[12px] text-slate-500">Chaque étape peut vous renvoyer la demande avec un motif. Une notification vous prévient à chaque changement.</p>
        </aside>
      </div>
    </div>
  );
}
