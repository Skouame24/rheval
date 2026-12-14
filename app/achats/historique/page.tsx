// ============================================================
// app/achats/historique/page.tsx — historique
// Mes demandes terminées (remises, refusées, annulées) et, pour ceux qui
// valident ou traitent, les demandes des autres sur lesquelles ils ont agi.
// ============================================================

"use client";

import React, { useMemo, useState } from "react";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { EnTete, ListeDemandes, Onglets } from "@/features/achats/components/Elements";
import { STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

type Onglet = "miennes" | "traitees";

export default function HistoriqueAchats() {
  const { profil, aRole } = useAchats();
  const valideur = !!profil?.estResponsable || aRole("RH", "ACHATS", "FINANCE", "DG", "ADMIN_ACHATS");
  const mes = useDemandes("mes", !!profil);
  const traitees = useDemandes("traitees", !!profil && valideur);
  const [onglet, setOnglet] = useState<Onglet>("miennes");
  const [annee, setAnnee] = useState<string>("toutes");

  const terminees = useMemo(() => (mes.demandes ?? []).filter((d) => STATUTS_CLOS.includes(d.statut)), [mes.demandes]);
  const source = useMemo(() => (onglet === "miennes" ? terminees : traitees.demandes ?? []), [onglet, terminees, traitees.demandes]);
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

  const erreur = onglet === "miennes" ? mes.erreur : traitees.erreur;
  const charge = onglet === "miennes" ? mes.demandes !== null : traitees.demandes !== null;

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Historique" sousTitre={valideur ? "Vos demandes terminées, et celles que vous avez traitées." : "Vos demandes terminées : matériel remis, refusé ou annulé."} />

      <section className="bg-white border border-slate-200">
        {valideur && (
          <Onglets
            encadre
            actif={onglet}
            onChange={(o) => {
              setOnglet(o);
              setAnnee("toutes");
            }}
            onglets={[
              { cle: "miennes", libelle: "Mes demandes terminées", nombre: mes.demandes ? terminees.length : undefined },
              { cle: "traitees", libelle: "Ce que j'ai traité", nombre: traitees.demandes?.length },
            ]}
          />
        )}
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

        {erreur ? (
          <div className="p-4 flex gap-3 text-sm text-red-800">
            <IconeAttention className="shrink-0 text-red-600" />
            {erreur}
          </div>
        ) : !charge ? (
          <div className="p-5">
            <Chargement nombre={2} />
          </div>
        ) : liste.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-bold text-slate-800">{onglet === "miennes" ? "Aucune demande terminée pour l'instant" : "Vous n'avez encore traité aucune demande"}</p>
            <p className="text-[13px] text-slate-500 mt-1">
              {onglet === "miennes" ? "Une demande arrive ici quand le matériel vous est remis, ou si elle est refusée ou annulée." : "Les demandes que vous validez, renvoyez ou traitez apparaîtront ici."}
            </p>
          </div>
        ) : (
          groupes.map(([mois, ds]) => (
            <div key={mois}>
              <p className="px-5 py-2 bg-slate-50 border-b border-slate-100 text-[12px] font-bold text-slate-600 first-letter:uppercase">{mois}</p>
              <ListeDemandes demandes={ds} moi={profil?.id} montrerDemandeur={onglet === "traitees"} rubrique="/achats/historique" />
            </div>
          ))
        )}
      </section>
    </div>
  );
}
