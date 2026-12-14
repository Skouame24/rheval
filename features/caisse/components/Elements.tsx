// ============================================================
// features/caisse/components/Elements.tsx
// Composants partagés : parcours du dossier (comme les congés),
// cartes de dossier en langage clair, boutons, cadres.
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import type { DemandeCaisse } from "@/lib/api/caisse.api";
import { LIBELLE_TYPE, STATUT, dateFr, fcfa, phraseStatut } from "../utils";
import { IconeBillets, IconeFacture, IconeRemboursement } from "./Icones";

export function BadgeStatut({ statut }: { statut: string }) {
  const s = STATUT[statut] ?? { libelle: statut, classe: "bg-slate-100 text-slate-700 border-slate-300" };
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-bold border whitespace-nowrap ${s.classe}`}>{s.libelle}</span>;
}

export function TitrePage({ titre, sousTitre, action }: { titre: string; sousTitre?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">{titre}</h1>
        {sousTitre && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{sousTitre}</p>}
      </div>
      {action}
    </div>
  );
}

export function Bouton({
  children,
  variante = "primaire",
  chargement = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primaire" | "secondaire" | "danger"; chargement?: boolean }) {
  const classes = {
    primaire: "bg-[#F0822A] hover:bg-[#d96f1c] text-white border-[#F0822A]",
    secondaire: "bg-white hover:bg-slate-50 text-slate-700 border-slate-300",
    danger: "bg-white hover:bg-red-50 text-red-700 border-red-300",
  }[variante];
  return (
    <button
      {...props}
      disabled={props.disabled || chargement}
      aria-busy={chargement || undefined}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${chargement ? "disabled:opacity-80 disabled:cursor-progress" : ""} ${classes} ${props.className ?? ""}`}
    >
      {chargement && <Rouet />}
      {children}
    </button>
  );
}

export function Carte({ titre, children, className = "" }: { titre?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-slate-200 ${className}`}>
      {titre && <h2 className="px-5 py-3 border-b border-slate-200 text-xs font-black uppercase tracking-wider text-slate-600">{titre}</h2>}
      <div className="p-5">{children}</div>
    </section>
  );
}

/* ── Chargement : des squelettes qui ont la forme du contenu attendu ── */

/** Un bloc gris parcouru d'un reflet, à la place d'un texte ou d'une image */
export function Os({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block relative overflow-hidden bg-slate-200/80 after:absolute after:inset-0 after:bg-gradient-to-r after:from-transparent after:via-white/70 after:to-transparent after:-translate-x-full motion-safe:after:animate-[caisse-reflet_1.4s_ease-in-out_infinite] ${className}`}
    />
  );
}

