// ============================================================
// features/caisse/components/gestion/OngletDemandes.tsx
// Tous les dossiers, regroupés par où ils en sont, avec recherche.
// ============================================================

"use client";

import React, { useMemo, useState } from "react";
import type { DemandeCaisse } from "@/lib/api/caisse.api";
import { Chargement, TableauDemandes } from "@/features/caisse/components/Elements";
import { fcfa } from "@/features/caisse/utils";

/** Les grandes étapes d'un dossier, dans l'ordre du circuit */
const ETAPES: Array<{ cle: string; libelle: string; statuts: string[] }> = [
  { cle: "validation", libelle: "En validation", statuts: ["EN_VALIDATION_SUPERIEUR", "EN_VALIDATION_TRESORERIE", "EN_VALIDATION_DFC", "EN_VALIDATION_DG"] },
  { cle: "sortir", libelle: "Accordé, à sortir", statuts: ["APPROUVEE", "PIECE_EDITEE"] },
  { cle: "justifier", libelle: "Payé, à justifier", statuts: ["FONDS_DECAISSES", "BON_ARCHIVE"] },
  { cle: "clos", libelle: "Clos", statuts: ["COMPTABILISEE", "ANNULEE"] },
  { cle: "demandeur", libelle: "Chez le demandeur", statuts: ["BROUILLON", "RETOURNEE"] },
];

const CHAMP = "h-10 border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:border-[#F0822A] focus:ring-2 focus:ring-orange-100";

export function OngletDemandes({ demandes }: { demandes: DemandeCaisse[] | null }) {
  const [etape, setEtape] = useState<string>("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");

  const resume = useMemo(
    () =>
      ETAPES.map((e) => {
        const ds = (demandes ?? []).filter((d) => e.statuts.includes(d.statut));
        return { ...e, nombre: ds.length, total: ds.reduce((t, d) => t + d.montant, 0) };
      }),
    [demandes],
  );

  const filtrees = useMemo(() => {
    const t = q.trim().toLowerCase();
    const statuts = ETAPES.find((e) => e.cle === etape)?.statuts;
    return (demandes ?? []).filter(
      (d) =>
        (!statuts || statuts.includes(d.statut)) &&
        (!type || d.type === type) &&
        (!t || `${d.reference} ${d.demandeurNom ?? ""} ${d.motif}`.toLowerCase().includes(t)),
    );
  }, [demandes, etape, type, q]);

  if (!demandes) return <Chargement forme="tableau" />;

  return (
    <div className="flex flex-col gap-5">
      {/* Où en sont les dossiers : chaque case filtre la liste */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-slate-200 border border-slate-200">
        {resume.map((e) => {
          const choisi = etape === e.cle;
          return (
            <button
              key={e.cle}
              type="button"
              aria-pressed={choisi}
              onClick={() => setEtape(choisi ? "" : e.cle)}
              className={`text-left px-4 py-3.5 transition-colors ${choisi ? "bg-slate-900 text-white" : "bg-white hover:bg-orange-50/40"}`}
            >
              <span className={`block text-[12px] font-semibold ${choisi ? "text-slate-300" : "text-slate-500"}`}>{e.libelle}</span>
              <span className="mt-1 block text-2xl font-black tabular-nums">{e.nombre}</span>
              <span className={`block text-[11px] font-mono tabular-nums ${choisi ? "text-orange-200" : "text-slate-500"}`}>{fcfa(e.total)}</span>
            </button>
          );
        })}
      </div>

      <section className="bg-white border border-slate-200">
        <div className="p-3 flex flex-wrap items-center gap-2 border-b border-slate-100">
          <input className={`${CHAMP} flex-1 min-w-52`} placeholder="Rechercher : référence, demandeur, motif…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={CHAMP} value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="">Tous les types</option>
            <option value="AVANCE">Avances</option>
            <option value="DEPENSE">Dépenses</option>
            <option value="REMBOURSEMENT">Remboursements</option>
          </select>
          <span className="ml-auto text-[12px] text-slate-500">
            {filtrees.length} dossier{filtrees.length > 1 ? "s" : ""}
            {etape && (
              <button type="button" onClick={() => setEtape("")} className="ml-2 font-bold text-[#C25E00] hover:underline">
                Tout afficher
              </button>
            )}
          </span>
        </div>
        <div className="px-5 pb-2">
          <TableauDemandes demandes={filtrees} vide="Aucun dossier ne correspond." montrerDemandeur />
        </div>
      </section>
    </div>
  );
}
