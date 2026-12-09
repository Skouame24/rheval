"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { CarteDossier, Chargement, EtatVide, TitrePage } from "@/features/caisse/components/Elements";
import { IconeDossiers } from "@/features/caisse/components/Icones";

export default function MesDemandesCaisse() {
  const { profil } = useCaisse();
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  useEffect(() => {
    caisseApi.lister("mes").then(setListe).catch((e) => toast.depuisErreur(e, "Vos demandes n’ont pas pu être chargées."));
  }, []);
  return (
    <div>
      <TitrePage
        titre="Mes demandes"
        sousTitre="Toutes vos demandes d’argent à la caisse, et où elles en sont."
        action={<Link href="/caisse" className="px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#d96f1c]">Nouvelle demande</Link>}
      />
      {!liste ? <Chargement /> : liste.length === 0 ? (
        <EtatVide
          icone={<IconeDossiers taille={26} />}
          titre="Vous n’avez encore fait aucune demande"
          texte="Vos demandes apparaîtront ici avec leur avancement : qui doit valider, quand l’argent est prêt, quand le dossier est clos."
          action={<Link href="/caisse" className="px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#d96f1c]">Faire une demande</Link>}
        />
      ) : (
        <div className="flex flex-col gap-3">{liste.map((d) => <CarteDossier key={d.id} d={d} moi={profil?.id} />)}</div>
      )}
    </div>
  );
}
