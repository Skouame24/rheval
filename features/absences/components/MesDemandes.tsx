// ============================================================
// Mes demandes (congés, permissions, missions & interventions)
//  - Vue « actives » : ce qui est en cours, à corriger ou approuvé à venir
//  - Vue « historique » : demandes terminées, refusées ou annulées
//  - Mes demandes d'abord ; l'équipe (pour un responsable) dans un onglet séparé
// ============================================================

"use client";

import { toast } from "@/lib/ui/toast";
import { PiecesJointesListe } from "@/features/absences/components/PiecesJointesListe";
import { DocumentMission, estDocumentMission, STYLE_IMPRESSION } from "./DocumentMission";
import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAbsences } from "@/features/absences/context/AbsencesContext";
import { DemandeRHItem, StatutDemandeRH } from "@/types/absences.types";
import { DemandeWorkflowStepper } from "@/features/absences/components/DemandeWorkflowStepper";
import { isMissionDemande } from "@/features/absences/utils/demandes";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase()
    .trim();
}

const EN_VALIDATION: StatutDemandeRH[] = ["SOUMISE", "EN_VALIDATION_N1", "EN_VALIDATION_DRH", "EN_VALIDATION_DG"];
const APPROUVEES: StatutDemandeRH[] = ["APPROUVEE", "PERMISSION_EDITEE", "ARCHIVEE"];
const A_COMPLETER: StatutDemandeRH[] = ["RETOURNEE_EMPLOYE", "BROUILLON"];
const PAR_PAGE = 20;

type Onglet = "toutes" | "corriger" | "validation" | "approuvees";
type Ton = "action" | "attente" | "ok" | "neutre";

const jourIso = (iso?: string) => (iso || "").slice(0, 10);

/** Une demande est close quand elle ne demande plus rien à personne. */
function estClose(d: DemandeRHItem, aujourdhui: string) {
  if (d.statut === "REFUSEE_DEFINITIVEMENT" || d.statut === "ANNULEE" || d.statut === "EXPIREE") return true;
  return APPROUVEES.includes(d.statut) && jourIso(d.dateFin) < aujourdhui;
}

function dateFr(iso?: string) {
  if (!iso) return "—";
  const [a, m, j] = iso.slice(0, 10).split("-");
  return `${j}/${m}/${a}`;
}

function dateCourte(iso?: string) {
  if (!iso) return "—";
  return new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** Objet lisible : le motif sans les détails techniques entre crochets. */
function objetDe(d: DemandeRHItem) {
  if (d.typeDemande === "INTERVENTION_TERRAIN" && d.intituleIntervention) return d.intituleIntervention;
  const base = (d.motif || "").split(" [")[0].replace(/^\[[^\]]*\]\s*/, "").trim();
  return base || d.libelleType;
}

/** Où en est la demande, en une phrase, et ce que la personne doit faire. */
function situation(d: DemandeRHItem, aujourdhui: string): { texte: string; ton: Ton; etape: number } {
  const mission = isMissionDemande(d);
  switch (d.statut) {
    case "BROUILLON":
      return { texte: "Brouillon, pas encore envoyée", ton: "action", etape: 0 };
    case "RETOURNEE_EMPLOYE":
      return { texte: "Renvoyée pour correction", ton: "action", etape: 1 };
    case "SOUMISE":
    case "EN_VALIDATION_N1":
      return { texte: "Chez votre supérieur hiérarchique", ton: "attente", etape: 1 };
    case "EN_VALIDATION_DRH":
      return { texte: "Contrôle par la DRH", ton: "attente", etape: 2 };
    case "EN_VALIDATION_DG":
      return { texte: mission ? "Signature de la Direction générale" : "Accord de la Direction générale", ton: "attente", etape: 3 };
    case "APPROUVEE":
    case "PERMISSION_EDITEE":
    case "ARCHIVEE": {
      if (jourIso(d.dateDebut) > aujourdhui)
        return { texte: `Approuvée, ${mission ? "départ" : "début"} le ${dateCourte(d.dateDebut)}`, ton: "ok", etape: 4 };
      if (jourIso(d.dateFin) >= aujourdhui) return { texte: "Approuvée, en cours", ton: "ok", etape: 4 };
      return { texte: "Terminée", ton: "neutre", etape: 4 };
    }
    case "REFUSEE_DEFINITIVEMENT":
      return { texte: "Refusée", ton: "neutre", etape: 0 };
    case "ANNULEE":
      return { texte: "Annulée", ton: "neutre", etape: 0 };
    default:
      return { texte: "Expirée", ton: "neutre", etape: 0 };
  }
}

