// ============================================================
// app/caisse/gestion/page.tsx — Gestion de la caisse
// Pour la Trésorerie, la DFC, la caisse et la comptabilité :
// l'argent disponible, tous les dossiers, l'export comptable, le journal.
// ============================================================

"use client";

import React, { useEffect, useState } from "react";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { EnTete, Onglets } from "@/features/achats/components/Elements";
import { OngletCaisses } from "@/features/caisse/components/gestion/OngletCaisses";
import { OngletDemandes } from "@/features/caisse/components/gestion/OngletDemandes";
import { OngletComptabilite } from "@/features/caisse/components/gestion/OngletComptabilite";
import { OngletJournal } from "@/features/caisse/components/gestion/OngletJournal";

type Cle = "caisse" | "demandes" | "compta" | "journal";

export default function GestionCaisse() {
  const { aRole } = useCaisse();
  const [actif, setActif] = useState<Cle>("caisse");
  const [demandes, setDemandes] = useState<DemandeCaisse[] | null>(null);

  // Chargées une fois : le solde les utilise (ce qui va sortir) et l'onglet Demandes les liste
  useEffect(() => {
    caisseApi
      .lister("toutes")
      .then(setDemandes)
      .catch((e) => {
        setDemandes([]);
        toast.depuisErreur(e, "Les demandes n'ont pas pu être chargées.");
      });
  }, []);

  const aComptabiliser = demandes?.filter((d) => d.statut === "BON_ARCHIVE").length;
  const onglets = [
    { cle: "caisse" as const, libelle: "Solde et mouvements", visible: true },
    { cle: "demandes" as const, libelle: "Toutes les demandes", nombre: demandes?.length, visible: true },
    { cle: "compta" as const, libelle: "Comptabilité", nombre: aComptabiliser, alerte: true, visible: aRole("COMPTABLE", "DFC", "ADMIN_CAISSE", "AUDITEUR") },
    { cle: "journal" as const, libelle: "Journal d'audit", visible: aRole("ADMIN_CAISSE", "DFC", "AUDITEUR") },
  ].filter((o) => o.visible);

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Gestion de la caisse" sousTitre="L'argent disponible, ce qui doit sortir, tous les dossiers et leur suivi comptable." />
      <Onglets onglets={onglets} actif={actif} onChange={setActif} />
      {actif === "caisse" && <OngletCaisses demandes={demandes} />}
      {actif === "demandes" && <OngletDemandes demandes={demandes} />}
      {actif === "compta" && <OngletComptabilite />}
      {actif === "journal" && <OngletJournal />}
    </div>
  );
}