/** Petit cercle qui tourne, dans un bouton pendant un envoi */
export function Rouet({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 motion-safe:animate-[caisse-tourne_0.8s_linear_infinite] ${className}`} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function FriseSquelette({ taille }: { taille: string }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: 9 }).map((_, i) => (
        <React.Fragment key={i}>
          <Os className={`${taille} shrink-0`} />
          {i < 8 && <Os className="h-px flex-1" />}
        </React.Fragment>
      ))}
    </div>
  );
}

function SqueletteCarte() {
  return (
    <div className="bg-white border border-slate-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex gap-3 flex-1 min-w-0">
          <Os className="w-10 h-10 shrink-0" />
          <div className="flex-1 flex flex-col gap-2 pt-0.5">
            <Os className="h-2.5 w-24" />
            <Os className="h-3.5 w-3/5" />
            <Os className="h-2.5 w-40 max-w-full" />
          </div>
        </div>
        <Os className="h-5 w-28" />
      </div>
      <Os className="h-3 w-2/3 mt-4" />
      <div className="mt-4">
        <FriseSquelette taille="w-6 h-6" />
      </div>
    </div>
  );
}

function SqueletteTableau({ lignes }: { lignes: number }) {
  return (
    <div className="bg-white">
      <div className="grid grid-cols-[1.2fr_2fr_1fr_1fr] gap-4 pb-3 border-b border-slate-200">
        {[0, 1, 2, 3].map((i) => <Os key={i} className="h-2.5 w-2/3" />)}
      </div>
      {Array.from({ length: lignes }).map((_, i) => (
        <div key={i} className="grid grid-cols-[1.2fr_2fr_1fr_1fr] gap-4 py-3.5 border-b border-slate-100 items-center">
          <Os className="h-3 w-4/5" />
          <Os className={`h-3 ${i % 2 ? "w-3/5" : "w-4/5"}`} />
          <Os className="h-5 w-20 max-w-full" />
          <Os className="h-3 w-3/4 justify-self-end" />
        </div>
      ))}
    </div>
  );
}

function SqueletteDossier() {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white border border-slate-200 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 flex flex-col gap-2.5">
            <Os className="h-2.5 w-48 max-w-full" />
            <Os className="h-6 w-3/5" />
            <Os className="h-3 w-64 max-w-full" />
          </div>
          <Os className="h-7 w-36" />
        </div>
        <Os className="h-4 w-1/2 mt-5" />
        <div className="mt-5">
          <FriseSquelette taille="w-7 h-7" />
        </div>
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-4">
        <div className="bg-white border border-slate-200 p-5 flex flex-col gap-3">
          <Os className="h-3 w-32" />
          <Os className="h-10 w-full" />
          <Os className="h-3 w-3/4" />
          <Os className="h-3 w-2/3" />
        </div>
        <div className="bg-white border border-slate-200 p-5 flex flex-col gap-3">
          <Os className="h-3 w-24" />
          <Os className="h-12 w-full" />
          <Os className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Remplace le contenu pendant le chargement. Le squelette apparaît après un court instant,
 * pour ne pas clignoter quand la réponse arrive presque tout de suite.
 */
export function Chargement({ forme = "cartes", nombre = 3 }: { forme?: "cartes" | "tableau" | "dossier"; nombre?: number }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="motion-safe:animate-[caisse-apparition_300ms_ease-out_150ms_both]">
      <span className="sr-only">Chargement en cours…</span>
      {forme === "dossier" ? (
        <SqueletteDossier />
      ) : forme === "tableau" ? (
        <SqueletteTableau lignes={nombre + 2} />
      ) : (
        <div className="flex flex-col gap-3">
          {Array.from({ length: nombre }).map((_, i) => <SqueletteCarte key={i} />)}
        </div>
      )}
    </div>
  );
}

// ── Parcours du dossier, de gauche à droite (même présentation que les congés) ──

// Libellés repris mot pour mot du schéma métier de la DFC (Figure 1 · Avance de caisse)
const LIBELLE_ETAPE: Record<string, string> = { SUPERIEUR: "Supérieur hiérarchique", TRESORIER: "Trésorerie", DFC: "DFC", DG: "DG" };
const ACTEUR_AVAL: Record<string, string> = { CAISSIER: "Caissier", COMPTABLE: "Comptable" };

/**
 * Frise du dossier, dans l'ordre du schéma de la DFC, en mots simples :
 * la demande, une validation par niveau, puis le paiement en 4 gestes
 * (pièce de caisse, remise de l'argent, bon signé joint, comptabilisation).
 */
export function gestesPaiement(d: Pick<DemandeCaisse, "circuit" | "type">): Array<{ statut: string; label: string; qui: string; geste: string }> {
  const aval = ACTEUR_AVAL[d.circuit?.roleAval ?? (d.type === "AVANCE" ? "CAISSIER" : "COMPTABLE")];
  return [
    { statut: "APPROUVEE", label: "Pièce de caisse", qui: aval, geste: "Édite et imprime la pièce de caisse (numéro unique, à faire signer)" },
    { statut: "PIECE_EDITEE", label: "Remise de l'argent", qui: aval, geste: "Remet l'argent au bénéficiaire, qui signe le bon" },
    { statut: "FONDS_DECAISSES", label: "Bon signé joint", qui: aval, geste: "Scanne le bon signé et le joint au dossier" },
    { statut: "BON_ARCHIVE", label: "Comptabilisation", qui: "Comptable", geste: "Enregistre l'opération en comptabilité : le dossier est clos" },
  ];
}

export function Parcours({ d, compact = false, sansLibelle = false }: { d: Pick<DemandeCaisse, "statut" | "circuit" | "etape" | "superieurId" | "type">; compact?: boolean; sansLibelle?: boolean }) {
  const roles = (d.circuit?.etapes ?? [{ ordre: 1, role: "SUPERIEUR" }, { ordre: 2, role: "TRESORIER" }, { ordre: 3, role: "DFC" }, { ordre: 4, role: "DG" }])
    .slice()
    .sort((a, b) => a.ordre - b.ordre)
    .filter((e) => e.role !== "SUPERIEUR" || d.superieurId)
    .map((e) => e.role);
  const steps = [
    { label: "Demande", sous: "Demandeur" },
    ...roles.map((r) => ({ label: "Validation", sous: LIBELLE_ETAPE[r] ?? r })),
    ...gestesPaiement(d).map((g) => ({ label: g.label, sous: g.qui })),
  ];
  const iPiece = roles.length + 1;
  let courant: number;
  if (d.statut === "BROUILLON" || d.statut === "RETOURNEE") courant = 0;
  else if (d.statut.startsWith("EN_VALIDATION")) courant = Math.max(1, roles.findIndex((r) => r === d.etape?.role) + 1);
  else if (d.statut === "APPROUVEE") courant = iPiece;
  else if (d.statut === "PIECE_EDITEE") courant = iPiece + 1;
  else if (d.statut === "FONDS_DECAISSES") courant = iPiece + 2;
  else if (d.statut === "BON_ARCHIVE") courant = iPiece + 3;
  else if (d.statut === "COMPTABILISEE") courant = steps.length;
  else courant = -1; // annulée
  const retour = d.statut === "RETOURNEE";

  // Version des listes : une barre de segments et une seule ligne, la frise détaillée reste sur la fiche
  if (compact) {
    const annulee = courant === -1;
    const termine = courant >= steps.length;
    const libelle = annulee ? "Demande annulée" : termine ? "Terminé : dossier comptabilisé" : retour ? "À corriger par le demandeur" : steps[courant]!.label === "Validation" ? `Validation : ${steps[courant]!.sous}` : steps[courant]!.label;
    return (
      <div>
        <div className="flex gap-1" aria-hidden>
          {steps.map((s, i) => (
            <span
              key={`${s.label}-${i}`}
              className={`h-1.5 flex-1 ${
                annulee ? "bg-slate-200" : retour && i === 0 ? "bg-red-600" : i < courant && !retour ? "bg-slate-900" : i === courant ? "bg-[#F0822A]" : "bg-slate-200"
              }`}
            />
          ))}
        </div>
        <p className={`mt-1.5 text-xs text-slate-500 ${sansLibelle ? "sr-only" : ""}`}>
          {!annulee && !termine && <span className="font-semibold text-slate-700 tabular-nums">Étape {courant + 1} sur {steps.length} · </span>}
          {libelle}
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start overflow-x-auto pb-1">
      {steps.map((s, i) => {
        const fait = i < courant && !retour;
        const actif = i === courant;
        return (
          <React.Fragment key={`${s.label}-${i}`}>
            <div className="flex flex-col items-center text-center w-24 shrink-0">
              <div
                className={`w-7 h-7 flex items-center justify-center text-[11px] font-bold ${
                  actif && retour ? "bg-red-600 text-white" : fait ? "bg-slate-900 text-white" : actif ? "bg-[#F0822A] text-white" : "bg-white border border-slate-300 text-slate-400"
                }`}
              >
                {fait ? "✓" : actif && retour ? "!" : i + 1}
              </div>
              <span className={`mt-1.5 text-[11px] leading-tight font-semibold ${actif || fait ? "text-slate-900" : "text-slate-400"}`}>{s.label}</span>
              <span className="text-[10px] text-slate-500 leading-tight">{actif && retour ? "À corriger" : s.sous}</span>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 min-w-4 mt-3.5 ${i === iPiece - 1 ? "border-t-2 border-dashed" : "h-px"} ${i === iPiece - 1 ? (fait ? "border-slate-900" : "border-slate-300") : fait ? "bg-slate-900" : "bg-slate-200"}`}
                title={i === iPiece - 1 ? "Demande approuvée" : undefined} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * Où ouvrir un dossier. « Mes demandes » ne montre que les demandes de la
 * personne connectée ; celles des autres s'ouvrent dans la rubrique de travail
 * d'où l'on vient (À faire par défaut), pour que le menu reste juste.
 */
export function lienDossier(d: Pick<DemandeCaisse, "id" | "demandeurId">, moi?: string, rubrique?: string): string {
  if (rubrique) return `${rubrique}/${d.id}`;
  return d.demandeurId === moi ? `/caisse/demandes/${d.id}` : `/caisse/a-faire/${d.id}`;
}

/** Un dossier en carte : quoi, combien, où il en est (phrase), parcours */
export function CarteDossier({ d, moi, montrerDemandeur = false, pied, rubrique }: { d: DemandeCaisse; moi?: string; montrerDemandeur?: boolean; pied?: React.ReactNode; rubrique?: string }) {
  const enAttenteDeMoi = d.statut === "RETOURNEE" && d.demandeurId === moi;
  return (
    <article className={`bg-white border ${enAttenteDeMoi ? "border-red-300" : "border-slate-200"} hover:border-[#F0822A] transition-colors`}>
      <Link href={lienDossier(d, moi, rubrique)} className="block p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex gap-3 min-w-0">
          <div className="w-10 h-10 shrink-0 flex items-center justify-center bg-orange-50 text-[#F0822A] border border-orange-100">
            {d.type === "AVANCE" ? <IconeBillets /> : d.type === "REMBOURSEMENT" ? <IconeRemboursement /> : <IconeFacture />}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C25E00]">{LIBELLE_TYPE[d.type]}</p>
            <p className="font-bold text-slate-900 truncate mt-0.5">{d.motif}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {montrerDemandeur && d.demandeurNom ? `${d.demandeurNom} · ` : ""}
              {d.reference} · {dateFr(d.soumiseLe ?? d.createdAt)}
            </p>
          </div>
          </div>
          <p className="text-lg font-black whitespace-nowrap">{fcfa(d.montant)}</p>
        </div>
        <p className={`text-sm mt-3 ${enAttenteDeMoi ? "text-red-700 font-semibold" : "text-slate-700"}`}>{phraseStatut(d, moi)}</p>
        <div className="mt-3">
          <Parcours d={d} compact />
        </div>
      </Link>
      {pied && <div className="border-t border-slate-100 px-4 py-3">{pied}</div>}
    </article>
  );
}

