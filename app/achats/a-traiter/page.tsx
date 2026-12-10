// ============================================================
// app/achats/a-traiter/page.tsx — demandes qui attendent une action de moi
// (N+1, RH, Achats, Finance, Direction générale)
// ============================================================

"use client";

import React from "react";
import { Chargement, EtatVide, TitrePage } from "@/features/caisse/components/Elements";
import { IconeAFaire, IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { CarteDemande } from "@/features/achats/components/Elements";
import { useDemandes } from "@/features/achats/useDemandes";

export default function ATraiterAchats() {
  const { profil } = useAchats();
  const { demandes, erreur } = useDemandes("a-traiter");

  return (
    <div>
      <TitrePage titre="À traiter" sousTitre="Les demandes qui attendent votre décision ou votre action, les plus urgentes en premier." />
      {erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement />
      ) : demandes.length === 0 ? (
        <EtatVide icone={<IconeAFaire taille={26} />} titre="Rien à traiter" texte="Vous recevez une notification dès qu'une demande attend votre action." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {demandes.map((d) => (
            <CarteDemande key={d.id} d={d} moi={profil?.id} montrerDemandeur />
          ))}
        </div>
      )}
    </div>
  );
}
