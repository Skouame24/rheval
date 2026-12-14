// ============================================================
// app/achats/service/page.tsx — travail du service Achats
// À chiffrer · À commander · À réceptionner · À remettre
// ============================================================

"use client";

import React, { useState } from "react";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { EnTete, ListeDemandes, Onglets } from "@/features/achats/components/Elements";
import { useDemandes } from "@/features/achats/useDemandes";

type Onglet = "EN_CHIFFRAGE" | "APPROUVEE" | "COMMANDEE" | "RECEPTIONNEE";
const ONGLETS: Array<{ cle: Onglet; libelle: string; vide: string }> = [
  { cle: "EN_CHIFFRAGE", libelle: "À chiffrer", vide: "Aucun besoin validé n'attend de prix." },
  { cle: "APPROUVEE", libelle: "À commander", vide: "Aucun budget validé n'attend de bon de commande." },
  { cle: "COMMANDEE", libelle: "À réceptionner", vide: "Aucune livraison attendue." },
  { cle: "RECEPTIONNEE", libelle: "À remettre", vide: "Aucun matériel reçu n'attend d'être remis." },
];

export default function ServiceAchats() {
  const { profil, aRole } = useAchats();
  const autorise = aRole("ACHATS", "AUDITEUR", "ADMIN_ACHATS");
  const { demandes, erreur } = useDemandes("achats", autorise);
  const [onglet, setOnglet] = useState<Onglet>("EN_CHIFFRAGE");

  if (!autorise) return <p className="text-sm text-slate-600">Cet écran est réservé au service Achats.</p>;
  const courant = ONGLETS.find((o) => o.cle === onglet)!;
  const liste = demandes?.filter((d) => d.statut === onglet) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Service Achats" sousTitre="Chiffrer les besoins validés, commander, réceptionner et remettre le matériel." />
      {erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement />
      ) : (
        <section className="bg-white border border-slate-200">
          <Onglets
            encadre
            onglets={ONGLETS.map((o) => ({ cle: o.cle, libelle: o.libelle, nombre: demandes.filter((d) => d.statut === o.cle).length }))}
            actif={onglet}
            onChange={setOnglet}
          />
          {liste.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm font-bold text-slate-700">{courant.vide}</p>
          ) : (
            <ListeDemandes demandes={liste} moi={profil?.id} montrerDemandeur rubrique="/achats/service" />
          )}
        </section>
      )}
    </div>
  );
}
