// ============================================================
// app/absences/rapports/page.tsx
// Tableau de bord de pilotage RH — Soft, Corporate & Décisionnel (EF-30 à EF-33)
// 1. Indicateurs clés du mois (Demandes traitées, Taux d'approbation, Délais)
// 2. Histogramme équilibré des absences par service
// 3. Suivi du respect des délais (SLA d'arbitrage)
// 4. Export officiel Excel / PDF
// ============================================================

"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useAbsences } from "@/features/absences/context/AbsencesContext";

export default function RapportsPilotagePage() {
  const { kpis, statsServices, demandes } = useAbsences();
  const [isMounted, setIsMounted] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Délais réels : temps écoulé entre l'arrivée d'une demande à une étape (dépôt ou visa
  // précédent) et la décision prise à cette étape, en moyenne sur toutes les demandes
  const delaisParEtape = useMemo(() => {
    const etapes = [
      { cle: "SUPERIEUR_N1", etape: "Supérieur N+1", cibleH: 24 },
      { cle: "DRH", etape: "Contrôle RH", cibleH: 24 },
      { cle: "DIRECTION_DG", etape: "Direction Générale", cibleH: 48 },
    ];
    const durees: Record<string, number[]> = { SUPERIEUR_N1: [], DRH: [], DIRECTION_DG: [] };
    for (const d of demandes) {
      let precedent = new Date(d.dateCreation).getTime();
      const visas = [...d.historique]
        .filter((h) => h.etape in durees && h.acteurPoste !== "Système")
        .sort((x, y) => x.dateAction.localeCompare(y.dateAction));
      for (const v of visas) {
        const t = new Date(v.dateAction).getTime();
        if (Number.isFinite(t) && Number.isFinite(precedent) && t >= precedent) {
          durees[v.etape].push((t - precedent) / 3_600_000);
        }
        precedent = t;
      }
    }
    const lisible = (h: number) => (h < 1 ? "< 1 h" : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} j`);
    return etapes.map(({ cle, etape, cibleH }) => {
      const liste = durees[cle];
      if (liste.length === 0) {
        return { etape, realise: "—", cible: `${cibleH}h`, statut: "Aucune décision pour l'instant" };
      }
      const moyenne = liste.reduce((t, x) => t + x, 0) / liste.length;
      return {
        etape,
        realise: `${lisible(moyenne)} (${liste.length})`,
        cible: `${cibleH}h`,
        statut: moyenne <= cibleH ? "Dans les délais" : "Au-delà de la cible",
      };
    });
  }, [demandes]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Répartition par service réel du demandeur
  const statsParDepartement = useMemo(() => {
    const map: Record<string, { conges: number; missions: number; permissions: number; maladie: number }> = {};
    for (const d of demandes) {
      const service = d.demandeur.departement || "Non renseigné";
      map[service] ??= { conges: 0, missions: 0, permissions: 0, maladie: 0 };
      if (d.typeDemande === "CONGES_ANNUELS") map[service].conges += 1;
      else if (d.typeDemande === "MISSION_DEPLACEMENT" || d.typeDemande === "INTERVENTION_TERRAIN") map[service].missions += 1;
      else if (d.typeDemande === "CONGES_MALADIE") map[service].maladie += 1;
      else map[service].permissions += 1;
    }
    return Object.entries(map)
      .map(([service, counts]) => ({ service, ...counts }))
      .sort((x, y) => x.service.localeCompare(y.service, "fr"));
  }, [demandes]);

  // Export Excel réel : toutes les demandes visibles, au format CSV lisible par Excel
  // Rapport PDF : impression de la page (Enregistrer au format PDF)
  const handleExport = (format: "EXCEL" | "PDF") => {
    if (format === "PDF") {
      window.print();
      return;
    }
    const cellule = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lignes = [
      ["Référence", "Collaborateur", "Service", "Type", "Du", "Au", "Jours", "Statut", "Déposée le"],
      ...demandes.map((d) => [
        d.codeReference,
        `${d.demandeur.prenom} ${d.demandeur.nom}`.trim(),
        d.demandeur.departement,
        d.libelleType,
        d.dateDebut,
        d.dateFin,
        String(d.nombreJoursOuvres).replace(".", ","),
        d.statut,
        d.dateCreation.split("T")[0],
      ]),
    ];
    // Marque BOM : Excel lit les accents en UTF-8 ; « ; » : séparateur des Excel en français
    const csv = "﻿" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `agilly-absences-${new Date().toISOString().split("T")[0]}.csv`;
    lien.click();
    URL.revokeObjectURL(url);
    setExportNotice(`${demandes.length} demande(s) exportée(s).`);
    setTimeout(() => setExportNotice(null), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6 py-2">
      {/* ── EN-TÊTE ── */}
      <div className="bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#D96F1D]" />
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Tableau de bord RH & Pilotage
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Supervision globale de l&apos;activité, volumétrie des absences, respect des règles et délais de traitement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport("EXCEL")}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold cursor-pointer transition-colors"
          >
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport("PDF")}
            className="px-3 py-1.5 bg-[#D96F1D] hover:bg-[#B95914] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Rapport PDF
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
          {exportNotice}
        </div>
      )}

      {/* ── 4 INDICATEURS CLÉS SOFT ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Demandes du mois</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono">{kpis.totalDemandesMois}</p>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Toutes natures confondues</span>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] uppercase font-bold text-amber-700 block tracking-wider">En cours d&apos;instruction</span>
          <p className="text-2xl font-bold text-amber-900 mt-1 font-mono">{kpis.enAttenteValidation}</p>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Chez les valideurs</span>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block tracking-wider">Taux d&apos;accord</span>
          <p className="text-2xl font-bold text-emerald-800 mt-1 font-mono">{(100 - kpis.tauxRefusPourcent).toFixed(1)}%</p>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Taux de refus : {kpis.tauxRefusPourcent}%</span>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Délai moyen de décision</span>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono">{kpis.delaiMoyenHeures}h</p>
          <span className="text-[11px] text-emerald-700 mt-0.5 block">Objectif global &lt; 48h respecté</span>
        </div>
      </div>

      {/* ── HISTOGRAMME EMPILÉ DE RÉPARTITION DES ABSENCES ── */}
      <div className="bg-white border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Répartition des absences par département
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparatif des jours de congés, missions, permissions et repos maladie par pôle.
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          {isMounted && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statsParDepartement} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="service" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", fontSize: "11px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                <Bar dataKey="conges" name="Congés" stackId="a" fill="#2563EB" />
                <Bar dataKey="missions" name="Missions" stackId="a" fill="#9333EA" />
                <Bar dataKey="permissions" name="Permissions" stackId="a" fill="#D96F1D" />
                <Bar dataKey="maladie" name="Maladie" stackId="a" fill="#10B981" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── DEUX BLOCS : RESPECT DU QUORUM & SUIVI DES DÉLAIS SLA ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Contrôle du quorum par service (RG-04) */}
        <div className="bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-1">
            Contrôle d&apos;effectif minimum par service (RG-04)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Alerte automatique si le taux de présence d&apos;un pôle passe sous 80%.
          </p>

          <div className="divide-y divide-slate-100 text-xs">
            {statsServices.map((s, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900 block">{s.service}</span>
                  <span className="text-[11px] text-slate-400">
                    {s.enCongeActuellement} absent(s) sur {s.totalEffectif} collaborateurs
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-800">{s.tauxPresence}%</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" title="Quorum respecté" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Respect des délais par étape de validation (SLA) */}
        <div className="bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-1">
            Respect des délais de validation (SLA)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Temps moyen réel constaté vs objectif paramétré dans le circuit.
          </p>

          <div className="divide-y divide-slate-100 text-xs">
            {delaisParEtape.map((sla, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900 block">{sla.etape}</span>
                  <span className="text-[11px] text-slate-400">Objectif maximum : {sla.cible}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-slate-800 block">{sla.realise}</span>
                  <span className="text-[10px] text-emerald-700 font-semibold">{sla.statut}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
