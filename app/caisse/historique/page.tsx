"use client";

// ============================================================
// Historique : les demandes terminées (réglées et comptabilisées,
// ou annulées), regroupées par mois, avec recherche et filtres.
// ============================================================

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { Chargement, EtatVide } from "@/features/caisse/components/Elements";
import { IconeBillets, IconeFacture, IconeHistorique, IconeRecherche, IconeRemboursement } from "@/features/caisse/components/Icones";
import { LIBELLE_TYPE, STATUTS_CLOS, fcfa } from "@/features/caisse/utils";

type FiltreType = "TOUS" | TypeCaisse;
type FiltreIssue = "TOUS" | "REGLEE" | "ANNULEE";

const TYPES: { cle: FiltreType; libelle: string }[] = [
  { cle: "TOUS", libelle: "Tous les types" },
  { cle: "DEPENSE", libelle: "Factures" },
  { cle: "AVANCE", libelle: "Avances" },
  { cle: "REMBOURSEMENT", libelle: "Remboursements" },
];
const ISSUES: { cle: FiltreIssue; libelle: string }[] = [
  { cle: "TOUS", libelle: "Toutes" },
  { cle: "REGLEE", libelle: "Réglées" },
  { cle: "ANNULEE", libelle: "Annulées" },
];

// La date de clôture est la dernière mise à jour du dossier (comptabilisation ou annulation)
const dateCloture = (d: DemandeCaisse) => new Date(d.updatedAt);
const moisDe = (d: Date) => d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function IconeType({ type }: { type: TypeCaisse }) {
  return type === "AVANCE" ? <IconeBillets /> : type === "REMBOURSEMENT" ? <IconeRemboursement /> : <IconeFacture />;
}

function exporterCsv(lignes: DemandeCaisse[]) {
  const echapper = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const entete = ["Référence", "Pièce", "Type", "Motif", "Bénéficiaire", "Montant (FCFA)", "Issue", "Demandée le", "Close le"];
  const corps = lignes.map((d) =>
    [
      d.reference,
      d.piece?.numero ?? "",
      LIBELLE_TYPE[d.type] ?? d.type,
      d.motif,
      d.beneficiaire ?? "",
      String(d.montant),
      d.statut === "ANNULEE" ? "Annulée" : "Réglée",
      new Date(d.createdAt).toLocaleDateString("fr-FR"),
      dateCloture(d).toLocaleDateString("fr-FR"),
    ]
      .map(echapper)
      .join(";"),
  );
  const blob = new Blob(["﻿" + [entete.map(echapper).join(";"), ...corps].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `historique-caisse-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HistoriqueCaisse() {
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  const [recherche, setRecherche] = useState("");
  const [type, setType] = useState<FiltreType>("TOUS");
  const [issue, setIssue] = useState<FiltreIssue>("TOUS");
  const [annee, setAnnee] = useState<string>("TOUTES");

  useEffect(() => {
    caisseApi.lister("mes").then(setListe).catch((e) => toast.depuisErreur(e, "L’historique n’a pas pu être chargé."));
  }, []);

  const closes = useMemo(
    () => (liste ?? []).filter((d) => STATUTS_CLOS.includes(d.statut)).sort((a, b) => dateCloture(b).getTime() - dateCloture(a).getTime()),
    [liste],
  );
  const annees = useMemo(() => [...new Set(closes.map((d) => String(dateCloture(d).getFullYear())))], [closes]);

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return closes.filter(
      (d) =>
        (type === "TOUS" || d.type === type) &&
        (issue === "TOUS" || (issue === "ANNULEE" ? d.statut === "ANNULEE" : d.statut === "COMPTABILISEE")) &&
        (annee === "TOUTES" || String(dateCloture(d).getFullYear()) === annee) &&
        (!q || [d.motif, d.reference, d.piece?.numero ?? "", d.beneficiaire ?? ""].some((v) => v.toLowerCase().includes(q))),
    );
  }, [closes, recherche, type, issue, annee]);

  const reglees = filtres.filter((d) => d.statut === "COMPTABILISEE");
  const totalRegle = reglees.reduce((s, d) => s + d.montant, 0);
  const nbAnnulees = filtres.length - reglees.length;

  // Regroupement par mois de clôture, du plus récent au plus ancien
  const parMois = useMemo(() => {
    const m = new Map<string, DemandeCaisse[]>();
    for (const d of filtres) {
      const cle = moisDe(dateCloture(d));
      m.set(cle, [...(m.get(cle) ?? []), d]);
    }
    return [...m.entries()];
  }, [filtres]);

  const filtreActif = recherche.trim() !== "" || type !== "TOUS" || issue !== "TOUS" || annee !== "TOUTES";
  const reinitialiser = () => { setRecherche(""); setType("TOUS"); setIssue("TOUS"); setAnnee("TOUTES"); };

  return (
    <div className="max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Historique</h1>
          <p className="text-sm text-slate-500 mt-1">Vos demandes terminées : réglées et comptabilisées, ou annulées.</p>
        </div>
        {filtres.length > 0 && (
          <button type="button" onClick={() => exporterCsv(filtres)} className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400">
            Télécharger (Excel, CSV)
          </button>
        )}
      </header>

      {!liste ? (
        <Chargement forme="tableau" />
      ) : closes.length === 0 ? (
        <EtatVide
          icone={<IconeHistorique taille={26} />}
          titre="Pas encore de demande terminée"
          texte="Une demande arrive ici quand elle est réglée et comptabilisée, ou si elle est annulée. Celles en cours sont dans « Mes demandes »."
          action={<Link href="/caisse/demandes" className="text-sm font-bold text-[#C25E00] hover:underline">Voir mes demandes en cours</Link>}
        />
      ) : (
        <>
          {/* Totaux sur la sélection */}
          <div className="grid grid-cols-3 gap-px bg-slate-200 border border-slate-200 mb-5">
            <div className="bg-white px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">Demandes réglées</span>
              <span className="block text-2xl font-extrabold tabular-nums mt-1">{reglees.length}</span>
            </div>
            <div className="bg-white px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">Montant réglé{annee !== "TOUTES" ? ` en ${annee}` : ""}</span>
              <span className="block text-2xl font-extrabold tabular-nums mt-1 whitespace-nowrap">{fcfa(totalRegle)}</span>
            </div>
            <div className="bg-white px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">Annulées</span>
              <span className="block text-2xl font-extrabold tabular-nums mt-1 text-slate-500">{nbAnnulees}</span>
            </div>
          </div>

          {/* Recherche et filtres */}
          <div className="bg-white border border-slate-200 p-3 mb-6 flex flex-col gap-3">
            <label className="flex items-center gap-2 border-2 border-slate-200 focus-within:border-[#F0822A] px-3 transition-colors">
              <IconeRecherche taille={16} className="text-slate-400 shrink-0" />
              <span className="sr-only">Rechercher</span>
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un motif, une référence, un n° de pièce, un bénéficiaire…"
                className="flex-1 min-w-0 py-2 text-sm bg-transparent focus:outline-none"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Choix valeurs={TYPES} valeur={type} onChange={setType} libelle="Type" />
              <span className="w-px h-6 bg-slate-200 mx-1 hidden sm:block" aria-hidden />
              <Choix valeurs={ISSUES} valeur={issue} onChange={setIssue} libelle="Issue" />
              <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
                Année
                <select value={annee} onChange={(e) => setAnnee(e.target.value)} className="border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold focus:outline-none focus:border-[#F0822A]">
                  <option value="TOUTES">Toutes</option>
                  {annees.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
            </div>
          </div>

          {filtres.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 p-8 text-center">
              <p className="font-bold text-slate-800">Aucune demande ne correspond</p>
              <p className="text-sm text-slate-500 mt-1">Modifiez la recherche ou les filtres.</p>
              {filtreActif && <button type="button" onClick={reinitialiser} className="mt-3 text-sm font-bold text-[#C25E00] hover:underline">Effacer les filtres</button>}
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {parMois.map(([mois, dossiers]) => (
                <section key={mois}>
                  <div className="flex items-baseline justify-between gap-3 mb-2 px-1">
                    <h2 className="text-sm font-bold text-slate-900">{majuscule(mois)}</h2>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {dossiers.length} demande{dossiers.length > 1 ? "s" : ""} · {fcfa(dossiers.filter((d) => d.statut === "COMPTABILISEE").reduce((s, d) => s + d.montant, 0))}
                    </span>
                  </div>
                  <ul className="bg-white border border-slate-200 divide-y divide-slate-100">
                    {dossiers.map((d) => <LigneHistorique key={d.id} d={d} />)}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Choix<T extends string>({ valeurs, valeur, onChange, libelle }: { valeurs: { cle: T; libelle: string }[]; valeur: T; onChange: (v: T) => void; libelle: string }) {
  return (
    <div role="radiogroup" aria-label={libelle} className="flex flex-wrap gap-1">
      {valeurs.map((v) => (
        <button
          key={v.cle}
          type="button"
          role="radio"
          aria-checked={valeur === v.cle}
          onClick={() => onChange(v.cle)}
          className={`px-3 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A] ${
            valeur === v.cle ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {v.libelle}
        </button>
      ))}
    </div>
  );
}

