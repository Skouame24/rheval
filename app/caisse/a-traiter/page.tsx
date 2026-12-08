"use client";

import React, { useEffect, useState } from "react";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Carte, Chargement, TableauDemandes, TitrePage } from "@/features/caisse/components/Elements";

export default function ATraiterCaisse() {
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  useEffect(() => {
    caisseApi.lister("a-traiter").then(setListe).catch((e) => toast.depuisErreur(e, "La liste n'a pas pu être chargée."));
  }, []);
  return (
    <div>
      <TitrePage titre="À traiter" sousTitre="Validations, pièces à éditer, décaissements, bons à archiver et écritures qui attendent votre action." />
      <Carte>{liste ? <TableauDemandes demandes={liste} vide="Rien ne vous attend pour le moment." montrerDemandeur /> : <Chargement />}</Carte>
    </div>
  );
}
