// ============================================================
// features/achats/components/Elements.tsx
// Briques visuelles de l'application Demandes d'achat, alignées sur le
// portail et Missions : en-tête à liseré orange, listes en lignes,
// onglets soulignés, frise de suivi « comme un colis ».
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import type { DemandeAchat, EtapeSuivi } from "@/lib/api/achats.api";
import { LIBELLE_URGENCE, STATUT, dateCourte, dateFr, depuis, fcfa } from "../libelles";

/* ── Badges ── */

export function BadgeStatut({ statut }: { statut: string }) {
  const s = STATUT[statut] ?? { libelle: statut, classe: "bg-slate-100 text-slate-700 border-slate-300" };
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${s.classe}`}>{s.libelle}</span>;
}

export function BadgeUrgence({ urgence }: { urgence: string }) {
  if (urgence !== "HAUTE" && urgence !== "CRITIQUE") return null;
  const classe = urgence === "CRITIQUE" ? "bg-red-600 text-white border-red-600" : "bg-red-50 text-red-700 border-red-200";
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${classe}`}>{LIBELLE_URGENCE[urgence]}</span>;
}

/* ── Mise en page ── */

/** En-tête de page : liseré orange, titre, phrase utile, actions (comme Missions) */
export function EnTete({ titre, sousTitre, actions, avant }: { titre: React.ReactNode; sousTitre?: React.ReactNode; actions?: React.ReactNode; avant?: React.ReactNode }) {
  return (
    <header className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        {avant}
        <h1 className="text-xl font-black text-slate-900 tracking-tight">{titre}</h1>
        {sousTitre && <p className="text-[13px] text-slate-600 mt-1 max-w-2xl">{sousTitre}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

/** Bloc de contenu, titre en phrase (pas de capitales) */
export function Carte({ titre, aside, children, className = "", corps = "p-5" }: { titre?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string; corps?: string }) {
  return (
    <section className={`bg-white border border-slate-200 ${className}`}>
      {titre && (
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold text-slate-900">{titre}</h2>
          {aside}
        </div>
      )}
      <div className={corps}>{children}</div>
    </section>
  );
}

export const LIEN_PRIMAIRE = "inline-flex items-center justify-center gap-2 h-10 px-4 bg-[#F0822A] hover:bg-[#D96F1D] text-white text-[13px] font-bold transition-colors";
export const LIEN_SECONDAIRE =
  "inline-flex items-center justify-center gap-2 h-10 px-4 bg-white border border-slate-300 hover:border-[#F0822A] text-slate-800 hover:text-[#C25E00] text-[13px] font-bold transition-colors";

/* ── Icônes de catégorie ── */

export function IconeCategorie({ code, className = "w-5 h-5" }: { code?: string | null; className?: string }) {
  const c = (code ?? "").toUpperCase();
  const props = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className, "aria-hidden": true };
  if (c.includes("INFO"))
    return (
      <svg {...props}>
        <rect x="4" y="5" width="16" height="11" />
        <path d="M2 19h20" />
      </svg>
    );
  if (c.includes("TEL") || c.includes("MOBILE"))
    return (
      <svg {...props}>
        <rect x="7" y="2.5" width="10" height="19" />
        <path d="M11 18.5h2" />
      </svg>
    );
  if (c.includes("MOBIL") || c.includes("MEUBLE"))
    return (
      <svg {...props}>
        <path d="M6 11V5h12v6M4 11h16v4H4zM6 15v5M18 15v5" />
      </svg>
    );
  if (c.includes("FOURN") || c.includes("BUREAU"))
    return (
      <svg {...props}>
        <path d="M14 3l7 7-11 11H3v-7z" />
        <path d="M12 5l7 7" />
      </svg>
    );
  return (
    <svg {...props}>
      <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
      <path d="M3 7l9 4 9-4M12 11v10" />
    </svg>
  );
}

/* ── Suivi ── */

const ARRET = ["REJETEE", "ANNULEE", "EXPIREE", "RETOURNEE"];

function sousTitreEtape(e: EtapeSuivi, statut: string): string {
  if (e.etat === "NON_REQUISE") return "Non requise";
  if (e.etat === "FAITE") return [e.acteurNom, dateCourte(e.date)].filter(Boolean).join(" · ");
  if (e.etat === "EN_COURS") return ARRET.includes(statut) ? "Arrêtée ici" : e.acteurNom ?? "En cours";
  return "";
}

function Noeud({ e, numero, arret, grand }: { e: EtapeSuivi; numero: number; arret: boolean; grand?: boolean }) {
  const taille = grand ? "w-9 h-9 text-xs" : "w-7 h-7 text-[11px]";
  const base = `${taille} shrink-0 flex items-center justify-center font-black border-2 relative`;
  if (e.etat === "FAITE")
    return (
      <span className={`${base} bg-[#F0822A] border-[#F0822A] text-white`} aria-label="Étape faite">
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden>
          <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (e.etat === "EN_COURS")
    return arret ? (
      <span className={`${base} bg-red-600 border-red-600 text-white`} aria-label="Étape arrêtée">
        !
      </span>
    ) : (
      <span className={`${base} bg-slate-900 border-slate-900 text-white`} aria-label="Étape en cours">
        {numero}
        <span aria-hidden className="absolute -inset-1.5 border-2 border-[#F0822A] motion-safe:animate-[breathe_2.4s_ease-in-out_infinite]" />
      </span>
    );
  if (e.etat === "NON_REQUISE") return <span className={`${base} bg-transparent border-dashed border-slate-300 text-slate-300`} aria-label="Étape non requise">–</span>;
  return <span className={`${base} bg-white border-slate-200 text-slate-400`}>{numero}</span>;
}

/**
 * Frise du parcours.
 * - `compact` : segments courts, pour les lignes de liste ;
 * - sinon : grande frise horizontale (≥ md), verticale sur mobile.
 */
export function Suivi({ etapes, statut, compact = false }: { etapes: EtapeSuivi[]; statut: string; compact?: boolean }) {
  const arret = ARRET.includes(statut);

  if (compact) {
    const visibles = etapes.filter((e) => e.etat !== "NON_REQUISE");
    return (
      <span className="flex gap-0.5" aria-label="Avancement de la demande">
        {visibles.map((e) => (
          <span
            key={e.cle}
            title={e.libelle}
            className={`h-1 w-5 ${e.etat === "FAITE" ? "bg-[#F0822A]" : e.etat === "EN_COURS" ? (arret ? "bg-red-500" : "bg-slate-900") : "bg-slate-200"}`}
          />
        ))}
      </span>
    );
  }

  return (
    <>
      <ol className="hidden md:grid" style={{ gridTemplateColumns: `repeat(${etapes.length}, minmax(0, 1fr))` }}>
        {etapes.map((e, i) => {
          const suivante = etapes[i + 1];
          const traitPlein = suivante && (suivante.etat === "FAITE" || suivante.etat === "EN_COURS");
          return (
            <li key={e.cle} className="relative flex flex-col items-center text-center min-w-0">
              {suivante && (
                <span
                  aria-hidden
                  className={`absolute top-[17px] left-1/2 w-full ${
                    traitPlein ? "h-[3px] bg-[#F0822A]" : suivante.etat === "NON_REQUISE" || e.etat === "NON_REQUISE" ? "border-t-2 border-dashed border-slate-300" : "h-[3px] bg-slate-200"
                  }`}
                />
              )}
              <span className="relative z-10">
                <Noeud e={e} numero={i + 1} arret={arret} grand />
              </span>
              <span
                className={`mt-3 px-1 text-[12px] font-bold leading-tight ${
                  e.etat === "EN_COURS" ? (arret ? "text-red-700" : "text-slate-900") : e.etat === "NON_REQUISE" ? "text-slate-400" : e.etat === "FAITE" ? "text-slate-800" : "text-slate-400"
                }`}
              >
                {e.libelle}
              </span>
              <span className={`mt-0.5 px-1 text-[11px] truncate max-w-full ${e.etat === "EN_COURS" && !arret ? "text-[#C25E00] font-semibold" : "text-slate-500"}`}>
                {sousTitreEtape(e, statut)}
              </span>
            </li>
          );
        })}
      </ol>
      <ol className="md:hidden flex flex-col">
        {etapes.map((e, i) => (
          <li key={e.cle} className="flex gap-3">
            <div className="flex flex-col items-center">
              <Noeud e={e} numero={i + 1} arret={arret} />
              {i < etapes.length - 1 && <span aria-hidden className={`w-[3px] flex-1 min-h-4 ${etapes[i + 1].etat === "FAITE" || etapes[i + 1].etat === "EN_COURS" ? "bg-[#F0822A]" : "bg-slate-200"}`} />}
            </div>
            <div className="pb-4 pt-1 min-w-0">
              <p className={`text-sm font-bold ${e.etat === "EN_COURS" ? (arret ? "text-red-700" : "text-slate-900") : e.etat === "FAITE" ? "text-slate-800" : "text-slate-400"}`}>{e.libelle}</p>
              <p className={`text-xs ${e.etat === "EN_COURS" && !arret ? "text-[#C25E00] font-semibold" : "text-slate-500"}`}>
                {e.etat === "FAITE" ? [e.acteurNom, dateFr(e.date)].filter(Boolean).join(", le ") : sousTitreEtape(e, statut)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ── Demande en ligne ── */

/** Phrase « où en est-elle » */
export function phraseDemande(d: DemandeAchat, moi?: string): string {
  if (d.statut === "RETOURNEE") return d.demandeurId === moi ? "Renvoyée : à corriger par vous, puis à renvoyer." : `Renvoyée à ${d.demandeurNom ?? "la personne qui l'a faite"} pour correction.`;
  if (d.statut === "BROUILLON") return "Brouillon : pas encore envoyée.";
  if (d.statut === "LIVREE") return `Matériel remis${d.clotureeLe ? ` le ${dateFr(d.clotureeLe)}` : ""}.`;
  if (d.statut === "REJETEE") return "Demande rejetée.";
  if (d.statut === "ANNULEE") return "Demande annulée.";
  if (d.statut === "EXPIREE") return "Demande expirée.";
  return d.prochainActeur ? `Chez ${d.prochainActeur}, ${depuis(d.updatedAt)}.` : "";
}

/**
 * Où ouvrir une demande. « Mes demandes » ne montre que les demandes de la
 * personne connectée ; celles des autres s'ouvrent dans la rubrique de travail
 * d'où l'on vient (À traiter par défaut), pour que le menu reste juste.
 */
export function lienDemande(d: Pick<DemandeAchat, "id" | "demandeurId">, moi?: string, rubrique?: string): string {
  if (rubrique) return `${rubrique}/${d.id}`;
  return d.demandeurId === moi ? `/achats/demandes/${d.id}` : `/achats/a-traiter/${d.id}`;
}

/** Une demande sur une ligne : quoi, pour qui, où elle en est, combien */
export function LigneDemande({ d, moi, montrerDemandeur = false, rubrique }: { d: DemandeAchat; moi?: string; montrerDemandeur?: boolean; rubrique?: string }) {
  const aCorriger = d.statut === "RETOURNEE" && d.demandeurId === moi;
  const montant = d.montantFige ?? d.montantRetenu;
  const pour = d.beneficiaireId !== d.demandeurId ? d.beneficiaireNom : null;
  return (
    <li>
      <Link
        href={lienDemande(d, moi, rubrique)}
        className="group px-4 sm:px-5 py-4 flex flex-col md:flex-row md:items-center gap-3 hover:bg-orange-50/40 focus:outline-none focus-visible:bg-orange-50/60 transition-colors"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate text-[14px] font-bold text-slate-900 group-hover:text-[#C25E00] transition-colors">{d.objet || "Demande sans article"}</span>
            <BadgeUrgence urgence={d.urgence} />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
            <span className="font-mono text-slate-600">{d.numero ?? "Brouillon"}</span>
            {montrerDemandeur && d.demandeurNom && <span className="font-semibold text-slate-700">{d.demandeurNom}</span>}
            {montrerDemandeur && d.departement && <span>{d.departement}</span>}
            {pour && <span>Pour {pour}</span>}
            {d.soumiseLe && <span>Envoyée le {dateFr(d.soumiseLe)}</span>}
          </span>
          <span className={`mt-1.5 block text-[12px] ${aCorriger ? "text-red-700 font-semibold" : "text-slate-600"}`}>{phraseDemande(d, moi)}</span>
        </span>
        <span className="flex items-center justify-between md:justify-end gap-4 md:w-[340px] shrink-0">
          <span className="flex flex-col items-start md:items-end gap-1.5">
            <BadgeStatut statut={d.statut} />
            <Suivi etapes={d.suivi} statut={d.statut} compact />
          </span>
          <span className="md:w-[120px] text-right">
            {montant != null ? <span className="text-[13px] font-black text-slate-900 whitespace-nowrap">{fcfa(montant)}</span> : <span className="text-[11px] text-slate-400">Prix à venir</span>}
          </span>
          <svg viewBox="0 0 24 24" className="hidden md:block w-4 h-4 text-slate-300 group-hover:text-[#F0822A] transition-colors" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </Link>
    </li>
  );
}

/** Liste de demandes dans un cadre, une par ligne */
export function ListeDemandes({ demandes, moi, montrerDemandeur = false, rubrique }: { demandes: DemandeAchat[]; moi?: string; montrerDemandeur?: boolean; rubrique?: string }) {
  return (
    <ul className="divide-y divide-slate-100">
      {demandes.map((d) => (
        <LigneDemande key={d.id} d={d} moi={moi} montrerDemandeur={montrerDemandeur} rubrique={rubrique} />
      ))}
    </ul>
  );
}

/* ── Formulaires ── */

/** Champ et libellé, homogènes dans tous les formulaires */
export function Champ({ libelle, aide, children, requis = false }: { libelle: string; aide?: string; children: React.ReactNode; requis?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-[13px] font-bold text-slate-800">
        {libelle}
        {requis && <span className="text-[#C25E00]"> *</span>}
      </span>
      {children}
      {aide && <span className="text-xs text-slate-500">{aide}</span>}
    </label>
  );
}

export const CLASSE_CHAMP =
  "w-full h-10 border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#F0822A] focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 [&:is(textarea)]:h-auto [&:is(textarea)]:py-2";

/** Onglets soulignés, compteurs discrets (comme Missions) */
export function Onglets<T extends string>({
  onglets,
  actif,
  onChange,
  encadre = false,
}: {
  onglets: Array<{ cle: T; libelle: string; nombre?: number; alerte?: boolean }>;
  actif: T;
  onChange: (c: T) => void;
  /** Dans un cadre blanc (en tête de liste) plutôt que posé sur le fond */
  encadre?: boolean;
}) {
  return (
    <div role="tablist" className={`flex overflow-x-auto overflow-y-hidden [scrollbar-width:none] shadow-[inset_0_-1px_0_#e2e8f0] ${encadre ? "" : "bg-white border border-slate-200"}`}>
      {onglets.map((o) => {
        const estActif = actif === o.cle;
        return (
          <button
            key={o.cle}
            role="tab"
            type="button"
            aria-selected={estActif}
            onClick={() => onChange(o.cle)}
            className={`shrink-0 px-4 py-3 text-[13px] font-bold transition-colors ${estActif ? "text-slate-900 shadow-[inset_0_-2px_0_#F0822A]" : "text-slate-500 hover:text-slate-800"}`}
          >
            {o.libelle}
            {o.nombre != null && (
              <span className={`ml-1.5 px-1.5 py-0.5 font-mono text-[10px] ${o.alerte && o.nombre > 0 ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600"}`}>{o.nombre}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Ancien nom, gardé pour les écrans qui l'utilisent encore */
export const CarteDemande = LigneDemande;
