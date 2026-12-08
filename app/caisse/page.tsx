"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type Caisse, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { Carte, Chargement, TableauDemandes, TitrePage } from "@/features/caisse/components/Elements";
import { fcfa } from "@/features/caisse/utils";

export default function AccueilCaisse() {
  const { profil, aRole } = useCaisse();
  const [mes, setMes] = useState<DemandeCaisse[] | null>(null);
  const [aTraiter, setATraiter] = useState<DemandeCaisse[]>([]);
  const [caisses, setCaisses] = useState<Caisse[]>([]);
  const finance = aRole("TRESORIER", "DFC", "DG", "CAISSIER", "COMPTABLE", "ADMIN_CAISSE", "AUDITEUR");

  useEffect(() => {
    Promise.all([caisseApi.lister("mes"), caisseApi.lister("a-traiter"), finance ? caisseApi.caisses() : Promise.resolve([])])
      .then(([m, t, c]) => {
        setMes(m);
        setATraiter(t);
        setCaisses(c);
      })
      .catch((e) => toast.depuisErreur(e, "Le tableau de bord n'a pas pu être chargé."));
  }, [finance]);

  if (!mes) return <Chargement />;
  const enCours = mes.filter((d) => !["COMPTABILISEE", "ANNULEE"].includes(d.statut));
  const retournees = mes.filter((d) => d.statut === "RETOURNEE");

  const tuile = (libelle: string, valeur: React.ReactNode, lien?: string) => {
    const contenu = (
      <div className="bg-white border border-slate-200 p-4 hover:border-[#F0822A] transition-colors">
        <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">{libelle}</p>
        <p className="text-2xl font-black mt-1">{valeur}</p>
      </div>
    );
    return lien ? <Link href={lien}>{contenu}</Link> : contenu;
  };

  return (
    <div>
      <TitrePage
        titre={`Bonjour${profil?.nom ? `, ${profil.nom.split(" ")[0]}` : ""}`}
        sousTitre="Avances et dépenses de caisse : demande, validation, décaissement et archivage."
        action={<Link href="/caisse/nouvelle" className="px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#d96f1c]">Nouvelle demande</Link>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {tuile("Mes demandes en cours", enCours.length, "/caisse/demandes")}
        {tuile("Retournées à corriger", retournees.length, "/caisse/demandes")}
        {tuile("À traiter par moi", aTraiter.length, "/caisse/a-traiter")}
        {finance && caisses[0] ? tuile(`Solde ${caisses[0].libelle}`, fcfa(caisses[0].solde), "/caisse/caisses") : tuile("Mon supérieur", <span className="text-base">{profil?.superieur?.nom ?? "Non renseigné"}</span>)}
      </div>
      {aTraiter.length > 0 && (
        <Carte titre="En attente de votre action" className="mb-6">
          <TableauDemandes demandes={aTraiter.slice(0, 8)} vide="" montrerDemandeur />
        </Carte>
      )}
      <Carte titre="Mes dernières demandes">
        <TableauDemandes demandes={mes.slice(0, 10)} vide="Vous n'avez encore fait aucune demande de caisse." />
      </Carte>
    </div>
  );
}
