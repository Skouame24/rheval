"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { CarteDossier, Chargement } from "@/features/caisse/components/Elements";
import { EXPLICATION_TYPE, LIBELLE_TYPE } from "@/features/caisse/utils";

export default function AccueilCaisse() {
  const { profil, aTraiter } = useCaisse();
  const [mes, setMes] = useState<DemandeCaisse[] | null>(null);

  useEffect(() => {
    caisseApi.lister("mes").then(setMes).catch((e) => toast.depuisErreur(e, "Vos demandes n’ont pas pu être chargées."));
  }, []);

  const enCours = (mes ?? []).filter((d) => !["COMPTABILISEE", "ANNULEE"].includes(d.statut));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-black tracking-tight">Pièces de caisse</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Demandez de l’argent à la caisse de l’entreprise. Votre demande est validée par votre responsable, la Trésorerie, la DFC
          puis la Direction Générale. Vous êtes prévenu à chaque étape.
        </p>
      </div>

      {aTraiter > 0 && (
        <Link href="/caisse/a-faire" className="flex items-center justify-between bg-[#F0822A] text-white px-5 py-4 hover:bg-[#d96f1c]">
          <span className="font-bold">{aTraiter} dossier{aTraiter > 1 ? "s attendent" : " attend"} votre action</span>
          <span className="text-sm font-bold">Voir →</span>
        </Link>
      )}

      <section>
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-3">Faire une demande</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {(["DEPENSE", "AVANCE"] as const).map((t) => (
            <Link key={t} href={`/caisse/nouvelle?type=${t}`} className="group bg-white border border-slate-200 p-5 hover:border-[#F0822A]">
              <p className="font-black text-slate-900">{LIBELLE_TYPE[t]}</p>
              <p className="text-sm text-slate-600 mt-1">{EXPLICATION_TYPE[t]}</p>
              <p className="text-sm font-bold text-[#C25E00] mt-3 group-hover:underline">
                {t === "DEPENSE" ? "Faire payer une facture →" : "Demander une avance →"}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">Mes demandes en cours</h2>
          <Link href="/caisse/demandes" className="text-xs font-bold text-[#C25E00] hover:underline">Tout voir</Link>
        </div>
        {!mes ? (
          <Chargement />
        ) : enCours.length === 0 ? (
          <p className="text-sm text-slate-500 bg-white border border-slate-200 p-5">Aucune demande en cours.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {enCours.map((d) => <CarteDossier key={d.id} d={d} moi={profil?.id} />)}
          </div>
        )}
      </section>
    </div>
  );
}
