// ============================================================
// app/achats/demandes/page.tsx — mes demandes
// ============================================================

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Chargement, EtatVide, TitrePage } from "@/features/caisse/components/Elements";
import { IconeAttention, IconeDossiers } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { CarteDemande, Onglets } from "@/features/achats/components/Elements";
import { STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

const boutonNouvelle = (
  <Link href="/achats/nouvelle" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#F0822A] hover:bg-[#D96F1D] text-white">
    + Exprimer un besoin
  </Link>
);

export default function MesDemandesAchat() {
  const { profil } = useAchats();
  const { demandes, erreur } = useDemandes("mes");
  const [onglet, setOnglet] = useState<"en-cours" | "closes">("en-cours");

  return (
    <div>
      <TitrePage titre="Mes demandes" sousTitre="Vos demandes et celles faites pour vous." action={boutonNouvelle} />
      {erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement />
      ) : demandes.length === 0 ? (
        <EtatVide
          icone={<IconeDossiers taille={26} />}
          titre="Aucune demande pour l'instant"
          texte="Exprimez un besoin : votre N+1 le valide, puis le service Achats s'occupe du prix et de la commande."
          action={boutonNouvelle}
        />
      ) : (
        (() => {
          const enCours = demandes.filter((d) => !STATUTS_CLOS.includes(d.statut));
          const closes = demandes.filter((d) => STATUTS_CLOS.includes(d.statut));
          const liste = onglet === "en-cours" ? enCours : closes;
          return (
            <>
              <Onglets
                onglets={[
                  { cle: "en-cours", libelle: "En cours", nombre: enCours.length },
                  { cle: "closes", libelle: "Terminées", nombre: closes.length },
                ]}
                actif={onglet}
                onChange={setOnglet}
              />
              {liste.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">{onglet === "en-cours" ? "Aucune demande en cours." : "Aucune demande terminée."}</p>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {liste.map((d) => (
                    <CarteDemande key={d.id} d={d} moi={profil?.id} />
                  ))}
                </div>
              )}
            </>
          );
        })()
      )}
    </div>
  );
}
