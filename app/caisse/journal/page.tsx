"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type EntreeJournal } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Carte, Chargement, TitrePage } from "@/features/caisse/components/Elements";
import { dateFr } from "@/features/caisse/utils";

export default function JournalCaisse() {
  const [liste, setListe] = useState<EntreeJournal[] | null>(null);
  useEffect(() => {
    caisseApi.journal().then(setListe).catch((e) => toast.depuisErreur(e, "Le journal n'a pas pu être chargé."));
  }, []);
  return (
    <div>
      <TitrePage titre="Journal d'audit" sousTitre="Toutes les actions, horodatées, avec leur auteur et leur adresse. Le journal ne peut être ni modifié ni effacé." />
      <Carte>
        {!liste ? <Chargement /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Acteur</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Objet</th><th className="py-2">Adresse</th>
              </tr></thead>
              <tbody>
                {liste.map((j) => (
                  <tr key={j.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{dateFr(j.createdAt, true)}</td>
                    <td className="py-2 pr-3">{j.acteurNom ?? "—"}</td>
                    <td className="py-2 pr-3 font-semibold">{j.action.replace(/_/g, " ").toLowerCase()}</td>
                    <td className="py-2 pr-3">{j.objet === "demande" && j.objetId ? <Link className="text-[#C25E00] hover:underline" href={`/caisse/demandes/${j.objetId}`}>demande</Link> : j.objet}</td>
                    <td className="py-2 text-xs text-slate-500">{j.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
    </div>
  );
}
