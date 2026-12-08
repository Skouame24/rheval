"use client";

import React, { useEffect, useState } from "react";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Bouton, Carte, Chargement, TableauDemandes, TitrePage } from "@/features/caisse/components/Elements";

const champ = "border border-slate-300 bg-white px-3 py-2 text-sm";

export default function ComptabiliteCaisse() {
  const annee = new Date().getFullYear();
  const [du, setDu] = useState(`${annee}-01-01`);
  const [au, setAu] = useState(new Date().toISOString().slice(0, 10));
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    caisseApi.lister("toutes").then((l) => setListe(l.filter((d) => d.statut === "BON_ARCHIVE" || d.statut === "COMPTABILISEE")))
      .catch((e) => toast.depuisErreur(e, "Les dossiers n'ont pas pu être chargés."));
  }, []);

  const exporter = async () => {
    setOccupe(true);
    try { await caisseApi.exporterEcritures(du, au); toast.succes("Export téléchargé."); }
    catch (e) { toast.depuisErreur(e, "L'export n'a pas pu être généré."); }
    finally { setOccupe(false); }
  };

  return (
    <div>
      <TitrePage titre="Comptabilité & export" sousTitre="Dossiers à comptabiliser et export des écritures (CSV lisible par Excel), en attendant le connecteur vers le logiciel comptable." />
      <Carte titre="Export des écritures" className="mb-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Du<input type="date" className={champ} value={du} onChange={(e) => setDu(e.target.value)} /></label>
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">Au<input type="date" className={champ} value={au} onChange={(e) => setAu(e.target.value)} /></label>
          <Bouton disabled={occupe} onClick={exporter}>Télécharger le CSV</Bouton>
        </div>
      </Carte>
      <Carte titre="À comptabiliser">
        {liste ? <TableauDemandes demandes={liste.filter((d) => d.statut === "BON_ARCHIVE")} vide="Aucun dossier en attente de comptabilisation." montrerDemandeur /> : <Chargement />}
      </Carte>
    </div>
  );
}
