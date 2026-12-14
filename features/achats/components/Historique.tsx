// ============================================================
// features/achats/components/Historique.tsx
// Deux historiques séparés, comme les deux espaces du menu :
//   - « miennes »  (Pour moi)                : mes demandes terminées ;
//   - « traitees » (Ce que je dois traiter)  : les demandes des autres
//     que j'ai validées, renvoyées ou traitées.
// ============================================================

"use client";

import React, { useMemo, useState } from "react";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { EnTete, ListeDemandes } from "@/features/achats/components/Elements";
import { STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

const TEXTES = {
  miennes: {
    titre: "Historique",
    sousTitre: "Vos demandes terminées : matériel remis, refusé ou annulé.",
    videTitre: "Aucune demande terminée pour l'instant",
    videTexte: "Une demande arrive ici quand le matériel vous est remis, ou si elle est refusée ou annulée.",
    rubrique: "/achats/historique",
  },
  traitees: {
    titre: "Déjà traitées",
    sousTitre: "Les demandes de vos collègues sur lesquelles vous avez agi.",
    videTitre: "Vous n'avez encore traité aucune demande",
    videTexte: "Les demandes que vous validez, renvoyez ou traitez apparaîtront ici.",
    rubrique: "/achats/traitees",
  },
} as const;

export function HistoriqueAchats({ vue }: { vue: "miennes" | "traitees" }) {
  const { profil } = useAchats();
  const t = TEXTES[vue];
  const mes = useDemandes("mes", !!profil && vue === "miennes");
  const traitees = useDemandes("traitees", !!profil && vue === "traitees");
  const [annee, setAnnee] = useState<string>("toutes");

  const source = useMemo(
    () => (vue === "miennes" ? (mes.demandes ?? []).filter((d) => STATUTS_CLOS.includes(d.statut)) : traitees.demandes ?? []),
    [vue, mes.demandes, traitees.demandes],
  );
  const annees = useMemo(() => [...new Set(source.map((d) => new Date(d.soumiseLe ?? d.createdAt).getFullYear()))].sort((a, b) => b - a), [source]);
  const liste = source.filter((d) => annee === "toutes" || new Date(d.soumiseLe ?? d.createdAt).getFullYear() === Number(annee));

  // Regroupées par mois, les plus récentes d'abord
  const groupes = useMemo(() => {
    const m = new Map<string, typeof liste>();
    for (const d of [...liste].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
      const cle = new Date(d.clotureeLe ?? d.updatedAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
      m.set(cle, [...(m.get(cle) ?? []), d]);
    }
    return [...m.entries()];
  }, [liste]);

  const etat = vue === "miennes" ? mes : traitees;
  const charge = etat.demandes !== null;

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre={t.titre} sousTitre={t.sousTitre} />

      <section className="bg-white border border-slate-200">
        <div className="p-3 flex flex-wrap items-center gap-2 border-b border-slate-100">
          <select value={annee} onChange={(e) => setAnnee(e.target.value)} aria-label="Année" className="h-9 px-2 bg-white border border-slate-300 text-[13px] font-semibold text-slate-800">
            <option value="toutes">Toutes les années</option>
            {annees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <span className="ml-auto text-[12px] text-slate-500">
            {liste.length} demande{liste.length > 1 ? "s" : ""}
          </span>
        </div>

        {etat.erreur ? (
          <div className="p-4 flex gap-3 text-sm text-red-800">
            <IconeAttention className="shrink-0 text-red-600" />
            {etat.erreur}
          </div>
        ) : !charge ? (
          <div className="p-5">
            <Chargement nombre={2} />
          </div>
        ) : liste.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-bold text-slate-800">{t.videTitre}</p>
            <p className="text-[13px] text-slate-500 mt-1">{t.videTexte}</p>
          </div>
        ) : (
          groupes.map(([mois, ds]) => (
            <div key={mois}>
              <p className="px-5 py-2 bg-slate-50 border-b border-slate-100 text-[12px] font-bold text-slate-600 first-letter:uppercase">{mois}</p>
              <ListeDemandes demandes={ds} moi={profil?.id} montrerDemandeur={vue === "traitees"} rubrique={t.rubrique} />
            </div>
          ))
        )}
      </section>
    </div>
  );
}