function LigneHistorique({ d }: { d: DemandeCaisse }) {
  const annulee = d.statut === "ANNULEE";
  const cloture = dateCloture(d);
  return (
    <li>
      <Link href={`/caisse/historique/${d.id}`} className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 hover:bg-[#FFF6EE] transition-colors focus:outline-none focus-visible:bg-[#FFF6EE]">
        {/* date de clôture */}
        <span className="text-center leading-none">
          <span className={`block text-xl font-extrabold tabular-nums ${annulee ? "text-slate-400" : "text-slate-900"}`}>{cloture.getDate()}</span>
          <span className="block text-[11px] text-slate-500 mt-1">{cloture.toLocaleDateString("fr-FR", { month: "short" })}</span>
        </span>

        <span className="min-w-0 flex items-center gap-3">
          <span className={`w-9 h-9 shrink-0 flex items-center justify-center ${annulee ? "bg-slate-100 text-slate-400" : "bg-orange-50 text-[#F0822A]"}`}>
            <IconeType type={d.type} />
          </span>
          <span className="min-w-0">
            <span className={`block text-sm font-bold truncate ${annulee ? "text-slate-500" : "text-slate-900"}`}>{d.motif}</span>
            <span className="block text-xs text-slate-500 truncate">
              {LIBELLE_TYPE[d.type]} · {d.reference}
              {d.piece?.numero ? ` · Pièce ${d.piece.numero}` : ""}
              {d.beneficiaire ? ` · ${d.beneficiaire}` : ""}
            </span>
          </span>
        </span>

        <span className="text-right">
          <span className={`block text-base font-extrabold tabular-nums whitespace-nowrap ${annulee ? "text-slate-400 line-through" : "text-slate-900"}`}>{fcfa(d.montant)}</span>
          <span className={`inline-block mt-1 text-[11px] font-bold px-1.5 py-0.5 border ${annulee ? "text-slate-500 border-slate-300 bg-slate-50" : "text-emerald-800 border-emerald-300 bg-emerald-50"}`}>
            {annulee ? "Annulée" : "Réglée"}
          </span>
        </span>
      </Link>
    </li>
  );
}
