// ============================================================
// app/achats/toutes/page.tsx — toutes les demandes (rôles à vision globale)
// ============================================================

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Chargement, TitrePage } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { BadgeStatut } from "@/features/achats/components/Elements";
import { CLASSE_CHAMP } from "@/features/achats/components/Elements";
import { STATUT, dateFr, fcfa } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

export default function ToutesDemandesAchat() {
  const { aRole } = useAchats();
  const autorise = aRole("RH", "ACHATS", "FINANCE", "DG", "AUDITEUR", "ADMIN_ACHATS");
  const { demandes, erreur } = useDemandes("toutes", autorise);
  const [statut, setStatut] = useState("");
  const [q, setQ] = useState("");

  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (demandes ?? []).filter(
      (d) => (!statut || d.statut === statut) && (!t || [d.numero, d.objet, d.demandeurNom, d.beneficiaireNom, d.departement].some((x) => x?.toLowerCase().includes(t))),
    );
  }, [demandes, statut, q]);

  if (!autorise) return <p className="text-sm text-slate-600">Vous ne pouvez voir que vos propres demandes.</p>;

  return (
    <div>
      <TitrePage titre="Toutes les demandes" sousTitre="Vue d'ensemble des demandes envoyées, tous services confondus." />
      <div className="flex flex-wrap gap-3 mb-4">
        <input className={`${CLASSE_CHAMP} max-w-xs`} placeholder="Numéro, article, personne, service…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${CLASSE_CHAMP} max-w-xs`} value={statut} onChange={(e) => setStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT)
            .filter(([k]) => k !== "BROUILLON")
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v.libelle}
              </option>
            ))}
        </select>
      </div>
      {erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement forme="tableau" />
      ) : (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50">
                <th className="py-2.5 px-3 font-bold">Numéro</th>
                <th className="py-2.5 px-3 font-bold">Articles</th>
                <th className="py-2.5 px-3 font-bold">Demandeur</th>
                <th className="py-2.5 px-3 font-bold text-right">Montant</th>
                <th className="py-2.5 px-3 font-bold">Statut</th>
                <th className="py-2.5 px-3 font-bold">Envoyée le</th>
              </tr>
            </thead>
            <tbody>
              {liste.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Aucune demande ne correspond.
                  </td>
                </tr>
              )}
              {liste.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 hover:bg-orange-50/40">
                  <td className="py-2.5 px-3 font-mono text-xs">
                    <Link href={`/achats/demandes/${d.id}`} className="text-[#C25E00] font-bold hover:underline">
                      {d.numero}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 max-w-xs truncate" title={d.objet}>
                    {d.objet}
                  </td>
                  <td className="py-2.5 px-3">{d.demandeurNom ?? "—"}</td>
                  <td className="py-2.5 px-3 text-right font-bold whitespace-nowrap">{d.montantFige ?? d.montantRetenu ? fcfa(d.montantFige ?? d.montantRetenu) : "—"}</td>
                  <td className="py-2.5 px-3">
                    <BadgeStatut statut={d.statut} />
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">{dateFr(d.soumiseLe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