const TONS: Record<Ton, string> = {
  action: "text-red-800 bg-red-50 border-red-200",
  attente: "text-amber-900 bg-amber-50 border-amber-200",
  ok: "text-emerald-900 bg-emerald-50 border-emerald-200",
  neutre: "text-slate-700 bg-slate-100 border-slate-200",
};

function Progression({ etape, ton }: { etape: number; ton: Ton }) {
  const couleur = ton === "ok" ? "bg-emerald-600" : ton === "action" ? "bg-red-500" : "bg-[#F0822A]";
  return (
    <div className="flex gap-0.5" aria-hidden>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`h-1 w-6 ${i <= etape ? couleur : "bg-slate-200"}`} />
      ))}
    </div>
  );
}

export function MesDemandesContent({ vue = "actives" }: { vue?: "actives" | "historique" }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentPersona, demandes, annulerDemande, isLoading } = useAbsences();
  const univers =
    pathname.startsWith("/absences/missions") || searchParams.get("univers") === "MISSIONS"
      ? "MISSIONS"
      : "CONGES";
  const base = univers === "MISSIONS" ? "/absences/missions" : "/absences";
  const historique = vue === "historique";
  const [aujourdhui] = useState(() => new Date().toISOString().slice(0, 10));

  const estAMoi = (d: DemandeRHItem) =>
    d.demandeur.id === currentPersona.id ||
    (Boolean(d.demandeur.email) && d.demandeur.email.toLocaleLowerCase() === currentPersona.email.toLocaleLowerCase()) ||
    (Boolean(d.ordreDonneAId) && d.ordreDonneAId === currentPersona.id);

  // Demandes de cet univers (congés ou missions), actives ou closes selon la vue
  const duUnivers = useMemo(
    () =>
      demandes.filter((d) => (univers === "MISSIONS" ? isMissionDemande(d) : !isMissionDemande(d))),
    [demandes, univers],
  );
  const dansLaVue = useMemo(
    () => duUnivers.filter((d) => estClose(d, aujourdhui) === historique),
    [duUnivers, aujourdhui, historique],
  );

  // Portée : mes demandes / mon équipe (onglet visible seulement s'il y a des demandes d'autres personnes)
  const [portee, setPortee] = useState<"moi" | "equipe">(searchParams.get("portee") === "equipe" ? "equipe" : "moi");
  const miennes = useMemo(() => dansLaVue.filter(estAMoi), [dansLaVue, currentPersona]); // eslint-disable-line react-hooks/exhaustive-deps
  const equipe = useMemo(() => dansLaVue.filter((d) => !estAMoi(d)), [dansLaVue, currentPersona]); // eslint-disable-line react-hooks/exhaustive-deps
  const source = portee === "equipe" ? equipe : miennes;

  // Filtres (conservés dans l'URL pour le bouton retour)
  const statutInitial = searchParams.get("statut");
  const ongletInitial: Onglet =
    statutInitial === "RETOUR" ? "corriger" : statutInitial === "EN_COURS" ? "validation" : statutInitial === "APPROUVEE" ? "approuvees" : ((searchParams.get("etat") as Onglet) || "toutes");
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [filtreType, setFiltreType] = useState(searchParams.get("type") || "TOUS");
  const [recherche, setRecherche] = useState(searchParams.get("q") || "");
  const [annee, setAnnee] = useState(searchParams.get("annee") || "TOUTES");
  const [issue, setIssue] = useState(searchParams.get("issue") || "TOUTES");
  const [limite, setLimite] = useState(PAR_PAGE);

  useEffect(() => {
    const p = new URLSearchParams();
    if (univers === "MISSIONS" && !pathname.startsWith("/absences/missions")) p.set("univers", "MISSIONS");
    if (portee !== "moi") p.set("portee", portee);
    if (!historique && onglet !== "toutes") p.set("etat", onglet);
    if (filtreType !== "TOUS") p.set("type", filtreType);
    if (recherche.trim()) p.set("q", recherche.trim());
    if (historique && annee !== "TOUTES") p.set("annee", annee);
    if (historique && issue !== "TOUTES") p.set("issue", issue);
    const qs = p.toString();
    const t = setTimeout(() => router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false }), 300);
    return () => clearTimeout(t);
  }, [portee, onglet, filtreType, recherche, annee, issue, historique, pathname, router, univers]);

  const compte = useMemo(
    () => ({
      toutes: source.length,
      corriger: source.filter((d) => A_COMPLETER.includes(d.statut)).length,
      validation: source.filter((d) => EN_VALIDATION.includes(d.statut)).length,
      approuvees: source.filter((d) => APPROUVEES.includes(d.statut)).length,
    }),
    [source],
  );

  const typesDisponibles = useMemo(() => {
    const m = new Map<string, string>();
    duUnivers.forEach((d) => m.set(d.typeDemande, d.libelleType));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  }, [duUnivers]);

  const annees = useMemo(
    () => [...new Set(dansLaVue.map((d) => jourIso(d.dateDebut).slice(0, 4)).filter(Boolean))].sort().reverse(),
    [dansLaVue],
  );

  const filtrees = useMemo(() => {
    const q = normalizeSearch(recherche);
    const priorite = (d: DemandeRHItem) =>
      A_COMPLETER.includes(d.statut) ? 0 : EN_VALIDATION.includes(d.statut) ? 1 : 2;
    return source
      .filter((d) => {
        if (!historique) {
          if (onglet === "corriger" && !A_COMPLETER.includes(d.statut)) return false;
          if (onglet === "validation" && !EN_VALIDATION.includes(d.statut)) return false;
          if (onglet === "approuvees" && !APPROUVEES.includes(d.statut)) return false;
        } else {
          if (annee !== "TOUTES" && !jourIso(d.dateDebut).startsWith(annee)) return false;
          if (issue === "TERMINEE" && !APPROUVEES.includes(d.statut)) return false;
          if (issue === "REFUSEE" && d.statut !== "REFUSEE_DEFINITIVEMENT") return false;
          if (issue === "ANNULEE" && !["ANNULEE", "EXPIREE"].includes(d.statut)) return false;
        }
        if (filtreType !== "TOUS" && d.typeDemande !== filtreType) return false;
        if (q) {
          const champs = [
            d.demandeur.prenom, d.demandeur.nom, d.codeReference, d.numeroOrdreMission, d.numeroTitre,
            d.libelleType, d.motif, d.destination, d.clientProjet, d.intituleIntervention,
          ];
          if (!champs.some((v) => normalizeSearch(v || "").includes(q))) return false;
        }
        return true;
      })
      .sort((a, b) =>
        historique
          ? jourIso(b.dateDebut).localeCompare(jourIso(a.dateDebut))
          : priorite(a) - priorite(b) || jourIso(a.dateDebut).localeCompare(jourIso(b.dateDebut)),
      );
  }, [source, onglet, filtreType, recherche, annee, issue, historique]);

  const visibles = filtrees.slice(0, limite);
  const filtresActifs = filtreType !== "TOUS" || recherche.trim() !== "" || annee !== "TOUTES" || issue !== "TOUTES";
  const reinitialiser = () => {
    setFiltreType("TOUS");
    setRecherche("");
    setAnnee("TOUTES");
    setIssue("TOUTES");
    setLimite(PAR_PAGE);
  };

  // Regroupement par mois pour l'historique
  const groupes = useMemo(() => {
    if (!historique) return [{ cle: "", libelle: "", items: visibles }];
    const m = new Map<string, DemandeRHItem[]>();
    visibles.forEach((d) => {
      const cle = jourIso(d.dateDebut).slice(0, 7);
      m.set(cle, [...(m.get(cle) || []), d]);
    });
    return [...m.entries()].map(([cle, items]) => ({
      cle,
      libelle: new Date(`${cle}-15T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
      items,
    }));
  }, [visibles, historique]);

  const [selectedDemande, setSelectedDemande] = useState<DemandeRHItem | null>(null);
  const [demandeToCancel, setDemandeToCancel] = useState<DemandeRHItem | null>(null);
  const [documentOuvert, setDocumentOuvert] = useState<DemandeRHItem | null>(null);
  const formatDateFr = dateFr;

  const libelleMes = univers === "MISSIONS" ? "Mes missions" : "Mes congés & permissions";
  const lienNouvelle =
    univers === "MISSIONS"
      ? "/absences/missions/nouvelle?type=MISSION_DEPLACEMENT&univers=MISSIONS"
      : "/absences/nouvelle?type=CONGES_ANNUELS&univers=CONGES";
  const lienCorriger = (d: DemandeRHItem) =>
    univers === "MISSIONS"
      ? `/absences/missions/nouvelle?edit=${d.id}&univers=MISSIONS`
      : `/absences/nouvelle?edit=${d.id}&univers=CONGES`;

  const ONGLETS: Array<{ id: Onglet; libelle: string }> = [
    { id: "toutes", libelle: "Toutes" },
    { id: "corriger", libelle: "À corriger" },
    { id: "validation", libelle: "En validation" },
    { id: "approuvees", libelle: univers === "MISSIONS" ? "Approuvées, à venir" : "Approuvées" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* ── En-tête ── */}
      <div className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            {historique ? `Historique — ${libelleMes.toLowerCase()}` : libelleMes}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {historique
              ? "Demandes terminées, refusées ou annulées."
              : "Où en sont vos demandes, et ce qu'il vous reste à faire."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={historique ? `${base}/demandes` : `${base}/historique`}
            className="text-xs font-bold text-slate-700 hover:text-[#C25E00] border border-slate-300 hover:border-[#F0822A] px-3.5 py-2 bg-white"
          >
            {historique ? "Demandes en cours" : "Voir l'historique"}
          </Link>
          <Link href={lienNouvelle} className="bg-[#F0822A] hover:bg-[#D96F1D] text-white font-black text-xs py-2 px-4">
            {univers === "MISSIONS" ? "+ Nouvel ordre de mission" : "+ Nouvelle demande"}
          </Link>
        </div>
      </div>

      {/* ── Mes demandes / Mon équipe ── */}
      {(equipe.length > 0 || portee === "equipe") && (
        <div className="inline-flex self-start border border-slate-300 bg-white text-xs font-bold" role="tablist">
          {([
            ["moi", "Mes demandes", miennes.length],
            ["equipe", "Mon équipe", equipe.length],
          ] as const).map(([id, libelle, n]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={portee === id}
              onClick={() => { setPortee(id); setLimite(PAR_PAGE); }}
              className={`px-4 py-2 ${portee === id ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-50"}`}
            >
              {libelle} <span className="ml-1 font-mono opacity-70">{n}</span>
            </button>
          ))}
        </div>
      )}

      {/* ── Rappel d'action : demandes à corriger ── */}
      {!historique && portee === "moi" && compte.corriger > 0 && onglet !== "corriger" && (
        <button
          type="button"
          onClick={() => setOnglet("corriger")}
          className="flex items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-3 text-left text-xs"
        >
          <span className="text-red-900">
            <strong>{compte.corriger} demande{compte.corriger > 1 ? "s" : ""}</strong>{" "}
            {compte.corriger > 1 ? "attendent" : "attend"} une correction de votre part.
          </span>
          <span className="font-bold text-red-800 whitespace-nowrap">Les voir</span>
        </button>
      )}

      <div className="bg-white border border-slate-200">
        {/* ── Onglets d'état (vue active) ── */}
        {!historique && (
          <div className="flex overflow-x-auto overflow-y-hidden [scrollbar-width:none] shadow-[inset_0_-1px_0_#e2e8f0]">
            {ONGLETS.map((o) => {
              const actif = onglet === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => { setOnglet(o.id); setLimite(PAR_PAGE); }}
                  className={`shrink-0 px-4 py-3 text-xs font-bold ${actif ? "text-slate-900 shadow-[inset_0_-2px_0_#F0822A]" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {o.libelle}
                  <span className={`ml-1.5 px-1.5 py-0.5 font-mono text-[10px] ${o.id === "corriger" && compte[o.id] > 0 ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    {compte[o.id]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ── Barre de filtres ── */}
        <div className="p-3 flex flex-wrap items-center gap-2 text-xs border-b border-slate-100">
          <input
            type="search"
            value={recherche}
            onChange={(e) => { setRecherche(e.target.value); setLimite(PAR_PAGE); }}
            aria-label="Rechercher"
            placeholder={univers === "MISSIONS" ? "Rechercher : destination, objet, référence…" : "Rechercher : motif, référence…"}
            className="h-9 min-w-[220px] flex-1 max-w-sm px-3 bg-slate-50 border border-slate-300 text-slate-900 focus:border-[#F0822A] focus:outline-none"
          />
          {typesDisponibles.length > 1 && (
            <select
              value={filtreType}
              onChange={(e) => { setFiltreType(e.target.value); setLimite(PAR_PAGE); }}
              aria-label="Type de demande"
              className="h-9 px-2 bg-white border border-slate-300 font-semibold text-slate-800"
            >
              <option value="TOUS">Tous les types</option>
              {typesDisponibles.map(([code, libelle]) => (
                <option key={code} value={code}>{libelle}</option>
              ))}
            </select>
          )}
          {historique && (
            <>
              <select value={issue} onChange={(e) => setIssue(e.target.value)} aria-label="Issue" className="h-9 px-2 bg-white border border-slate-300 font-semibold text-slate-800">
                <option value="TOUTES">Toutes les issues</option>
                <option value="TERMINEE">Terminées</option>
                <option value="REFUSEE">Refusées</option>
                <option value="ANNULEE">Annulées</option>
              </select>
              {annees.length > 1 && (
                <select value={annee} onChange={(e) => setAnnee(e.target.value)} aria-label="Année" className="h-9 px-2 bg-white border border-slate-300 font-semibold text-slate-800">
                  <option value="TOUTES">Toutes les années</option>
                  {annees.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              )}
            </>
          )}
          {filtresActifs && (
            <button type="button" onClick={reinitialiser} className="font-bold text-[#C25E00] hover:underline">
              Effacer les filtres
            </button>
          )}
          <span className="ml-auto text-slate-500">
            {filtrees.length} demande{filtrees.length > 1 ? "s" : ""}
          </span>
        </div>

        {/* ── Liste ── */}
        {isLoading ? (
          <div className="divide-y divide-slate-100" aria-busy>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-4 flex items-center gap-4 animate-pulse">
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-64 bg-slate-200" />
                  <div className="h-3 w-40 bg-slate-100" />
                </div>
                <div className="h-6 w-36 bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filtrees.length === 0 ? (
          <div className="p-12 text-center text-xs">
            <p className="font-bold text-slate-800 text-sm">
              {filtresActifs || onglet !== "toutes"
                ? "Aucune demande ne correspond."
                : historique
                  ? "Aucune demande terminée pour le moment."
                  : portee === "equipe"
                    ? "Aucune demande en cours dans votre équipe."
                    : "Vous n'avez aucune demande en cours."}
            </p>
            <div className="mt-3 flex justify-center gap-3">
              {(filtresActifs || onglet !== "toutes") ? (
                <button type="button" onClick={() => { reinitialiser(); setOnglet("toutes"); }} className="font-bold text-[#C25E00] hover:underline">
                  Afficher toutes les demandes
                </button>
              ) : !historique && portee === "moi" ? (
                <Link href={lienNouvelle} className="font-bold text-[#C25E00] hover:underline">
                  {univers === "MISSIONS" ? "Créer un ordre de mission" : "Faire une demande"}
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <div>
            {groupes.map((g) => (
              <div key={g.cle || "liste"}>
                {g.libelle && (
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-600 first-letter:uppercase">
                    {g.libelle}
                  </div>
                )}
                <ul className="divide-y divide-slate-100">
                  {g.items.map((d) => {
                    const s = situation(d, aujourdhui);
                    const aMoi = estAMoi(d);
                    const motifRetour = d.historique.find((h) => h.decision === "REFUSE_RETOUR")?.motif;
                    const approuvee = APPROUVEES.includes(d.statut);
                    return (
                      <li key={d.id} className="px-4 py-3.5 flex flex-col md:flex-row md:items-center gap-3 hover:bg-slate-50/70">
                        <button type="button" onClick={() => setSelectedDemande(d)} className="min-w-0 flex-1 text-left">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="truncate text-[13px] font-bold text-slate-900">
                              {univers === "MISSIONS" && d.destination ? `${d.destination} — ` : ""}
                              {objetDe(d)}
                            </span>
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">{d.libelleType}</span>
                            <span>
                              {jourIso(d.dateDebut) === jourIso(d.dateFin)
                                ? dateFr(d.dateDebut)
                                : `${dateFr(d.dateDebut)} → ${dateFr(d.dateFin)}`}
                              {d.nombreJoursOuvres ? ` (${d.nombreJoursOuvres} j)` : ""}
                            </span>
                            {portee === "equipe" && (
                              <span className="text-slate-700">{d.ordreDonneANom || `${d.demandeur.prenom} ${d.demandeur.nom}`}</span>
                            )}
                            <span className="font-mono">{d.numeroTitre || d.numeroOrdreMission || d.codeReference}</span>
                          </span>
                          {d.statut === "RETOURNEE_EMPLOYE" && motifRetour && (
                            <span className="mt-1.5 block text-[11px] text-red-800">
                              Motif du retour : « {motifRetour} »
                            </span>
                          )}
                        </button>

                        <div className="flex items-center gap-3 md:w-[250px] md:justify-end">
                          <div className="flex flex-col items-start md:items-end gap-1">
                            <span className={`px-2 py-0.5 border text-[11px] font-semibold whitespace-nowrap ${TONS[s.ton]}`}>{s.texte}</span>
                            {EN_VALIDATION.includes(d.statut) && <Progression etape={s.etape} ton={s.ton} />}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 md:w-[210px] md:justify-end">
                          {aMoi && d.statut === "RETOURNEE_EMPLOYE" && (
                            <Link href={lienCorriger(d)} className="px-3 py-1.5 text-[11px] font-bold text-white bg-red-600 hover:bg-red-700">
                              Corriger
                            </Link>
                          )}
                          {approuvee && estDocumentMission(d) && (
                            <button
                              type="button"
                              onClick={() => setDocumentOuvert(d)}
                              className="px-3 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300"
                            >
                              {d.typeDemande === "INTERVENTION_TERRAIN" ? "Commande" : "Ordre de mission"}
                            </button>
                          )}
                          {aMoi && approuvee && !estDocumentMission(d) && (
                            <Link
                              href={univers === "MISSIONS" ? "/absences/missions/registre" : "/absences/registre?univers=CONGES"}
                              className="px-3 py-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300"
                            >
                              Document
                            </Link>
                          )}
                          {aMoi && ["EN_VALIDATION_N1", "EN_VALIDATION_DRH"].includes(d.statut) && (
                            <button
                              type="button"
                              onClick={() => setDemandeToCancel(d)}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200"
                            >
                              Annuler
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedDemande(d)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300"
                          >
                            Détail
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {filtrees.length > visibles.length && (
              <div className="p-3 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => setLimite((l) => l + PAR_PAGE)}
                  className="px-4 py-2 text-xs font-bold text-slate-800 border border-slate-300 hover:bg-slate-50"
                >
                  Afficher plus ({filtrees.length - visibles.length} restantes)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MODAL D'ANNULATION EXPLICITE (EF-05) ── */}
      {demandeToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 shadow-2xl max-w-sm w-full p-5 text-xs flex flex-col gap-3">
            <h3 className="text-sm font-bold text-slate-900">Confirmer l&apos;annulation</h3>
            <p className="text-slate-600">
              Êtes-vous sûr de vouloir annuler la demande <strong>{demandeToCancel.codeReference}</strong> ({demandeToCancel.libelleType}) ? Cette action interrompra définitivement son circuit d&apos;instruction.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDemandeToCancel(null)}
                className="px-3 py-1.5 border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Garder la demande
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await annulerDemande(demandeToCancel.id);
                    setDemandeToCancel(null);
                  } catch (err) {
                    toast.depuisErreur(err, "L'annulation n'a pas pu être enregistrée.");
                  }
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 font-bold text-white cursor-pointer"
              >
                Confirmer l&apos;annulation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TIROIR D'INSPECTION AVEC LE STEPPER COMPLET ── */}
      {documentOuvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-slate-50 border border-slate-300 shadow-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-4">
            <style>{STYLE_IMPRESSION}</style>
            <div className="sans-impression flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {documentOuvert.typeDemande === "INTERVENTION_TERRAIN" ? "Commande d'intervention" : "Ordre de mission"}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-300"
                >
                  Imprimer / Exporter PDF
                </button>
                <button
                  type="button"
                  onClick={() => setDocumentOuvert(null)}
                  className="text-slate-400 hover:text-slate-800 text-base font-bold"
                  aria-label="Fermer"
                >
                  &times;
                </button>
              </div>
            </div>
            <DocumentMission demande={documentOuvert} />
          </div>
        </div>
      )}

      {selectedDemande && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedDemande(null)}
          />
          <div className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col z-10 text-xs">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <span className="font-mono font-bold text-sm text-slate-900 block">
                  {selectedDemande.numeroOrdreMission || selectedDemande.codeReference}
                </span>
                <span className="text-slate-600 text-[11px]">
                  {selectedDemande.libelleType} • Déposée le {formatDateFr(selectedDemande.dateCreation)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDemande(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 text-lg font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto flex flex-col gap-4">
              {/* Stepper graphique */}
              <DemandeWorkflowStepper demande={selectedDemande} />

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Motif officiel consigné
                </span>
                <p className="p-3 bg-slate-50 border border-slate-200 italic text-slate-800 text-xs">
                  &ldquo;{selectedDemande.motif}&rdquo;
                </p>
              </div>

              <PiecesJointesListe demande={selectedDemande} />

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Adresse & Contact pendant l&apos;absence
                </span>
                <p className="p-2.5 bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-800">
                  {selectedDemande.adresseContactPendantAbsence || "Non spécifié"}
                </p>
              </div>

              {/* Journal d'audit chronologique */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Historique des visas & traçabilité
                </span>
                <div className="border border-slate-200 divide-y divide-slate-100">
                  {selectedDemande.historique.map((h, i) => (
                    <div key={i} className="p-2.5 flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900 block">{h.libelleEtape}</span>
                        <span className="text-[11px] text-slate-600">Par {h.acteurNom} ({h.acteurPoste})</span>
                        {h.motif && (
                          <p className="text-[11px] text-slate-500 italic mt-0.5">&ldquo;{h.motif}&rdquo;</p>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {formatDateFr(h.dateAction)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedDemande(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 font-semibold text-slate-800 cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
