// ============================================================
// app/achats/a-traiter/page.tsx — demandes qui attendent une action de moi
// (N+1, RH, Achats, Finance, Direction générale)
// ============================================================

"use client";

import React from "react";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { EnTete, ListeDemandes } from "@/features/achats/components/Elements";
import { useDemandes } from "@/features/achats/useDemandes";

export default function ATraiterAchats() {
  const { profil } = useAchats();
  const { demandes, erreur } = useDemandes("a-traiter");

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="À traiter" sousTitre="Les demandes qui attendent votre décision ou votre action, les plus urgentes en premier." />
      {erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement />
      ) : (
        <section className="bg-white border border-slate-200">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900">En attente de vous</h2>
            <span className="text-[12px] text-slate-500">
              {demandes.length} demande{demandes.length > 1 ? "s" : ""}
            </span>
          </div>
          {demandes.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-bold text-slate-800">Rien à traiter pour l&apos;instant</p>
              <p className="text-[13px] text-slate-500 mt-1">Vous recevez une notification dès qu&apos;une demande attend votre action.</p>
            </div>
          ) : (
            <ListeDemandes demandes={demandes} moi={profil?.id} montrerDemandeur rubrique="/achats/a-traiter" />
          )}
        </section>
      )}
    </div>
  );
}
