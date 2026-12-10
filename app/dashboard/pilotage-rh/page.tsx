// ============================================================
// app/dashboard/pilotage-rh/page.tsx
// Dashboard RH — 100% Données Réelles Neon PostgreSQL & Agilly Design System
// ============================================================

"use client";
import { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { FicheEvaluationModal } from "@/features/evaluation/components/FicheEvaluationModal";
import { ModalCreerCycle } from "@/features/evaluation/components/ModalCreerCycle";
import { ModalArbitrageRH } from "@/features/evaluation/components/ModalArbitrageRH";
import { ModalDefinirObjectifs } from "@/features/evaluation/components/ModalDefinirObjectifs";
import {
  ScaleIcon,
  RocketIcon,
  CheckCircleIcon,
  EyeIcon,
  AlertTriangleIcon,
  ArrowPathIcon,
  FileSpreadsheetIcon,
  ClockIcon,
} from "@/components/ui/Icons";
import { evaluationsApi } from "@/lib/api/evaluations.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { rhApi, type RhDashboardStats } from "@/lib/api/rh.api";
import { cyclesApi } from "@/lib/api/cycles.api";
import { exporterFicheExcel } from "@/lib/utils/exporterFiche";
import { exportPointCampagneRHToExcel } from "@/lib/utils/exportPointCampagneRH";
import type { EvaluationCycle, Cycle } from "@/types";

export default function RhDashboardPage() {
  const [isNewCycleOpen, setIsNewCycleOpen] = useState(false);
  const [selectedFicheModal, setSelectedFicheModal] = useState<EvaluationCycle | null>(null);
  const [arbitrageModalItem, setArbitrageModalItem] = useState<any | null>(null);
  const [selectedCollabForObjectifs, setSelectedCollabForObjectifs] = useState<any | null>(null);

  const [dossiers, setDossiers] = useState<EvaluationCycle[]>([]);
  const [stats, setStats] = useState<RhDashboardStats | null>(null);
  const [activeCycle, setActiveCycle] = useState<Cycle | null>(null);
  const [cronStatus, setCronStatus] = useState<any | null>(null);
  const [isTriggeringRelance, setIsTriggeringRelance] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterStatut, setFilterStatut] = useState<string>("TOUT");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [evalsRes, statsRes, cycleRes, statusRes] = await Promise.all([
        evaluationsApi.getAllForRh().catch(() => []),
        rhApi.getDashboardStats().catch(() => null),
        cyclesApi.getActif().catch(() => null),
        evaluationsApi.getRelancesStatus().catch(() => null),
      ]);
      setDossiers(evalsRes);
      setStats(statsRes);
      setActiveCycle(cycleRes);
      setCronStatus(statusRes);
    } catch (err: any) {
      console.error("[RhDashboardPage] Error fetching data:", err);
      setError("Erreur de chargement des fiches d'évaluation.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleTriggerRelances = async () => {
    let resultat: Awaited<ReturnType<typeof evaluationsApi.triggerRelances>> | null = null;
    const ok = await confirmer({
      titre: "Envoyer les relances maintenant ?",
      message: "Une relance part vers chaque personne qui doit agir sur un dossier en attente depuis au moins 5 jours.",
      points: [
        "Chaque personne concernée reçoit une notification dans le portail et un e-mail.",
        "Les relances automatiques continuent ensuite chaque matin à 08h30.",
      ],
      libelleConfirmer: "Envoyer les relances",
      action: async () => {
        setIsTriggeringRelance(true);
        try {
          resultat = await evaluationsApi.triggerRelances(5);
        } finally {
          setIsTriggeringRelance(false);
        }
      },
    });
    if (!ok || !resultat) return;
    const r = resultat as { relancesEnvoyees?: number; details?: unknown[] };
    const dossiersTraites = r.details?.length || 0;
    toast.succes(
      r.relancesEnvoyees
        ? `${r.relancesEnvoyees} relance${r.relancesEnvoyees > 1 ? "s" : ""} envoyée${r.relancesEnvoyees > 1 ? "s" : ""} pour ${dossiersTraites} dossier${dossiersTraites > 1 ? "s" : ""} en attente.`
        : "Aucun dossier n'attend depuis plus de 5 jours : aucune relance n'était nécessaire.",
      "Relances",
    );
    await loadData();
  };

  /** Export Excel du point de campagne : échec et absence de données signalés */
  const exporterPointCampagne = async () => {
    if (dossiers.length === 0) {
      toast.info("Aucune fiche d'évaluation à exporter pour le moment.");
      return;
    }
    try {
      await exportPointCampagneRHToExcel(dossiers, activeCycle, stats);
      toast.succes("Le point de campagne a été téléchargé (fichier Excel).");
    } catch (err) {
      toast.depuisErreur(err, "L'export Excel n'a pas pu être généré.");
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Format date helper
  const formatDateFr = (d?: string | Date | null) => {
    if (!d) return "";
    try {
      return new Date(d).toLocaleDateString("fr-FR");
    } catch {
      return String(d);
    }
  };

  // Arbitrages ouverts réels
  const arbitragesEnAttente = dossiers.filter((d) => ["ARBITRAGE", "ARBITRAGE_RH"].includes(d.statut));
  const objectifsAValider = dossiers.filter((d) => d.statut === "VALIDATION_OBJECTIFS_RH");

  // Filtrage
  const filteredDossiers = dossiers.filter((d) => {
    let matchFilter = filterStatut === "TOUT";
    if (filterStatut === "EN_ATTENTE") {
      matchFilter = !["VALIDE", "CLOTURE", "CLOTUREE", "ARBITRAGE", "ARBITRAGE_RH"].includes(d.statut);
    } else if (filterStatut === "OBJECTIFS_RH") {
      matchFilter = d.statut === "VALIDATION_OBJECTIFS_RH";
    } else if (filterStatut === "ARBITRAGE") {
      matchFilter = ["ARBITRAGE", "ARBITRAGE_RH"].includes(d.statut);
    } else if (filterStatut === "VALIDE") {
      matchFilter = ["VALIDE", "CLOTURE", "CLOTUREE"].includes(d.statut);
    }

    const salarieName = `${d.salarie?.prenom || ""} ${d.salarie?.nom || ""} ${d.salarie?.poste || ""}`.toLowerCase();
    const matchSearch = salarieName.includes(searchQuery.toLowerCase());
    return matchFilter && matchSearch;
  });

  // Calculs dynamiques
  const totalSalaries = stats?.totalSalaries || dossiers.length || 0;
  const fichesCompletes = dossiers.filter((d) => ["VALIDE", "CLOTURE", "CLOTUREE"].includes(d.statut)).length;
  const tauxCompletion = totalSalaries > 0 ? Math.round((fichesCompletes / totalSalaries) * 100) : 0;
  const fichesN1Done = dossiers.filter((d) => !["FIXATION_OBJECTIFS", "EN_ATTENTE_N1", "VALIDATION_OBJECTIFS_N2", "VALIDATION_OBJECTIFS_SALARIE"].includes(d.statut)).length;
  const fichesN2Done = dossiers.filter((d) => ["ACCORD_SALARIE", "VALIDATION_DRH", "EN_ATTENTE_RH", "VALIDE", "CLOTURE", "CLOTUREE"].includes(d.statut)).length;

  const handleArbitrageSuccess = async (dossierId?: string, noteFinale?: number, commentaire?: string) => {
    if (dossierId) {
      try {
        await rhApi.resolveArbitrage(dossierId, {
          ...(noteFinale !== undefined ? { noteFinale } : {}),
          decision: commentaire || "Arbitrage résolu par la Direction des Ressources Humaines",
        });
      } catch (err: any) {
        console.error("[RhDashboardPage] Erreur arbitrage:", err);
        throw err; // affiché dans la fenêtre d'arbitrage
      }
    }
    setArbitrageModalItem(null);
    await loadData();
  };

  const getStatutLabel = (statut: string) => {
    switch (statut) {
      case "FIXATION_OBJECTIFS": return "Fixation Objectifs";
      case "VALIDATION_OBJECTIFS_N2": return "Validation Objectifs N+2";
      case "VALIDATION_OBJECTIFS_SALARIE": return "Accord Objectifs Salarié";
      case "EN_ATTENTE_N1": return "En attente Manager";
      case "EVALUATION_N1": return "Évaluation Manager";
      case "EN_ATTENTE_N2": return "En attente N+2";
      case "VALIDATION_N2":
      case "VALIDATION_NOTES_N2": return "Évaluation N+2";
      case "ACCORD_SALARIE": return "Visa / Accord Salarié";
      case "EN_ATTENTE_RH": return "En attente RH";
      case "ARBITRAGE":
      case "ARBITRAGE_RH": return "Arbitrage Requis";
      case "VALIDE": return "Validé & Clôturé";
      case "CLOTURE":
      case "CLOTUREE": return "✓ Dossier Clôturé";
      default: return statut;
    }
  };

  return (
    <AppShell role="RH" userName="Pôle Ressources Humaines" userEmail="drh@agilly.com" notifCount={arbitragesEnAttente.length}>
      <div className="flex flex-col gap-8 pb-10 max-w-[1400px] mx-auto font-sans">

        {/* Modals */}
        <ModalCreerCycle
          isOpen={isNewCycleOpen}
          onClose={() => setIsNewCycleOpen(false)}
          onSuccess={async () => {
            await loadData();
          }}
        />

        <FicheEvaluationModal 
          isOpen={selectedFicheModal !== null} 
          onClose={() => {
            setSelectedFicheModal(null);
            loadData();
          }} 
          role="RH"
          readOnly={false}
          evaluationId={selectedFicheModal?.id}
          dossier={selectedFicheModal ? {
            id: selectedFicheModal.id,
            ficheId: selectedFicheModal.id,
            salarieId: selectedFicheModal.salarie?.id,
            nom: selectedFicheModal.salarie?.nom || "",
            prenom: selectedFicheModal.salarie?.prenom || "",
            poste: selectedFicheModal.salarie?.poste || "",
            direction: (selectedFicheModal.salarie as any)?.departement || "Direction Technique",
            formations: selectedFicheModal.formations || [],
          } : null}
          objectifs={selectedFicheModal?.objectifs || []}
          onSaved={loadData}
        />

        {arbitrageModalItem && (
          <ModalArbitrageRH
            key={arbitrageModalItem.id}
            isOpen={true}
            onClose={() => setArbitrageModalItem(null)}
            dossier={{
              ...arbitrageModalItem,
              noteParcours: arbitrageModalItem.noteGlobale ?? null,
            }}
            onSuccess={handleArbitrageSuccess}
          />
        )}

        {/* Modal d'examen et validation des objectifs par la RH */}
        <ModalDefinirObjectifs
          isOpen={selectedCollabForObjectifs !== null}
          onClose={() => {
            setSelectedCollabForObjectifs(null);
            loadData();
          }}
          salariedName={selectedCollabForObjectifs?.nom || ""}
          salariedPoste={selectedCollabForObjectifs?.poste}
          salariedId={selectedCollabForObjectifs?.id}
          evaluationId={selectedCollabForObjectifs?.evaluationId}
          statut={selectedCollabForObjectifs?.statut}
          isN1Validated={true}
          objectifs={selectedCollabForObjectifs?.objectifs}
          readOnly={false}
          onSaved={() => {
            setSelectedCollabForObjectifs(null);
            loadData();
          }}
        />

        {/* ── HEADER HERO ── */}
        <div className="flex flex-wrap justify-between items-end gap-5">
          <div>
            <h1 className="text-2xl font-black text-slate-900 m-0 tracking-tight">
              Centre de Pilotage RH
            </h1>
            <p className="text-sm font-semibold text-slate-500 m-0 mt-1">
              {activeCycle ? activeCycle.libelle : "Campagne d'Évaluation de Performance AGILLY"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadData}
              title="Rafraîchir les données"
              className="px-3 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
            >
              <ArrowPathIcon size={14} />
              Actualiser
            </button>

            <button
              onClick={exporterPointCampagne}
              title="Exporter le point global complet de la campagne d'évaluation sous format Excel (.xlsx)"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <FileSpreadsheetIcon size={15} color="#FFFFFF" />
              <span>Exporter le Point RH (.xlsx)</span>
            </button>

            <button
              onClick={handleTriggerRelances}
              disabled={isTriggeringRelance}
              title="Déclencher une vague de relances pour les évaluations en attente depuis >= 5 jours"
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <ClockIcon size={15} color="#FFFFFF" />
              <span>{isTriggeringRelance ? "Envoi en cours..." : "Relancer les Retards"}</span>
            </button>

            {activeCycle && activeCycle.statut === "ACTIF" ? (
              <div className="flex items-center gap-4 bg-white border border-slate-200 px-5 py-2.5 shadow-sm">
                <div className="w-2.5 h-2.5 rounded-full bg-[#F0822A] animate-pulse" />
                <div>
                  <span className="text-[10px] font-black text-[#F0822A] uppercase tracking-wider block">
                    CYCLE {activeCycle.annee} EN COURS
                  </span>
                  <p className="text-xs font-bold text-slate-800 m-0 mt-0.5">
                    Du {formatDateFr(activeCycle.dateDebut || (activeCycle as any).dateOuverture)} au {formatDateFr(activeCycle.dateFin || (activeCycle as any).dateFermeture)}
                  </p>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsNewCycleOpen(true)}
                className="px-4 py-2.5 bg-[#F0822A] hover:bg-[#d97220] text-white text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <RocketIcon size={16} />
                Lancer une campagne d&apos;évaluation
              </button>
            )}
          </div>
        </div>

        {/* ── LAYOUT 2 PILIERS ── */}
        <div className="grid grid-cols-12 gap-6">

          {/* PILIER 1 (8 COLS) : RADAR DE COMPLÉTION DYNAMIQUE */}
          <div className="col-span-12 xl:col-span-8">
            <div className="bg-white border border-slate-200 p-6 h-full shadow-sm">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-lg font-black text-slate-900 m-0 tracking-tight">
                    Radar de Performance {activeCycle?.annee || new Date().getFullYear()}
                  </h3>
                </div>
                <span className="text-xs font-extrabold text-[#F0822A] bg-orange-50 px-3 py-1.5 border border-orange-200">
                  {fichesCompletes} / {dossiers.length} Fiches Clôturées
                </span>
              </div>

              {/* ANNEAU GRADUÉ */}
              <div className="flex items-center gap-8 mb-8 bg-slate-50 p-6 border border-slate-200">
                <div className="relative w-[120px] h-[120px] shrink-0">
                  <svg width="120" height="120" viewBox="0 0 120 120" className="-rotate-90">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke="#F0822A"
                      strokeWidth="12"
                      strokeDasharray="314"
                      strokeDashoffset={314 - (314 * tauxCompletion) / 100}
                      strokeLinecap="butt"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-black text-slate-900 leading-none">{tauxCompletion}%</span>
                    <span className="text-[9px] font-black text-[#F0822A] uppercase mt-1">GLOBAL</span>
                  </div>
                </div>

                <div className="flex-1">
                  <h4 className="text-sm font-bold text-slate-900 m-0 mb-1">
                    Progression globale de la période d'évaluation
                  </h4>
                  <p className="text-sm text-slate-600 m-0 mb-4 font-medium">
                    {dossiers.length > 0 
                      ? `${tauxCompletion}% des fiches d'évaluation de performance sont entièrement validées.`
                      : "Aucune fiche d'évaluation en cours dans le cycle actuel."}
                  </p>
                  <div className="flex flex-wrap gap-4 text-xs font-bold">
                    <span className="text-[#F0822A] flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-[#F0822A] rounded-full inline-block" /> {fichesN1Done} Évaluations Managers
                    </span>
                    <span className="text-blue-600 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-blue-600 rounded-full inline-block" /> {fichesN2Done} Évaluations N+2
                    </span>
                    <span className="text-red-600 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-red-600 rounded-full inline-block" /> {arbitragesEnAttente.length} Arbitrage(s)
                    </span>
                  </div>
                </div>
              </div>

              {/* Taux par étape */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "1. Évaluation Manager", count: `${fichesN1Done} / ${dossiers.length}`, color: "text-[#F0822A]" },
                  { label: "2. Évaluation N+2", count: `${fichesN2Done} / ${dossiers.length}`, color: "text-blue-600" },
                  { label: "3. Arbitrage RH", count: `${arbitragesEnAttente.length} Litige(s)`, color: "text-red-600" },
                  { label: "4. Clôture", count: `${fichesCompletes} / ${dossiers.length}`, color: "text-emerald-600" },
                ].map((st, i) => (
                  <div key={i} className="bg-white p-4 border border-slate-200">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{st.label}</span>
                    <p className="text-xl font-black text-slate-900 m-0 mt-1 mb-1">{st.count}</p>
                    <span className={`text-xs font-extrabold ${st.color}`}>En temps réel</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* PILIER 2 (4 COLS) : STATION D'ARBITRAGE */}
          <div className="col-span-12 xl:col-span-4">
            <div className="bg-slate-900 text-white p-6 border border-slate-800 shadow-sm flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="text-[10px] font-black text-[#F0822A] uppercase tracking-widest">
                    ARBITRAGE RH
                  </span>
                  <span className={`text-[10px] font-extrabold px-2.5 py-1 border ${arbitragesEnAttente.length > 0 ? "text-red-400 bg-red-950/60 border-red-800" : "text-emerald-400 bg-emerald-950/60 border-emerald-800"}`}>
                    {arbitragesEnAttente.length} ALERTE(S)
                  </span>
                </div>

                <h3 className="text-lg font-black text-white m-0 mb-4 tracking-tight">
                  Priorités d'Arbitrage
                </h3>

                {arbitragesEnAttente.length > 0 ? (
                  <div className="bg-slate-800/80 border border-slate-700 p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangleIcon size={16} color="#ef4444" />
                      <span className="text-sm font-bold text-white">
                        Fiche {arbitragesEnAttente[0].salarie?.prenom} {arbitragesEnAttente[0].salarie?.nom}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 m-0 leading-relaxed font-medium">
                      Écart de notation constaté entre l'évaluation du manager et la direction.
                    </p>
                    <div className="mt-4">
                      <button
                        onClick={() => setArbitrageModalItem({
                          id: arbitragesEnAttente[0].id,
                          nom: arbitragesEnAttente[0].salarie?.nom,
                          prenom: arbitragesEnAttente[0].salarie?.prenom,
                          poste: arbitragesEnAttente[0].salarie?.poste,
                          direction: (arbitragesEnAttente[0].salarie as any)?.departement || "Direction",
                          noteN1: (arbitragesEnAttente[0] as any).evaluationN1?.moyenneNotes ?? 0,
                          noteN2: (arbitragesEnAttente[0] as any).evaluationN2?.moyenneNotes ?? 0,
                          noteParcours: arbitragesEnAttente[0].noteGlobale ?? null,
                        })}
                        className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white text-xs font-black transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ScaleIcon size={14} color="#FFFFFF" />
                        Ouvrir la Séance d'Arbitrage
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-800/40 border border-slate-800 p-5 text-center my-6 flex flex-col items-center justify-center">
                    <CheckCircleIcon size={32} color="#10B981" className="mx-auto" />
                    <p className="text-xs text-slate-300 font-bold mt-2 mb-0">Aucun litige ou désaccord en attente.</p>
                    <p className="text-[11px] text-slate-500 mt-1 mb-0">Tous les dossiers sont alignés.</p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-800">
                <button
                  onClick={exporterPointCampagne}
                  className="w-full py-2.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  title="Télécharger le rapport de point global complet de la campagne pour la DRH"
                >
                  <FileSpreadsheetIcon size={14} color="#10B981" /> Exporter le Point de Campagne RH (.xlsx)
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* ── DOSSIERS D'ÉVALUATIONS SALARIÉS ── */}
        <div className="mt-4">
          {/* Barre d'Action & Filtres */}
          <div className="flex justify-between items-end mb-6 flex-wrap gap-4">
            <div>
              <h2 className="text-xl font-black text-slate-900 m-0 tracking-tight">
                Dossiers d'Évaluations Salariés
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1 mb-0">
                {dossiers.length} fiche(s) chargée(s) depuis la base de données
              </p>
            </div>

            <div className="flex gap-3 flex-wrap items-center">
              {/* Recherche */}
              <input
                type="text"
                placeholder="Rechercher un salarié..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white w-64 outline-none focus:border-[#F0822A]"
              />

              <button
                onClick={exporterPointCampagne}
                className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Exporter l'état d'avancement et les notes sous forme de point Excel"
              >
                <FileSpreadsheetIcon size={14} color="#059669" />
                <span>Point Global (.xlsx)</span>
              </button>

              {/* Filtres par Statut */}
              <div className="flex bg-white border border-slate-200">
                {[
                  { id: "TOUT", label: `Toutes (${dossiers.length})` },
                  { id: "EN_ATTENTE", label: "En cours" },
                  { id: "OBJECTIFS_RH", label: `🎯 Objectifs à valider (${objectifsAValider.length})` },
                  { id: "ARBITRAGE", label: `Arbitrages (${arbitragesEnAttente.length})` },
                  { id: "VALIDE", label: `Validées (${fichesCompletes})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterStatut(f.id)}
                    className={`
                      px-4 py-2 text-xs font-bold transition-colors
                      ${filterStatut === f.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-50 border-r border-slate-200 last:border-0'
                      }
                    `}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grille des Cartes */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white border border-slate-200 p-6 animate-pulse">
                  <div className="w-12 h-12 bg-slate-200 mb-4" />
                  <div className="h-5 bg-slate-200 w-3/4 mb-2" />
                  <div className="h-4 bg-slate-200 w-1/2 mb-4" />
                  <div className="h-20 bg-slate-100 mb-4" />
                  <div className="h-10 bg-slate-200" />
                </div>
              ))}
            </div>
          ) : filteredDossiers.length === 0 ? (
            <div className="bg-white border border-slate-200 p-12 text-center flex flex-col items-center justify-center">
              <CheckCircleIcon size={40} color="#94A3B8" className="mx-auto" />
              <h4 className="text-base font-black text-slate-900 mt-4 mb-1">
                Aucun dossier d'évaluation
              </h4>
              <p className="text-xs text-slate-500 font-semibold m-0">
                {searchQuery ? "Aucune fiche ne correspond à votre recherche." : "Aucune évaluation n'a été créée pour ce cycle."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredDossiers.map((item) => {
                const isArbitrage = ["ARBITRAGE", "ARBITRAGE_RH"].includes(item.statut);
                const isValide = ["VALIDE", "CLOTURE", "CLOTUREE"].includes(item.statut);
                const borderColorClass = isArbitrage ? "border-l-red-600" : isValide ? "border-l-emerald-600" : "border-l-[#F0822A]";
                const noteAffichee = item.noteGlobale != null ? `${Number(item.noteGlobale).toFixed(1)} / 20` : "En attente";

                return (
                  <div
                    key={item.id}
                    className={`bg-white border border-slate-200 border-l-4 ${borderColorClass} p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition-all`}
                  >
                    <div>
                      {/* Header Profil */}
                      <div 
                        onClick={() => setSelectedFicheModal(item)}
                        className="flex items-center gap-4 mb-4 cursor-pointer group"
                        title="Cliquer pour voir la Fiche Officielle du Salarié"
                      >
                        <div className="w-12 h-12 bg-[#FFF7ED] text-[#F0822A] font-black text-lg flex items-center justify-center border border-[#FFEDD5] group-hover:bg-[#F0822A] group-hover:text-white transition-all">
                          {(item.salarie?.prenom || item.salarie?.nom || "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-base font-black text-slate-900 m-0 group-hover:text-[#F0822A] transition-colors">
                            {item.salarie?.prenom} {item.salarie?.nom}
                          </h4>
                          <p className="text-xs text-slate-500 font-semibold m-0 mt-0.5">
                            {item.salarie?.poste || "Collaborateur"} · {(item.salarie as any)?.departement || "Agilly"}
                          </p>
                        </div>
                      </div>

                      {/* Bloc comparatif / Statut notation */}
                      <div className="bg-slate-50 p-4 border border-slate-200 mb-4 flex flex-col gap-2.5">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-slate-500">Note Finale :</span>
                          <span className="text-sm font-black text-[#F0822A]">{noteAffichee}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-slate-500">Objectifs fixés :</span>
                          <span className="text-xs font-bold text-slate-800">{item.objectifs?.length || 0} objectif(s)</span>
                        </div>
                      </div>

                      {/* Statut pastille */}
                      <div className="mb-5">
                        {isValide ? (
                          <div className="bg-emerald-50 border border-emerald-300 px-3 py-2 flex items-center justify-center gap-2 text-emerald-800 shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block animate-pulse" />
                            <span className="text-[11px] font-black uppercase tracking-wider">
                              ✓ Dossier Clôturé
                            </span>
                          </div>
                        ) : (
                          <span className={`
                            text-[10px] font-black px-3 py-1.5 border uppercase tracking-wider block text-center
                            ${isArbitrage ? "bg-red-50 text-red-600 border-red-200" : "bg-amber-50 text-amber-700 border-amber-200"}
                          `}>
                            {getStatutLabel(item.statut)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* ACTIONS */}
                    {item.statut === "VALIDATION_OBJECTIFS_RH" && (
                      <button
                        onClick={() => setSelectedCollabForObjectifs({
                          id: (item as any).salarieId || item.salarie?.id || item.id,
                          nom: `${item.salarie?.prenom || ""} ${item.salarie?.nom || ""}`.trim(),
                          poste: item.salarie?.poste || "Collaborateur",
                          evaluationId: item.id,
                          statut: item.statut,
                          objectifs: item.objectifs,
                        })}
                        className="w-full mb-2.5 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                      >
                        <CheckCircleIcon size={14} color="#FFFFFF" />
                        Examiner & Valider les Objectifs (RH)
                      </button>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedFicheModal(item)}
                        className="flex-1 py-2.5 px-3 bg-white border border-slate-300 text-slate-900 hover:bg-slate-100 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Voir le dossier complet, les objectifs et les signatures"
                      >
                        <EyeIcon size={14} /> Fiche Détaillée
                      </button>

                      {(item.statut === "VALIDE" || item.statut === "CLOTURE" || item.statut === "CLOTUREE") && (
                        <button
                          onClick={() => exporterFicheExcel(item.id).then(() => toast.succes("La fiche a été téléchargée (fichier Excel).")).catch((e) => toast.depuisErreur(e, "La fiche n'a pas pu être exportée."))}
                          className="py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          title="Exporter au format Excel officiel Agilly"
                        >
                          <FileSpreadsheetIcon size={14} color="#059669" /> Excel
                        </button>
                      )}

                      {isArbitrage && (
                        <button
                          onClick={() => setArbitrageModalItem({
                            id: item.id,
                            nom: item.salarie?.nom,
                            prenom: item.salarie?.prenom,
                            poste: item.salarie?.poste,
                            direction: (item.salarie as any)?.departement || "Direction",
                          })}
                          className="py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ScaleIcon size={14} /> Arbitrer
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>

      </div>
    </AppShell>
  );
}
