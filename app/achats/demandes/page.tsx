// ============================================================
// app/achats/demandes/page.tsx — mes demandes
// Même grammaire que Missions : en-tête, alerte « à corriger »,
// onglets à compteurs, recherche, une demande par ligne.
// ============================================================

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { EnTete, LIEN_PRIMAIRE, LIEN_SECONDAIRE, ListeDemandes, Onglets } from "@/features/achats/components/Elements";
import { STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

type Onglet = "toutes" | "corriger" | "en-cours" | "terminees";

export default function MesDemandesAchat() {
  const { profil } = useAchats();
  const { demandes, erreur } = useDemandes("mes");
  const [onglet, setOnglet] = useState<Onglet>("toutes");
  const [recherche, setRecherche] = useState("");

  const groupes = useMemo(() => {
    const toutes = demandes ?? [];
    return {
      toutes,
      corriger: toutes.filter((d) => d.statut === "RETOURNEE" || d.statut === "BROUILLON"),
      "en-cours": toutes.filter((d) => !STATUTS_CLOS.includes(d.statut) && d.statut !== "RETOURNEE" && d.statut !== "BROUILLON"),
      terminees: toutes.filter((d) => STATUTS_CLOS.includes(d.statut)),
    } satisfies Record<Onglet, typeof toutes>;
  }, [demandes]);

  const q = recherche.trim().toLowerCase();
  const liste = groupes[onglet].filter((d) => !q || `${d.objet} ${d.numero ?? ""} ${d.beneficiaireNom ?? ""}`.toLowerCase().includes(q));
  const nbCorriger = groupes.corriger.filter((d) => d.statut === "RETOURNEE").length;

  return (
    <div className="flex flex-col gap-5">
      <EnTete
        titre="Mes demandes"
        sousTitre="Où en sont vos besoins en matériel, et ce qu'il vous reste à faire."
        actions={
          <>
            <Link href="/achats/historique" className={LIEN_SECONDAIRE}>
              Voir l&apos;historique
            </Link>
            <Link href="/achats/nouvelle" className={LIEN_PRIMAIRE}>
              Exprimer un besoin
            </Link>
          </>
        }
      />

      {nbCorriger > 0 && onglet !== "corriger" && (
        <button
          type="button"
          onClick={() => setOnglet("corriger")}
          className="flex items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-3 text-left text-[13px] hover:bg-red-100/60 transition-colors"
        >
          <span className="text-red-900">
            <strong>
              {nbCorriger} demande{nbCorriger > 1 ? "s" : ""}
            </strong>{" "}
            {nbCorriger > 1 ? "attendent" : "attend"} une correction de votre part.
          </span>
          <span className="font-bold text-red-800 whitespace-nowrap">Les voir</span>
        </button>
      )}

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
            actif={onglet}
            onChange={setOnglet}
            onglets={[
              { cle: "toutes", libelle: "Toutes", nombre: groupes.toutes.length },
              { cle: "corriger", libelle: "À corriger ou envoyer", nombre: groupes.corriger.length, alerte: nbCorriger > 0 },
              { cle: "en-cours", libelle: "En cours", nombre: groupes["en-cours"].length },
              { cle: "terminees", libelle: "Terminées", nombre: groupes.terminees.length },
            ]}
          />
          <div className="p-3 flex flex-wrap items-center gap-2 border-b border-slate-100">
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher : article, référence, bénéficiaire…"
              aria-label="Rechercher une demande"
              className="h-9 min-w-[220px] flex-1 max-w-sm px-3 bg-slate-50 border border-slate-300 text-[13px] text-slate-900 focus:border-[#F0822A] focus:bg-white focus:outline-none"
            />
            <span className="ml-auto text-[12px] text-slate-500">
              {liste.length} demande{liste.length > 1 ? "s" : ""}
            </span>
          </div>
          {liste.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-bold text-slate-800">
                {q ? "Aucune demande ne correspond à cette recherche." : demandes.length === 0 ? "Vous n'avez pas encore fait de demande." : "Rien dans cet onglet."}
              </p>
              <p className="text-[13px] text-slate-500 mt-1">
                {demandes.length === 0 ? "Décrivez un besoin : votre responsable le confirme, puis le service Achats s'occupe du prix et de la commande." : ""}
              </p>
              {demandes.length === 0 && (
                <Link href="/achats/nouvelle" className={`${LIEN_PRIMAIRE} mt-4`}>
                  Exprimer un besoin
                </Link>
              )}
            </div>
          ) : (
            <ListeDemandes demandes={liste} moi={profil?.id} />
          )}
        </section>
      )}
    </div>
  );
}
