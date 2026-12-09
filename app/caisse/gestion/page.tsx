"use client";

import React, { useState } from "react";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { TitrePage } from "@/features/caisse/components/Elements";
import { OngletCaisses } from "@/features/caisse/components/gestion/OngletCaisses";
import { OngletDemandes } from "@/features/caisse/components/gestion/OngletDemandes";
import { OngletComptabilite } from "@/features/caisse/components/gestion/OngletComptabilite";
import { OngletJournal } from "@/features/caisse/components/gestion/OngletJournal";

export default function GestionCaisse() {
  const { aRole } = useCaisse();
  const onglets = [
    { cle: "caisse", libelle: "Solde et mouvements", visible: true },
    { cle: "demandes", libelle: "Toutes les demandes", visible: true },
    { cle: "compta", libelle: "Comptabilité", visible: aRole("COMPTABLE", "DFC", "ADMIN_CAISSE", "AUDITEUR") },
    { cle: "journal", libelle: "Journal d’audit", visible: aRole("ADMIN_CAISSE", "DFC", "AUDITEUR") },
  ].filter((o) => o.visible);
  const [actif, setActif] = useState("caisse");

  return (
    <div>
      <TitrePage titre="Gestion de la caisse" sousTitre="Pour la Trésorerie, la DFC, la caisse et la comptabilité : l’argent disponible, tous les dossiers, l’export comptable." />
      <div className="flex gap-1 border-b border-slate-200 mb-5 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        {onglets.map((o) => (
          <button
            key={o.cle}
            onClick={() => setActif(o.cle)}
            className={`px-4 py-2 text-sm font-bold whitespace-nowrap ${actif === o.cle ? "shadow-[inset_0_-2px_0_#F0822A] text-[#C25E00]" : "text-slate-500 hover:text-slate-800"}`}
          >
            {o.libelle}
          </button>
        ))}
      </div>
      {actif === "caisse" && <OngletCaisses />}
      {actif === "demandes" && <OngletDemandes />}
      {actif === "compta" && <OngletComptabilite />}
      {actif === "journal" && <OngletJournal />}
    </div>
  );
}
