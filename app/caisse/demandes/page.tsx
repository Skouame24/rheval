"use client";

import React, { useEffect, useState } from "react";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Carte, Chargement, TableauDemandes, TitrePage } from "@/features/caisse/components/Elements";

export default function MesDemandesCaisse() {
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  useEffect(() => {
    caisseApi.lister("mes").then(setListe).catch((e) => toast.depuisErreur(e, "Vos demandes n'ont pas pu être chargées."));
  }, []);
  return (
    <div>
      <TitrePage titre="Mes demandes" sousTitre="Avances et dépenses de caisse que vous avez saisies." />
      <Carte>{liste ? <TableauDemandes demandes={liste} vide="Aucune demande pour l'instant." /> : <Chargement />}</Carte>
    </div>
  );
}
