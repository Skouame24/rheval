// ============================================================
// features/achats/components/Elements.tsx
// Suivi « comme un colis », badge de statut, carte de demande.
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import type { DemandeAchat, EtapeSuivi } from "@/lib/api/achats.api";
import { LIBELLE_URGENCE, STATUT, dateCourte, dateFr, depuis, fcfa } from "../libelles";

export function BadgeStatut({ statut }: { statut: string }) {
  const s = STATUT[statut] ?? { libelle: statut, classe: "bg-slate-100 text-slate-700 border-slate-300" };
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-bold border whitespace-nowrap ${s.classe}`}>{s.libelle}</span>;
}

export function BadgeUrgence({ urgence }: { urgence: string }) {
  if (urgence !== "HAUTE" && urgence !== "CRITIQUE") return null;
  const classe = urgence === "CRITIQUE" ? "bg-red-600 text-white border-red-600" : "bg-red-50 text-red-700 border-red-200";
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-bold border whitespace-nowrap ${classe}`}>{LIBELLE_URGENCE[urgence]}</span>;
}

function Pastille({ e, numero, arret }: { e: EtapeSuivi; numero: number; arret: boolean }) {
  const base = "w-7 h-7 shrink-0 flex items-center justify-center text-[11px] font-black border-2";
  if (e.etat === "FAITE")
    return (
      <span className={`${base} bg-[#F0822A] border-[#F0822A] text-white`} aria-label="Étape faite">
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden>
          <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (e.etat === "EN_COURS")
    return (
      <span className={`${base} ${arret ? "bg-red-50 border-red-400 text-red-700" : "bg-white border-[#F0822A] text-[#C25E00] ring-4 ring-orange-100"}`} aria-label="Étape en cours">
        {numero}
      </span>
    );
  if (e.etat === "NON_REQUISE") return <span className={`${base} bg-white border-dashed border-slate-300 text-slate-400`} aria-label="Étape non requise">–</span>;
  return <span className={`${base} bg-white border-slate-200 text-slate-400`}>{numero}</span>;
}

/**
 * Frise du parcours : horizontale sur grand écran, verticale sur mobile.
 * `compact` : une barre de segments, pour les listes.
 */
export function Suivi({ etapes, statut, compact = false }: { etapes: EtapeSuivi[]; statut: string; compact?: boolean }) {
  const arret = statut === "REJETEE" || statut === "ANNULEE" || statut === "EXPIREE" || statut === "RETOURNEE";
  const visibles = etapes.filter((e) => e.etat !== "NON_REQUISE" || !compact);

  if (compact) {
    return (
      <div className="flex items-center gap-1" aria-label="Avancement de la demande">
        {visibles.map((e) => (
          <span
            key={e.cle}
            title={e.libelle}
            className={`h-1.5 flex-1 ${
              e.etat === "FAITE" ? "bg-[#F0822A]" : e.etat === "EN_COURS" ? (arret ? "bg-red-400" : "bg-orange-200") : "bg-slate-200"
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Grand écran : frise horizontale */}
      <ol className="hidden md:flex items-start">
        {etapes.map((e, i) => (
          <li key={e.cle} className="flex-1 flex flex-col items-center text-center min-w-0 relative">
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute top-3.5 right-1/2 w-full h-0.5 -z-0 ${
                  e.etat === "FAITE" || e.etat === "EN_COURS" ? "bg-[#F0822A]" : e.etat === "NON_REQUISE" ? "border-t-2 border-dashed border-slate-300 h-0" : "bg-slate-200"
                }`}
              />
            )}
            <span className="relative z-10">
              <Pastille e={e} numero={i + 1} arret={arret} />
            </span>
            <span className={`text-[11px] font-bold mt-2 px-1 ${e.etat === "EN_COURS" ? "text-[#C25E00]" : e.etat === "NON_REQUISE" ? "text-slate-400 line-through" : "text-slate-700"}`}>
              {e.libelle}
            </span>
            <span className="text-[10px] text-slate-500 px-1 truncate max-w-full">
              {e.etat === "NON_REQUISE" ? "Non requise" : e.etat === "FAITE" ? [e.acteurNom, dateCourte(e.date)].filter(Boolean).join(", ") : e.etat === "EN_COURS" ? e.acteurNom ?? "En attente" : ""}
            </span>
          </li>
        ))}
      </ol>
      {/* Mobile : liste verticale */}
      <ol className="md:hidden flex flex-col">
        {etapes.map((e, i) => (
          <li key={e.cle} className="flex gap-3">
            <div className="flex flex-col items-center">
              <Pastille e={e} numero={i + 1} arret={arret} />
              {i < etapes.length - 1 && <span aria-hidden className={`w-0.5 flex-1 min-h-4 ${e.etat === "FAITE" ? "bg-[#F0822A]" : "bg-slate-200"}`} />}
            </div>
            <div className="pb-3 pt-1 min-w-0">
              <p className={`text-sm font-bold ${e.etat === "EN_COURS" ? "text-[#C25E00]" : e.etat === "NON_REQUISE" ? "text-slate-400 line-through" : "text-slate-800"}`}>{e.libelle}</p>
              <p className="text-xs text-slate-500">
                {e.etat === "NON_REQUISE" ? "Non requise pour ce matériel" : e.etat === "FAITE" ? [e.acteurNom, dateFr(e.date)].filter(Boolean).join(", le ") : e.etat === "EN_COURS" ? `En attente${e.acteurNom ? ` : ${e.acteurNom}` : ""}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Phrase « où en est-elle » */
export function phraseDemande(d: DemandeAchat, moi?: string): string {
  if (d.statut === "RETOURNEE") return d.demandeurId === moi ? "Renvoyée : à corriger par vous, puis à renvoyer." : `Renvoyée à ${d.demandeurNom ?? "la personne qui l'a faite"} pour correction.`;
  if (d.statut === "BROUILLON") return "Brouillon : pas encore envoyée.";
  if (d.statut === "LIVREE") return `Matériel remis${d.clotureeLe ? ` le ${dateFr(d.clotureeLe)}` : ""}.`;
  if (d.statut === "REJETEE") return "Demande rejetée.";
  if (d.statut === "ANNULEE") return "Demande annulée.";
  if (d.statut === "EXPIREE") return "Demande expirée.";
  return d.prochainActeur ? `En attente : ${d.prochainActeur}, ${depuis(d.updatedAt)}.` : "";
}

/** Une demande en carte : quoi, pour qui, où elle en est */
export function CarteDemande({ d, moi, montrerDemandeur = false, pied }: { d: DemandeAchat; moi?: string; montrerDemandeur?: boolean; pied?: React.ReactNode }) {
  const aCorriger = d.statut === "RETOURNEE" && d.demandeurId === moi;
  const montant = d.montantFige ?? d.montantRetenu;
  return (
    <article className={`bg-white border ${aCorriger ? "border-amber-400" : "border-slate-200"} hover:border-[#F0822A] transition-colors`}>
      <Link href={`/achats/demandes/${d.id}`} className="block p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500">
              <span className="font-mono font-bold text-[#C25E00]">{d.numero ?? "Brouillon"}</span>
              {montrerDemandeur && d.demandeurNom ? ` · ${d.demandeurNom}` : ""}
              {d.departement && montrerDemandeur ? ` · ${d.departement}` : ""}
            </p>
            <p className="font-bold text-slate-900 mt-1 line-clamp-2">{d.objet || "Demande sans article"}</p>
            {d.beneficiaireId !== d.demandeurId && <p className="text-xs text-slate-500 mt-0.5">Pour {d.beneficiaireNom ?? "un collaborateur"}</p>}
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="flex gap-1">
              <BadgeUrgence urgence={d.urgence} />
              <BadgeStatut statut={d.statut} />
            </div>
            {montant != null && <p className="text-sm font-black whitespace-nowrap">{fcfa(montant)}</p>}
          </div>
        </div>
        <p className={`text-sm mt-3 ${aCorriger ? "text-amber-900 font-semibold" : "text-slate-600"}`}>{phraseDemande(d, moi)}</p>
        <div className="mt-3">
          <Suivi etapes={d.suivi} statut={d.statut} compact />
        </div>
      </Link>
      {pied && <div className="border-t border-slate-100 px-4 py-3">{pied}</div>}
    </article>
  );
}

/** Champ et libellé, homogènes dans tous les formulaires */
export function Champ({ libelle, aide, children, requis = false }: { libelle: string; aide?: string; children: React.ReactNode; requis?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-bold text-slate-800">
        {libelle}
        {requis && <span className="text-[#C25E00]"> *</span>}
      </span>
      {children}
      {aide && <span className="text-xs text-slate-500">{aide}</span>}
    </label>
  );
}

export const CLASSE_CHAMP =
  "w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#F0822A] focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50";

/** Onglets simples (Achats, Finance, Réglages) */
export function Onglets<T extends string>({ onglets, actif, onChange }: { onglets: Array<{ cle: T; libelle: string; nombre?: number }>; actif: T; onChange: (c: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-slate-200 overflow-x-auto mb-5">
      {onglets.map((o) => (
        <button
          key={o.cle}
          role="tab"
          type="button"
          aria-selected={actif === o.cle}
          onClick={() => onChange(o.cle)}
          className={`shrink-0 px-4 py-2.5 text-sm font-bold border-b-2 -mb-px transition-colors ${
            actif === o.cle ? "border-[#F0822A] text-[#C25E00]" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {o.libelle}
          {o.nombre != null && o.nombre > 0 && <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-orange-100 text-[#C25E00]">{o.nombre}</span>}
        </button>
      ))}
    </div>
  );
}
