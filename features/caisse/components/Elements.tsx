// ============================================================
// features/caisse/components/Elements.tsx
// Petits composants partagés : statut, suivi du circuit, liste.
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import type { DemandeCaisse, DetailDemandeCaisse } from "@/lib/api/caisse.api";
import { LIBELLE_ROLE, LIBELLE_TYPE, STATUT, dateFr, fcfa } from "../utils";

export function BadgeStatut({ statut }: { statut: string }) {
  const s = STATUT[statut] ?? { libelle: statut, classe: "bg-slate-100 text-slate-700 border-slate-300" };
  return <span className={`inline-block px-2 py-0.5 text-[11px] font-bold border ${s.classe}`}>{s.libelle}</span>;
}

export function TitrePage({ titre, sousTitre, action }: { titre: string; sousTitre?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">{titre}</h1>
        {sousTitre && <p className="text-sm text-slate-500 mt-1">{sousTitre}</p>}
      </div>
      {action}
    </div>
  );
}

export function Bouton({
  children,
  variante = "primaire",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primaire" | "secondaire" | "danger" }) {
  const classes = {
    primaire: "bg-[#F0822A] hover:bg-[#d96f1c] text-white border-[#F0822A]",
    secondaire: "bg-white hover:bg-slate-50 text-slate-700 border-slate-300",
    danger: "bg-white hover:bg-red-50 text-red-700 border-red-300",
  }[variante];
  return (
    <button
      {...props}
      className={`px-4 py-2 text-sm font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${classes} ${props.className ?? ""}`}
    >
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

/** Suivi du circuit : étapes de validation puis étapes aval (pièce, décaissement, bon, comptabilité) */
export function SuiviCircuit({ d }: { d: DetailDemandeCaisse }) {
  const circuit = d.circuit;
  const valides = new Set(
    (d.validations ?? [])
      .filter((v) => v.decision === "OK" && (!d.soumiseLe || new Date(v.createdAt) >= new Date(d.soumiseLe)))
      .map((v) => v.ordre),
  );
  const ordreStatuts = ["APPROUVEE", "PIECE_EDITEE", "FONDS_DECAISSES", "BON_ARCHIVE", "COMPTABILISEE"];
  const rangAval = ordreStatuts.indexOf(d.statut);
  const aval = circuit?.roleAval === "COMPTABLE" ? "Comptable" : "Caissier";
  const etapesAval = [
    { cle: "PIECE_EDITEE", libelle: `Pièce éditée (${aval})` },
    { cle: "FONDS_DECAISSES", libelle: `${d.type === "AVANCE" ? "Sortie" : "Mouvement"} de caisse · hors GED` },
    { cle: "BON_ARCHIVE", libelle: "Bon scanné et archivé" },
    { cle: "COMPTABILISEE", libelle: "Comptabilisée" },
  ];

  const pastille = (etat: "fait" | "encours" | "afaire") =>
    etat === "fait" ? "bg-emerald-600 border-emerald-600 text-white" : etat === "encours" ? "bg-[#F0822A] border-[#F0822A] text-white" : "bg-white border-slate-300 text-slate-400";

  const lignes: Array<{ libelle: string; etat: "fait" | "encours" | "afaire" }> = [];
  lignes.push({ libelle: "Demande soumise", etat: d.statut === "BROUILLON" || d.statut === "RETOURNEE" ? "encours" : "fait" });
  for (const e of circuit?.etapes ?? []) {
    const enCours = d.etape?.ordre === e.ordre;
    const fait = rangAval >= 0 || valides.has(e.ordre);
    lignes.push({ libelle: `Validation ${LIBELLE_ROLE[e.role] ?? e.role}${e.seuilMin ? ` (au-delà de ${fcfa(e.seuilMin)})` : ""}`, etat: enCours ? "encours" : fait ? "fait" : "afaire" });
  }
  for (const [i, e] of etapesAval.entries()) {
    const rang = i + 1;
    lignes.push({ libelle: e.libelle, etat: rangAval >= rang ? "fait" : rangAval === rang - 1 ? "encours" : "afaire" });
  }

  return (
    <ol className="flex flex-col gap-2">
      {lignes.map((l, i) => (
        <li key={i} className="flex items-center gap-3 text-sm">
          <span className={`w-6 h-6 shrink-0 flex items-center justify-center text-[11px] font-black border ${pastille(l.etat)}`}>{l.etat === "fait" ? "✓" : i + 1}</span>
          <span className={l.etat === "encours" ? "font-bold text-slate-900" : l.etat === "fait" ? "text-slate-700" : "text-slate-400"}>{l.libelle}</span>
        </li>
      ))}
      {d.statut === "ANNULEE" && <li className="text-sm font-bold text-slate-500">Demande annulée</li>}
    </ol>
  );
}

export function TableauDemandes({ demandes, vide, montrerDemandeur = false }: { demandes: DemandeCaisse[]; vide: string; montrerDemandeur?: boolean }) {
  if (demandes.length === 0) return <p className="text-sm text-slate-500 py-6 text-center">{vide}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <th className="py-2 pr-3">Référence</th>
            <th className="py-2 pr-3">Type</th>
            {montrerDemandeur && <th className="py-2 pr-3">Demandeur</th>}
            <th className="py-2 pr-3">Motif</th>
            <th className="py-2 pr-3 text-right">Montant</th>
            <th className="py-2 pr-3">Statut</th>
            <th className="py-2">Date</th>
          </tr>
        </thead>
        <tbody>
          {demandes.map((d) => (
            <tr key={d.id} className="border-b border-slate-100 hover:bg-orange-50/40">
              <td className="py-2.5 pr-3 font-mono text-xs">
                <Link href={`/caisse/demandes/${d.id}`} className="text-[#C25E00] font-bold hover:underline">
                  {d.reference}
                </Link>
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

export function Chargement() {
  return <p className="text-sm text-slate-500 py-10 text-center">Chargement…</p>;
}
