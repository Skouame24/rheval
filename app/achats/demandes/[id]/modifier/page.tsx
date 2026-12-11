// ============================================================
// app/achats/demandes/[id]/modifier/page.tsx — modifier un brouillon
// ou corriger une demande renvoyée
// ============================================================

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { achatsApi, type DetailDemandeAchat } from "@/lib/api/achats.api";
import { messageErreur } from "@/lib/ui/toast";
import { Chargement } from "@/features/caisse/components/Elements";
import { EnTete } from "@/features/achats/components/Elements";
import { FormulaireDemande } from "@/features/achats/components/FormulaireDemande";

export default function ModifierDemandeAchat() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<DetailDemandeAchat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    achatsApi
      .detail(id)
      .then((r) => {
        if (!actif) return;
        if (!r.actions.includes("modifier")) setErreur("Cette demande ne peut plus être modifiée.");
        else setD(r);
      })
      .catch((e) => actif && setErreur(messageErreur(e, "Impossible d'ouvrir la demande.")));
    return () => {
      actif = false;
    };
  }, [id]);

  if (erreur)
    return (
      <div className="bg-white border border-slate-200 p-6 text-sm">
        <p>{erreur}</p>
        <Link href={`/achats/demandes/${id}`} className="inline-block mt-3 font-bold text-[#C25E00] hover:underline">
          Voir la demande
        </Link>
      </div>
    );
  if (!d) return <Chargement forme="dossier" />;
  return (
    <div className="flex flex-col gap-5">
      <EnTete
        titre={d.statut === "RETOURNEE" ? `Corriger la demande ${d.numero ?? ""}` : "Modifier le brouillon"}
        sousTitre={d.statut === "RETOURNEE" ? "Tenez compte du motif, puis renvoyez : la demande repart chez votre responsable." : undefined}
      />
      <FormulaireDemande existante={d} />
    </div>
  );
}
