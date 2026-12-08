// ============================================================
// features/caisse/components/PieceCaisse.tsx
// Pièce de caisse imprimable (PDF via « Imprimer → Enregistrer en PDF »).
// Le contenu vient uniquement du dossier enregistré : numéro unique,
// montant, validations horodatées. Le bon de caisse se signe à la main
// au moment de la remise des fonds, puis il est scanné et archivé.
// ============================================================

"use client";

import React from "react";
import Image from "next/image";
import type { DetailDemandeCaisse } from "@/lib/api/caisse.api";
import { ADRESSE_ENTETE, MENTIONS_LEGALES, STYLE_IMPRESSION } from "@/features/absences/components/DocumentMission";
import { LIBELLE_ROLE, LIBELLE_TYPE, dateFr, fcfa, montantEnLettres } from "../utils";

export function PieceCaisse({ d }: { d: DetailDemandeCaisse }) {
  if (!d.piece) return null;
  const accords = d.validations.filter((v) => v.decision === "OK" && (!d.soumiseLe || new Date(v.createdAt) >= new Date(d.soumiseLe)));
  const lettres = montantEnLettres(d.montant);

  return (
    <div>
      <style>{STYLE_IMPRESSION}</style>
      <div className="sans-impression flex justify-end mb-3">
        <button onClick={() => window.print()} className="px-4 py-2 text-sm font-bold border border-slate-300 bg-white hover:bg-slate-50">
          Imprimer / enregistrer en PDF
        </button>
      </div>
      <article className="zone-impression bg-white border border-slate-200 p-8 text-[13px] text-slate-900 max-w-[210mm] mx-auto">
        <div className="flex items-start justify-between pb-4 border-b border-slate-300">
          <Image src="/logo.png" alt="Agilly" width={120} height={83} priority />
          <p className="text-[11px] leading-5 text-slate-600 text-right">
            {ADRESSE_ENTETE.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
          </p>
        </div>

        <div className="text-center my-6">
          <h1 className="text-lg font-black tracking-wide uppercase">Pièce de caisse</h1>
          <p className="text-xs text-slate-600 mt-1">{LIBELLE_TYPE[d.type]} · Direction Financière et Comptable</p>
          <p className="mt-2 font-mono font-bold text-base">N° {d.piece.numero}</p>
        </div>

        <table className="w-full border-collapse mb-6">
          <tbody>
            {[
              ["Référence de la demande", d.reference],
              ["Date d'édition", dateFr(d.piece.editeeLe, true)],
              ["Demandeur", d.demandeurNom ?? "—"],
              ["Bénéficiaire", d.beneficiaire || d.demandeurNom || "—"],
              ["Motif", d.motif],
              ["Montant", fcfa(d.montant)],
              ["Montant en lettres", `${lettres.charAt(0).toUpperCase()}${lettres.slice(1)} francs CFA`],
            ].map(([k, v]) => (
              <tr key={k}>
                <th className="border border-slate-300 bg-slate-50 px-3 py-2 text-left w-48 font-semibold">{k}</th>
                <td className="border border-slate-300 px-3 py-2">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="font-bold text-xs uppercase tracking-wider mb-2">Validations électroniques</h2>
        <table className="w-full border-collapse mb-6 text-xs">
          <thead>
            <tr className="bg-slate-50">
              <th className="border border-slate-300 px-2 py-1.5 text-left">Niveau</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Valideur</th>
              <th className="border border-slate-300 px-2 py-1.5 text-left">Date</th>
            </tr>
          </thead>
          <tbody>
            {accords.map((v) => (
              <tr key={v.id}>
                <td className="border border-slate-300 px-2 py-1.5">{LIBELLE_ROLE[v.role] ?? v.role}</td>
                <td className="border border-slate-300 px-2 py-1.5">{v.valideurNom ?? "—"}</td>
                <td className="border border-slate-300 px-2 py-1.5">{dateFr(v.createdAt, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="font-bold text-xs uppercase tracking-wider mb-2">Bon de caisse · remise des fonds</h2>
        <div className="grid grid-cols-2 gap-6 mb-8">
          {["Remis par (caisse)", "Reçu par (bénéficiaire)"].map((t) => (
            <div key={t} className="border border-slate-300 p-3 h-28">
              <p className="text-xs font-semibold">{t}</p>
              <p className="text-[11px] text-slate-500 mt-1">Nom, date et signature</p>
            </div>
          ))}
        </div>

        <p className="text-[10px] text-slate-500 border-t border-slate-300 pt-3">
          Pièce éditée par {d.piece.editeurNom ?? "la caisse"} depuis le Portail Agilly. Numéro unique, non réutilisable. Le bon signé est scanné et
          archivé dans le dossier {d.reference}.
          <br />
          {MENTIONS_LEGALES}
        </p>
      </article>
    </div>
  );
}
