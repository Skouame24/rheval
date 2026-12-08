"use client";

import React, { useEffect, useMemo, useState } from "react";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Carte, Chargement, TableauDemandes, TitrePage } from "@/features/caisse/components/Elements";
import { STATUT } from "@/features/caisse/utils";

export default function ToutesDemandesCaisse() {
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  const [type, setType] = useState("");
  const [statut, setStatut] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    caisseApi.lister("toutes").then(setListe).catch((e) => toast.depuisErreur(e, "Les demandes n'ont pas pu être chargées."));
  }, []);
  const filtrees = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (liste ?? []).filter(
      (d) =>
        (!type || d.type === type) &&
        (!statut || d.statut === statut) &&
        (!t || `${d.reference} ${d.demandeurNom ?? ""} ${d.motif}`.toLowerCase().includes(t)),
    );
  }, [liste, type, statut, q]);
  const champ = "border border-slate-300 bg-white px-3 py-2 text-sm";
  return (
    <div>
      <TitrePage titre="Toutes les demandes" sousTitre="Selon vos droits : toutes les demandes pour les rôles financiers, sinon les vôtres et celles de votre équipe." />
      <div className="flex flex-wrap gap-2 mb-4">
        <input className={`${champ} flex-1 min-w-48`} placeholder="Référence, demandeur, motif…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={champ} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Tous les types</option>
          <option value="AVANCE">Avances</option>
          <option value="DEPENSE">Dépenses</option>
        </select>
        <select className={champ} value={statut} onChange={(e) => setStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT).map(([k, v]) => (
            <option key={k} value={k}>{v.libelle}</option>
          ))}
        </select>
      </div>
      <Carte>{liste ? <TableauDemandes demandes={filtrees} vide="Aucune demande ne correspond." montrerDemandeur /> : <Chargement />}</Carte>
    </div>
  );
}