/** Tableau compact, pour les listes longues de la DFC et de la comptabilité */
export function TableauDemandes({ demandes, vide, montrerDemandeur = false }: { demandes: DemandeCaisse[]; vide: string; montrerDemandeur?: boolean }) {
  if (demandes.length === 0) return <p className="text-sm text-slate-500 py-6 text-center">{vide}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[12px] font-semibold text-slate-500 border-b border-slate-200">
            <th className="py-2.5 pr-3">Référence</th>
            <th className="py-2 pr-3">Type</th>
            {montrerDemandeur && <th className="py-2 pr-3">Demandeur</th>}
            <th className="py-2 pr-3">Motif</th>
            <th className="py-2 pr-3 text-right">Montant</th>
            <th className="py-2 pr-3">Où en est-il ?</th>
            <th className="py-2">Date</th>
          </tr>
        </thead>
        <tbody>
          {demandes.map((d) => (
            <tr key={d.id} className="border-b border-slate-100 hover:bg-orange-50/40">
              <td className="py-2.5 pr-3 font-mono text-xs">
                <Link href={`/caisse/gestion/${d.id}`} className="text-[#C25E00] font-bold hover:underline">{d.reference}</Link>
              </td>
              <td className="py-2.5 pr-3">{LIBELLE_TYPE[d.type]}</td>
              {montrerDemandeur && <td className="py-2.5 pr-3">{d.demandeurNom ?? "—"}</td>}
              <td className="py-2.5 pr-3 max-w-xs truncate" title={d.motif}>{d.motif}</td>
              <td className="py-2.5 pr-3 text-right font-bold whitespace-nowrap">{fcfa(d.montant)}</td>
              <td className="py-2.5 pr-3"><BadgeStatut statut={d.statut} /></td>
              <td className="py-2.5 text-slate-500 whitespace-nowrap">{dateFr(d.soumiseLe ?? d.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** État vide explicite : ce qui apparaîtra ici, et quoi faire en attendant */
export function EtatVide({ icone, titre, texte, points, action }: { icone: React.ReactNode; titre: string; texte?: string; points?: string[]; action?: React.ReactNode }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 p-8 flex flex-col items-center text-center">
      <div className="w-14 h-14 flex items-center justify-center bg-orange-50 text-[#F0822A] border border-orange-100">{icone}</div>
      <p className="font-black text-slate-900 mt-4">{titre}</p>
      {texte && <p className="text-sm text-slate-500 mt-1 max-w-lg">{texte}</p>}
      {points && points.length > 0 && (
        <ul className="mt-4 text-left text-sm text-slate-600 flex flex-col gap-2 max-w-lg">
          {points.map((p) => (
            <li key={p} className="flex gap-2"><span className="mt-2 w-1.5 h-1.5 shrink-0 bg-[#F0822A]" />{p}</li>
          ))}
        </ul>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
