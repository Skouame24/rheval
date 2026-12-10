// ============================================================
// features/evaluation/components/FicheEvaluationModal.tsx
// Fiche d'Évaluation Officielle AGILLY — Multi-Rôles (Salarié, N+1, N+2, RH)
// ============================================================

"use client";
import { useState, useEffect } from "react";
import { WorkflowStepper } from "@/components/shared/WorkflowStepper";
import { useAuth } from "@/contexts/AuthContext";
import { useEstSecondNiveau } from "@/features/evaluation/hooks/useEstSecondNiveau";
import { evaluationsApi } from "@/lib/api/evaluations.api";
import { toast } from "@/lib/ui/toast";
import { confirmer, demanderMotif } from "@/lib/ui/confirmer";
import { FileSpreadsheetIcon } from "@/components/ui/Icons";

interface FicheEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  readOnly?: boolean;
  isAutoEvaluationMode?: boolean;
  currentStep?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  dossier?: {
    id?: string;
    nom: string;
    prenom: string;
    poste: string;
    direction?: string;
    [key: string]: any;
  } | null;
  evaluationId?: string;
  objectifs?: any[];
  role?: string;
  onSaved?: () => void;
}


interface ObjectifData {
  id: string;
  numero: number;
  intitule: string;
  ponderation: number;
  noteSalarie: number;
  commentaireSalarie: string;
  noteObtenue: number; // Note N1
  commentaire: string; // Observation N1
  noteN2?: number; // Note Direction N+2
  commentaireN2?: string; // Observation N2
  trancheSelectionnee: string;
  criteres: {
    tranche: string;
    label: string;
    color: string;
    bg: string;
    border: string;
    min: number;
    max: number;
    defaultNote: number;
    texte: string;
  }[];
}

const INITIAL_OBJECTIFS: ObjectifData[] = [];

export function FicheEvaluationModal({
  isOpen,
  onClose,
  readOnly = false,
  isAutoEvaluationMode = false,
  currentStep = 4,
  dossier,
  evaluationId,
  objectifs: apiObjectifs,
  role: propRole,
  onSaved,
}: FicheEvaluationModalProps) {
  const auth = useAuth();

  const [objectifs, setObjectifs] = useState<ObjectifData[]>(INITIAL_OBJECTIFS);
  const [activeTab, setActiveTab] = useState<"N1" | "N2" | "RH">("N1");

  const [isSaving] = useState(false); // les décisions passent par la fenêtre de confirmation (chargement inclus)
  const [isLoadingFiche, setIsLoadingFiche] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [fetchedEval, setFetchedEval] = useState<any | null>(null);

  // Formations préconisées par le N+1 (initialisées immédiatement depuis dossier si disponibles)
  const [formations, setFormations] = useState<Array<{
    id?: string;
    intitule: string;
    delai?: string;
    priorite?: string;
    objectifVise?: string;
    statut?: string;
  }>>(((dossier as any)?.formations as any) || []);
  const [newFormationIntitule, setNewFormationIntitule] = useState("");
  const [newFormationDelai, setNewFormationDelai] = useState("Court terme (1 à 3 mois)");
  const [newFormationPriorite, setNewFormationPriorite] = useState<"HAUTE" | "MOYENNE" | "BASSE">("MOYENNE");
  const [newFormationObjectif, setNewFormationObjectif] = useState("");
  const [isAddingFormation, setIsAddingFormation] = useState(false);
  const [showAddFormationForm, setShowAddFormationForm] = useState(false);

  // N+1 & N+2 State
  const [observationN1, setObservationN1] = useState("");
  const [decisionN2, setDecisionN2] = useState<"APPROUVE" | "REJETE">("APPROUVE");
  const [observationN2, setObservationN2] = useState("");

  // RH State
  const [decisionRH, setDecisionRH] = useState<"VALIDE" | "CLOTURE" | "ARBITRAGE">("VALIDE");
  const [commentaireRH, setCommentaireRH] = useState("");
  const [noteArbitrage, setNoteArbitrage] = useState<number | "">(""); // Note finale saisie après arbitrage

  // Identifiant de la fiche d'évaluation résolu
  const resolvedFicheId =
    evaluationId ||
    (dossier as any)?.id ||
    (dossier as any)?.ficheId ||
    (dossier as any)?.evaluationId ||
    (apiObjectifs?.[0] as any)?.ficheId ||
    fetchedEval?.id ||
    dossier?.id ||
    "";

  // Récupération automatique de la fiche complète avec formations et évaluations réelles
  useEffect(() => {
    if (isOpen) {
      if (resolvedFicheId) {
        setIsLoadingFiche(true);
        evaluationsApi.getById(resolvedFicheId).then((data) => {
          if (data) {
            setFetchedEval(data);
            if (data.historique && Array.isArray(data.historique)) {
              const n1Hist = data.historique.find((h: any) => h.action === "EVALUATION_N1_SOUMISE");
              const n2Hist = data.historique.find((h: any) => h.action === "VALIDATION_NOTES_N2_APPROUVE" || h.action === "VALIDATION_NOTES_N2_REJETE");
              if (n1Hist?.commentaire) {
                setObservationN1(n1Hist.commentaire);
              } else if (data.observation && !data.observation.toLowerCase().startsWith("valide")) {
                setObservationN1(data.observation);
              }
              if (n2Hist?.commentaire) {
                setObservationN2(n2Hist.commentaire);
              }
            } else if (data.observation) {
              setObservationN1(data.observation);
            }
            if (data.formations && Array.isArray(data.formations)) {
              setFormations(data.formations);
            }
          }
        }).catch((err) => {
          console.error("[FicheEvaluationModal] Erreur chargement fiche:", err);
        }).finally(() => {
          setIsLoadingFiche(false);
        });
      } else {
        // Fallback intelligent si l'identifiant n'a pas été transmis directement par le composant parent
        setIsLoadingFiche(true);
        evaluationsApi.getAllForRh().then((allFiches) => {
          if (allFiches && allFiches.length > 0) {
            const targetNom = (dossier?.nom || "").toLowerCase().trim();
            const targetPrenom = (dossier?.prenom || "").toLowerCase().trim();
            const targetSalId = (dossier as any)?.salarieId || (dossier as any)?.userId;
            const match = allFiches.find((f) => {
              if (targetSalId && ((f as any).salarieId === targetSalId || f.salarie?.id === targetSalId)) return true;
              const fNom = (f.salarie?.nom || "").toLowerCase().trim();
              const fPrenom = (f.salarie?.prenom || "").toLowerCase().trim();
              if (targetNom && fNom && (fNom.includes(targetNom) || targetNom.includes(fNom))) return true;
              if (targetPrenom && fPrenom && (fPrenom.includes(targetPrenom) || targetPrenom.includes(fPrenom))) return true;
              return false;
            });
            if (match) {
              setFetchedEval(match);
              if (match.formations && Array.isArray(match.formations)) {
                setFormations(match.formations);
              }
            }
          }
        }).catch((err) => {
          console.error("[FicheEvaluationModal] Erreur fallback fiches RH:", err);
        }).finally(() => {
          setIsLoadingFiche(false);
        });
      }
    } else if (!isOpen) {
      setFetchedEval(null);
      setSaveSuccessMsg(null);
      setIsLoadingFiche(false);
    }
  }, [isOpen, resolvedFicheId, dossier?.nom, dossier?.prenom]);

  // Synchronisation des formations depuis dossier si fournies ou mises à jour
  useEffect(() => {
    if ((dossier as any)?.formations && Array.isArray((dossier as any).formations)) {
      setFormations((dossier as any).formations);
    }
  }, [(dossier as any)?.formations]);

  const effectiveObjectifs = (apiObjectifs && apiObjectifs.length > 0) ? apiObjectifs : (fetchedEval?.objectifs ?? []);
  const effectiveDossier = dossier || (fetchedEval?.salarie ? {
    id: fetchedEval.salarie.id,
    ficheId: fetchedEval.id,
    nom: fetchedEval.salarie.nom,
    prenom: fetchedEval.salarie.prenom,
    poste: fetchedEval.salarie.poste,
    direction: (fetchedEval.salarie as any)?.direction || (fetchedEval.salarie as any)?.departement,
  } : null);

  // On n'est restreint en collaborateur "soi-même" (lecture seule) QUE si on est explicitement
  // en auto-évaluation (isAutoEvaluationMode) ou si l'utilisateur connecté est le salarié de la fiche
  const estN2DuSalarie = useEstSecondNiveau(fetchedEval?.salarie?.id || effectiveDossier?.id);
  const isCollabHimself = Boolean(
    isAutoEvaluationMode ||
    propRole === "SALARIE" ||
    (auth.role === "SALARIE" && !propRole) ||
    (auth.user?.id && (
      effectiveDossier?.id === auth.user.id ||
      (effectiveDossier as any)?.salarieId === auth.user.id ||
      fetchedEval?.salarieId === auth.user.id ||
      fetchedEval?.salarie?.id === auth.user.id
    )) ||
    (auth.user?.email && (
      (effectiveDossier as any)?.email === auth.user.email ||
      fetchedEval?.salarie?.email === auth.user.email
    ))
  );

  const isCollabManager = Boolean(
    (effectiveDossier as any)?.role === "N1" ||
    fetchedEval?.salarie?.role === "N1" ||
    effectiveDossier?.poste?.toLowerCase().includes("responsable") ||
    effectiveDossier?.poste?.toLowerCase().includes("manager")
  );

  const effectiveRole = (
    isCollabHimself ? "SALARIE" : (propRole || auth.role || "SALARIE")
  ).toUpperCase();

  // Détection dynamique du statut et de l'étape du workflow officiel AGILLY
  const currentStatut = fetchedEval?.statut || (dossier as any)?.statut || "";
  const isFicheCloturee = currentStatut === "VALIDE" || currentStatut === "CLOTURE" || currentStatut === "CLOTUREE";
  const isPhaseObjectifs = [
    "FIXATION_OBJECTIFS",
    "VALIDATION_OBJECTIFS_RH",
    "VALIDATION_OBJECTIFS_N2",
    "VALIDATION_OBJECTIFS_SALARIE",
    "CREE",
    "BROUILLON",
    "EN_ATTENTE_OBJECTIFS",
  ].includes(currentStatut);

  // Initialisation de l'onglet actif selon le statut de la fiche et le profil connecté
  useEffect(() => {
    if (isPhaseObjectifs) {
      setActiveTab("N1");
    } else if (propRole === "N2" || effectiveRole === "N2") {
      setActiveTab("N2");
    } else if (propRole === "RH" || effectiveRole === "RH" || effectiveRole === "DRH") {
      if (fetchedEval?.statut === "VALIDATION_DRH" || fetchedEval?.statut === "ARBITRAGE") {
        setActiveTab("RH");
      } else {
        setActiveTab("N1");
      }
    } else if (propRole === "N1" || effectiveRole === "N1") {
      setActiveTab("N1");
    } else if (
      fetchedEval?.statut === "VALIDATION_N2" ||
      fetchedEval?.statut === "VALIDATION_NOTES_N2" ||
      fetchedEval?.statut === "EVALUATION_N2" ||
      fetchedEval?.statut === "VALIDATION_OBJECTIFS_N2" ||
      fetchedEval?.statut === "EN_ATTENTE_N2"
    ) {
      setActiveTab("N2");
    } else {
      setActiveTab("N1");
    }
  }, [effectiveRole, isOpen, isCollabHimself, propRole, fetchedEval?.statut, isPhaseObjectifs]);

  // Initialisation des objectifs avec pondération et notes
  const apiObjectifsKey = effectiveObjectifs?.map((o: any) => o.id).join(",") ?? "";

  useEffect(() => {
    if (!effectiveObjectifs || effectiveObjectifs.length === 0) {
      setObjectifs(INITIAL_OBJECTIFS);
      return;
    }

    const salarieId = effectiveDossier?.id || (effectiveDossier as any)?.salarieId || (effectiveDossier as any)?.userId || auth.user?.id;
    const count = effectiveObjectifs.length || 1;
    const defaultPond = Math.round(100 / count);

    setObjectifs(effectiveObjectifs.map((obj: any, idx: number) => {
      const evalSalarie = obj.evaluations?.find((e: any) => 
        (salarieId && e.examinateurId === salarieId) || e.type === "SALARIE"
      ) || {};

      const nonSalEvals = (obj.evaluations || []).filter((e: any) => 
        (!salarieId || e.examinateurId !== salarieId) && e.type !== "SALARIE"
      );

      const evalN1 = nonSalEvals.find((e: any) => !e.examinateurId?.includes("n2")) || nonSalEvals[0] || {};
      const evalN2 = nonSalEvals.find((e: any) => e !== evalN1) || {};

      const noteSal = obj.noteSalarie != null 
        ? Number(obj.noteSalarie) 
        : (evalSalarie.note != null ? Number(evalSalarie.note) : 0);

      const commentSal = obj.commentaireSalarie || evalSalarie.observation || "";

      const noteN1 = obj.noteObtenue != null 
        ? Number(obj.noteObtenue) 
        : (evalN1.note != null ? Number(evalN1.note) : (obj.note != null ? Number(obj.note) : 0));

      const commentN1 = obj.commentaire || evalN1.observation || "";

      const noteN2Val = obj.noteN2 != null ? Number(obj.noteN2) : (evalN2.note != null ? Number(evalN2.note) : noteN1);
      const commentN2Val = obj.commentaireN2 || evalN2.observation || "";

      const rawPond = Number(obj.ponderation);
      const finalPond = (Number.isFinite(rawPond) && rawPond > 0) ? rawPond : defaultPond;

      return {
        id: obj.id,
        numero: idx + 1,
        intitule: obj.intitule,
        ponderation: finalPond,
        noteSalarie: noteSal,
        commentaireSalarie: commentSal,
        noteObtenue: noteN1,
        commentaire: commentN1,
        noteN2: noteN2Val,
        commentaireN2: commentN2Val,
        trancheSelectionnee: "",
        criteres: [
          {
            tranche: "18 à 20",
            label: "Excellence",
            color: "#10B981",
            bg: "#ECFDF5",
            border: "#10B981",
            min: 18,
            max: 20,
            defaultNote: 19,
            texte: obj.indicateurs?.[0]?.intitule || "Validation autonome des livrables sans assistance avec dépassement des attentes."
          },
          {
            tranche: "15 à 17",
            label: "Très Bon",
            color: "#3B82F6",
            bg: "#EFF6FF",
            border: "#3B82F6",
            min: 15,
            max: 17,
            defaultNote: 16,
            texte: obj.indicateurs?.[1]?.intitule || "Validation autonome dans le calendrier convenu et conforme au cahier des charges."
          },
          {
            tranche: "12 à 14",
            label: "Satisfaisant",
            color: "#F59E0B",
            bg: "#FFFBEB",
            border: "#F59E0B",
            min: 12,
            max: 14,
            defaultNote: 13,
            texte: obj.indicateurs?.[2]?.intitule || "Validation avec légers retards ou correctifs mineurs sans impact critique."
          },
          {
            tranche: "0 à 11",
            label: "Insuffisant",
            color: "#EF4444",
            bg: "#FEF2F2",
            border: "#EF4444",
            min: 0,
            max: 11,
            defaultNote: 8,
            texte: obj.indicateurs?.[3]?.intitule || "Non atteinte des objectifs ou retards bloquants nécessitant encadrement."
          }
        ]
      };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiObjectifsKey, effectiveDossier?.id, auth.user?.id]);

  if (!isOpen) return null;

  // Droits de modification selon l'étape du cycle
  // 1. N+1 (Responsable) : évalue directement dès que les objectifs sont validés et que l'évaluation est ouverte
  const isN1EvalOpen = !isFicheCloturee && !isPhaseObjectifs && (
    currentStatut === "EVALUATION_N1" ||
    currentStatut === "EN_ATTENTE_N1" ||
    currentStatut === "AUTO_EVALUATION"
  );
  const canEditN1 = !readOnly && !isFicheCloturee && activeTab === "N1" && isN1EvalOpen && !isCollabHimself;

  // 2. N+2 : peut valider et évaluer dès lors que la fiche est à son étape
  const isArbitrageStatut = currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH" || currentStatut === "LITIGE";
  const isN2EvalOpen = !isFicheCloturee && (
    currentStatut === "VALIDATION_OBJECTIFS_N2" ||
    currentStatut === "VALIDATION_NOTES_N2" ||
    currentStatut === "EVALUATION_N2" ||
    currentStatut === "VALIDATION_N2" ||
    currentStatut === "EN_ATTENTE_N2" ||
    isArbitrageStatut
  );
  // Seul le vrai N+2 du salarié (ou le PDG) valide à l'étape Direction : même règle que l'API
  const canEditN2 = !readOnly && !isFicheCloturee && isN2EvalOpen && !isCollabHimself && estN2DuSalarie;

  // 3. RH : ne peut valider ou arbitrer QUE si le statut est VALIDATION_DRH, ARBITRAGE, ARBITRAGE_RH ou EN_ATTENTE_RH et NON clôturé
  const isRHEvalOpen = !isFicheCloturee && (currentStatut === "VALIDATION_DRH" || currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH" || currentStatut === "EN_ATTENTE_RH");
  const canEditRH = !readOnly && !isFicheCloturee && (activeTab === "RH" || effectiveRole === "RH" || effectiveRole === "DRH") && isRHEvalOpen && (effectiveRole === "RH" || effectiveRole === "DRH" || effectiveRole === "ADMIN");

  // Calculs pondérés des moyennes
  const totalPond = objectifs.reduce((acc, o) => acc + (Number(o.ponderation) || 0), 0);

  const rawNoteN1 = totalPond > 0
    ? objectifs.reduce((acc, obj) => acc + (Number(obj.noteObtenue || 0) * Number(obj.ponderation || 0)), 0) / totalPond
    : (objectifs.length > 0 ? objectifs.reduce((acc, obj) => acc + Number(obj.noteObtenue || 0), 0) / objectifs.length : 0);
  const noteGlobaleN1 = Math.min(20, Math.max(0, rawNoteN1));

  // Après clôture, la note RH d'arbitrage enregistrée sur la fiche est la note officielle.
  const noteFinaleFiche = fetchedEval?.noteGlobale;
  const noteAffichee = isFicheCloturee && noteFinaleFiche !== undefined && noteFinaleFiche !== null && Number.isFinite(Number(noteFinaleFiche))
    ? Math.min(20, Math.max(0, Number(noteFinaleFiche)))
    : noteGlobaleN1;
  const isArbitrageResolved = Boolean(fetchedEval?.historique?.some((h: any) => h.action === "ARBITRAGE_RESOLU"));
  const tauxGlobal = Math.min(100, ((noteAffichee / 20) * 100)).toFixed(1);
  const numTaux = parseFloat(tauxGlobal) || 0;

  // Configuration jauge dynamique & politique de bonus selon le taux d'atteinte :
  // - En-dessous de 60% : Rouge (#EF4444) -> Non éligible au bonus
  // - Entre 60% et 75% : Orange (#F0822A) -> Éligible au bonus
  // - Plus de 75% : Vert (#10B981) -> Éligible au bonus (Performance supérieure)
  let jaugeColor = "#10B981";
  let jaugeText = "#065F46";
  let jaugeBg = "#ECFDF5";
  let jaugeBorder = "#A7F3D0";
  let bonusLabel = "Éligible au bonus";
  let bonusIcon = "✓";

  if (numTaux > 75) {
    jaugeColor = "#10B981"; // Vert
    jaugeText = "#065F46";
    jaugeBg = "#ECFDF5";
    jaugeBorder = "#A7F3D0";
    bonusLabel = "Éligible au bonus (> 75%)";
    bonusIcon = "✓";
  } else if (numTaux >= 60) {
    jaugeColor = "#F0822A"; // Orange
    jaugeText = "#9A3412";
    jaugeBg = "#FFF7ED";
    jaugeBorder = "#FED7AA";
    bonusLabel = "Éligible au bonus (60% - 75%)";
    bonusIcon = "✓";
  } else {
    jaugeColor = "#EF4444"; // Rouge
    jaugeText = "#991B1B";
    jaugeBg = "#FEF2F2";
    jaugeBorder = "#FECACA";
    bonusLabel = "Non éligible au bonus (< 60%)";
    bonusIcon = "✕";
  }

  const hasNotes = !isPhaseObjectifs && (noteAffichee > 0 || (objectifs && objectifs.some((o: any) => Number(o.noteObtenue) > 0)));

  let dynamicStep: number = 1;
  if (isFicheCloturee) {
    dynamicStep = 8;
  } else if (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH" || currentStatut === "VALIDATION_DRH") {
    dynamicStep = 8;
  } else if (currentStatut === "ACCORD_SALARIE" || currentStatut === "VISA_SALARIE") {
    dynamicStep = 7;
  } else if (currentStatut === "VALIDATION_NOTES_N2" || currentStatut === "EVALUATION_N2" || currentStatut === "VALIDATION_N2" || currentStatut === "EN_ATTENTE_N2") {
    dynamicStep = 6;
  } else if (currentStatut === "EVALUATION_N1" || currentStatut === "EN_ATTENTE_N1" || currentStatut === "AUTO_EVALUATION") {
    dynamicStep = 5;
  } else if (currentStatut === "VALIDATION_OBJECTIFS_SALARIE") {
    dynamicStep = 4;
  } else if (currentStatut === "VALIDATION_OBJECTIFS_N2") {
    dynamicStep = 3;
  } else if (currentStatut === "VALIDATION_OBJECTIFS_RH") {
    dynamicStep = 2;
  } else if (currentStatut === "FIXATION_OBJECTIFS" || currentStatut === "CREE" || currentStatut === "BROUILLON") {
    dynamicStep = 1;
  } else if (currentStep) {
    dynamicStep = currentStep;
  }

  // Gestion des notes (exclusivement réservée au Manager N+1)
  const handleSelectTranche = (objId: string, critere: { tranche: string; min: number; max: number; defaultNote: number }) => {
    if (!canEditN1) return;

    setObjectifs((prev) =>
      prev.map((o) => {
        if (o.id === objId) {
          const currentNote = o.noteObtenue;
          const isNoteInTier = currentNote >= critere.min && currentNote <= critere.max;
          const newNote = isNoteInTier && currentNote > 0 ? currentNote : critere.defaultNote;
          return { ...o, trancheSelectionnee: critere.tranche, noteObtenue: newNote };
        }
        return o;
      })
    );
  };

  const handleNoteChange = (objId: string, valStr: string) => {
    if (!canEditN1) return;
    const val = parseFloat(valStr) || 0;
    const clampedVal = Math.min(20, Math.max(0, val));

    setObjectifs((prev) =>
      prev.map((o) => {
        if (o.id === objId) {
          const matchedCritere = o.criteres.find((c) => clampedVal >= c.min && clampedVal <= c.max) || o.criteres[o.criteres.length - 1];
          return { ...o, noteObtenue: clampedVal, trancheSelectionnee: matchedCritere?.tranche || "" };
        }
        return o;
      })
    );
  };

  const handleCommentaireChange = (objId: string, text: string) => {
    setObjectifs((prev) =>
      prev.map((o) => {
        if (o.id === objId) {
          if (activeTab === "N2") return { ...o, commentaireN2: text };
          return { ...o, commentaire: text };
        }
        return o;
      })
    );
  };

  const noteSur20 = (n: number) => `${n.toFixed(2).replace(".", ",")}/20`;
  const FICHE_INTROUVABLE = "Fiche d'évaluation introuvable : fermez puis rouvrez la fiche.";

  /** Fin commune d'une décision : statut à jour, message visible, liste rafraîchie, fermeture. */
  const apresDecision = (statut: string, message: string, extra: Record<string, unknown> = {}) => {
    setFetchedEval((prev: any) => (prev ? { ...prev, statut, ...extra } : { statut, ...extra }));
    setSaveSuccessMsg(message);
    toast.succes(message);
    if (onSaved) onSaved();
    setTimeout(() => onClose(), 1200);
  };

  // Formations Handlers (Manager N+1)
  const handleAddFormation = async () => {
    if (!newFormationIntitule.trim()) {
      toast.attention("Renseignez l'intitulé de la formation recommandée.");
      return;
    }

    const item = {
      id: `temp-${Date.now()}`,
      intitule: newFormationIntitule.trim(),
      delai: newFormationDelai,
      priorite: newFormationPriorite,
      objectifVise: newFormationObjectif.trim(),
      statut: "DEMANDE",
    };

    setFormations((prev) => [...prev, item]);
    setNewFormationIntitule("");
    setNewFormationObjectif("");
    setShowAddFormationForm(false);

    if (resolvedFicheId) {
      try {
        setIsAddingFormation(true);
        const res = await evaluationsApi.addFormation(resolvedFicheId, {
          intitule: item.intitule,
          delai: item.delai,
          priorite: item.priorite,
          objectifVise: item.objectifVise,
        });
        if (res?.id) {
          setFormations((prev) => prev.map((f) => (f.id === item.id ? { ...f, id: res.id } : f)));
        }
        toast.succes(`« ${item.intitule} » ajoutée au plan de développement.`);
      } catch (err) {
        // L'écran revient à l'état réel : la formation n'a pas été enregistrée
        setFormations((prev) => prev.filter((f) => f.id !== item.id));
        setNewFormationIntitule(item.intitule);
        setNewFormationObjectif(item.objectifVise);
        setShowAddFormationForm(true);
        toast.depuisErreur(err, "La formation n'a pas pu être ajoutée.");
      } finally {
        setIsAddingFormation(false);
      }
    }
  };

  const handleDeleteFormation = async (formationId?: string, index?: number) => {
    const position = formations.findIndex((f, idx) => (formationId ? f.id === formationId : idx === index));
    if (position < 0) return;
    const retiree = formations[position];
    const remettreLocalement = (f: typeof retiree) =>
      setFormations((prev) => {
        const copie = [...prev];
        copie.splice(Math.min(position, copie.length), 0, f);
        return copie;
      });

    // Retrait immédiat, réversible depuis le toast (pas de confirmation préalable)
    setFormations((prev) => prev.filter((_, idx) => idx !== position));
    const surServeur = Boolean(resolvedFicheId && retiree.id && !String(retiree.id).startsWith("temp-"));
    if (surServeur) {
      try {
        await evaluationsApi.deleteFormation(resolvedFicheId!, retiree.id!);
      } catch (err) {
        remettreLocalement(retiree);
        toast.depuisErreur(err, "La formation n'a pas pu être retirée.");
        return;
      }
    }
    toast.avecAction(`« ${retiree.intitule} » retirée du plan de développement.`, "Annuler", async () => {
      if (!surServeur) return remettreLocalement(retiree);
      try {
        const res = await evaluationsApi.addFormation(resolvedFicheId!, {
          intitule: retiree.intitule,
          delai: retiree.delai,
          priorite: retiree.priorite,
          objectifVise: retiree.objectifVise,
        });
        remettreLocalement({ ...retiree, id: res?.id ?? retiree.id });
        toast.succes(`« ${retiree.intitule} » remise dans le plan.`);
      } catch (err) {
        toast.depuisErreur(err, "La formation n'a pas pu être remise dans le plan.");
      }
    });
  };

  // Transmission N+1 → Direction (les notes ne sont plus modifiables ensuite)
  const handleSaveEvaluation = async () => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    const aZero = objectifs.filter((o) => !Number(o.noteObtenue)).length;
    const ok = await confirmer({
      titre: "Transmettre l'évaluation à la Direction ?",
      message: `${collabNom} : la fiche part en validation auprès de la Direction N+2.`,
      points: [
        `Note globale proposée : ${noteSur20(noteGlobaleN1)}.`,
        `${objectifs.length} objectif${objectifs.length > 1 ? "s" : ""} noté${objectifs.length > 1 ? "s" : ""}, ${formations.length} formation${formations.length > 1 ? "s" : ""} recommandée${formations.length > 1 ? "s" : ""}.`,
        ...(aZero > 0 ? [`Attention : ${aZero} objectif${aZero > 1 ? "s sont notés" : " est noté"} 0. Vérifiez qu'il ne s'agit pas d'un oubli.`] : []),
        "Vous ne pourrez plus modifier les notes, sauf si la Direction vous renvoie la fiche.",
      ],
      libelleConfirmer: "Transmettre à la Direction",
      action: () =>
        evaluationsApi.submitNotesN1(resolvedFicheId, {
          evaluationCycleId: resolvedFicheId,
          notes: objectifs.map((o) => ({
            objectifId: o.id,
            note: o.noteObtenue,
            commentaire: o.commentaire,
          })),
          formations: formations.map((f) => ({
            id: f.id,
            intitule: f.intitule,
            delai: f.delai,
            priorite: f.priorite,
            objectifVise: f.objectifVise,
          })),
          observations: observationN1,
        }),
    });
    if (!ok) return;
    apresDecision("EVALUATION_N2", "L'évaluation et le plan de formation ont été transmis à la Direction.");
  };

  // Décision de la Direction N+2 (objectifs ou notes)
  const handleSaveN2 = async (customDecision?: "APPROUVE" | "REJETE") => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    const decision = customDecision || decisionN2;
    const phaseObjectifs = currentStatut === "VALIDATION_OBJECTIFS_N2";
    const envoyer = (dec: "APPROUVE" | "REJETE", observations: string) =>
      phaseObjectifs
        ? evaluationsApi.validateObjectifsN2(resolvedFicheId, { decision: dec, observations })
        : evaluationsApi.validateNotesN2(resolvedFicheId, {
            decision: dec,
            observations,
            notes: objectifs.map((o) => ({
              objectifId: o.id,
              note: Number(o.noteObtenue ?? 0),
              commentaire: o.commentaire,
            })),
          });

    if (decision === "REJETE") {
      // Motif obligatoire : le manager doit savoir quoi corriger
      const motif = await demanderMotif({
        titre: phaseObjectifs ? "Renvoyer les objectifs au manager" : "Renvoyer l'évaluation au manager",
        message: "Le manager verra ce motif et devra corriger la fiche avant de vous la renvoyer.",
        libelle: "Ce que le manager doit revoir",
        placeholder: "Ex. L'objectif 2 n'est pas mesurable : précisez l'indicateur et la cible.",
        valeur: observationN2,
        min: 10,
        libelleConfirmer: "Renvoyer au manager",
        ton: "danger",
        action: (m) => envoyer("REJETE", m),
      });
      if (motif === null) return;
      setObservationN2(motif);
      apresDecision(
        phaseObjectifs ? "FIXATION_OBJECTIFS" : "EVALUATION_N1",
        phaseObjectifs ? "Les objectifs ont été renvoyés au manager avec votre motif." : "L'évaluation a été renvoyée au manager avec votre motif.",
      );
      return;
    }

    const ok = await confirmer(
      phaseObjectifs
        ? {
            titre: "Valider les objectifs ?",
            message: `Objectifs de ${collabNom}.`,
            points: [
              `${objectifs.length} objectif${objectifs.length > 1 ? "s" : ""}, pondération totale ${totalPond} %.`,
              "Le manager pourra ensuite évaluer et noter ces objectifs.",
            ],
            libelleConfirmer: "Valider les objectifs",
            action: () => envoyer("APPROUVE", observationN2 || "Objectifs validés par la Direction."),
          }
        : {
            titre: "Valider l'évaluation et la transmettre au collaborateur ?",
            message: `Évaluation de ${collabNom}.`,
            points: [
              `Note globale : ${noteSur20(noteGlobaleN1)}.`,
              "Le collaborateur pourra donner son accord ou contester auprès de la DRH.",
              "Les notes ne seront plus modifiables par le manager.",
            ],
            libelleConfirmer: "Valider et transmettre",
            action: () => envoyer("APPROUVE", observationN2 || "Évaluation validée sans réserve."),
          },
    );
    if (!ok) return;
    apresDecision(
      phaseObjectifs ? "EVALUATION_N1" : "ACCORD_SALARIE",
      phaseObjectifs
        ? "Objectifs validés : le manager peut maintenant évaluer et noter."
        : "Évaluation validée et transmise au collaborateur.",
    );
  };

  // Validation finale, clôture ou mise en arbitrage par la DRH
  const handleValiderRH = async (targetStatut: "VALIDE" | "CLOTURE" | "ARBITRAGE") => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    const finalNoteToSubmit = noteArbitrage !== "" && !isNaN(Number(noteArbitrage))
      ? Number(noteArbitrage)
      : Number(noteAffichee.toFixed(2));
    const arbitrage = targetStatut === "ARBITRAGE";
    const envoyer = () =>
      evaluationsApi.validerParRh(resolvedFicheId, {
        statut: targetStatut,
        commentaire: commentaireRH || (arbitrage ? "Dossier ouvert en arbitrage RH." : "Validation finale et clôture après arbitrage RH."),
        noteFinale: finalNoteToSubmit,
      });

    const ok = await confirmer(
      arbitrage
        ? {
            titre: "Placer le dossier en arbitrage ?",
            message: `Évaluation de ${collabNom}.`,
            points: [
              "Une réunion d'arbitrage devra être organisée avec le collaborateur et son manager.",
              "La note définitive sera fixée à l'issue de cette réunion.",
            ],
            libelleConfirmer: "Placer en arbitrage",
            action: envoyer,
          }
        : {
            titre: "Valider et clôturer définitivement la fiche ?",
            message: `Évaluation de ${collabNom}.`,
            points: [
              `Note finale retenue : ${noteSur20(finalNoteToSubmit)}.`,
              "La fiche passe en lecture seule pour tout le monde et rejoint l'historique.",
              "Cette clôture ne peut pas être annulée depuis l'application.",
            ],
            libelleConfirmer: "Clôturer la fiche",
            ton: "danger",
            action: envoyer,
          },
    );
    if (!ok) return;
    apresDecision(
      targetStatut,
      arbitrage ? "Le dossier a été placé en arbitrage." : "La fiche a été validée et clôturée définitivement.",
      { noteGlobale: finalNoteToSubmit },
    );
  };

  // Validation des objectifs par la DRH
  const handleValidateRhObjectifs = async (decision: "APPROUVE" | "REJETE") => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    if (decision === "REJETE") {
      const motif = await demanderMotif({
        titre: "Demander une révision des objectifs",
        message: "Le manager N+1 verra ce motif et devra revoir les objectifs.",
        libelle: "Ce que le manager doit revoir",
        placeholder: "Ex. La pondération de l'objectif 3 est trop élevée au regard de son importance.",
        min: 10,
        libelleConfirmer: "Demander la révision",
        ton: "danger",
        action: (m) => evaluationsApi.validateObjectifsRh(resolvedFicheId, { decision: "REJETE", observations: m }),
      });
      if (motif === null) return;
      apresDecision("FIXATION_OBJECTIFS", "Une révision des objectifs a été demandée au manager.");
      return;
    }
    const ok = await confirmer({
      titre: "Valider les objectifs ?",
      message: `Objectifs de ${collabNom}.`,
      points: [
        `${objectifs.length} objectif${objectifs.length > 1 ? "s" : ""}, pondération totale ${totalPond} %.`,
        "Les objectifs passent à l'étape suivante du circuit de validation.",
      ],
      libelleConfirmer: "Valider les objectifs",
      action: () => evaluationsApi.validateObjectifsRh(resolvedFicheId, { decision: "APPROUVE" }),
    });
    if (!ok) return;
    apresDecision("VALIDATION_OBJECTIFS_N2", "Objectifs validés et transmis à l'étape suivante.");
  };

  // Décision finale du collaborateur
  const handleAccordSalarie = async () => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    const observation = await demanderMotif({
      titre: "Donner votre accord sur votre évaluation ?",
      message: "Relisez vos notes, les commentaires et les formations proposées avant de confirmer.",
      points: [
        `Note globale : ${noteSur20(noteAffichee)}.`,
        "Votre dossier d'évaluation sera clôturé et archivé.",
        "Vous ne pourrez plus contester cette évaluation ensuite.",
      ],
      libelle: "Votre observation (facultatif)",
      placeholder: "Un commentaire pour votre manager ou la DRH…",
      facultatif: true,
      attestation: "J'ai pris connaissance de mon évaluation et je donne mon accord.",
      libelleConfirmer: "Donner mon accord",
      action: (obs) =>
        evaluationsApi.submitVisaSalarie(resolvedFicheId, {
          accord: true,
          observation: obs || "Accord donné par le collaborateur.",
        }),
    });
    if (observation === null) return;
    apresDecision("CLOTUREE", "Votre accord est enregistré : votre évaluation est clôturée.");
  };

  const handleContestationSalarie = async () => {
    if (!resolvedFicheId) {
      toast.erreur(FICHE_INTROUVABLE);
      return;
    }
    const motif = await demanderMotif({
      titre: "Contester votre évaluation",
      message: "La Direction des ressources humaines examinera votre demande et organisera un arbitrage avec vous et votre manager.",
      libelle: "Motif de votre contestation",
      placeholder: "Expliquez sur quels objectifs ou quelles notes porte votre désaccord, et pourquoi.",
      min: 20,
      libelleConfirmer: "Envoyer ma contestation à la DRH",
      action: (m) => evaluationsApi.submitVisaSalarie(resolvedFicheId, { accord: false, observation: m }),
    });
    if (motif === null) return;
    apresDecision("ARBITRAGE_RH", "Votre contestation a été transmise à la DRH pour arbitrage.");
  };

  const collabNom = effectiveDossier ? `${effectiveDossier.prenom || ""} ${effectiveDossier.nom}`.trim() : (auth.user ? `${auth.user.prenom || ""} ${auth.user.nom}`.trim() : "Collaborateur Agilly");
  const collabInitials = effectiveDossier ? `${(effectiveDossier.prenom || "A").charAt(0)}${(effectiveDossier.nom || "G").charAt(0)}` : "AG";
  const collabPoste = effectiveDossier ? `${effectiveDossier.poste}${effectiveDossier.direction ? ` · ${effectiveDossier.direction}` : ""}` : (auth.user ? `${auth.user.poste || "Collaborateur"} · ${auth.user.departement || "Direction Technique"}` : "Collaborateur Agilly");


  return (
    <div style={{
      position: "fixed",
      inset: 0,
      zIndex: 100,
      background: "rgba(15, 23, 42, 0.65)",
      backdropFilter: "blur(8px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "16px",
    }}>
      <div style={{
        background: "#FFFFFF",
        width: "100%",
        maxWidth: 1080,
        maxHeight: "94vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        boxShadow: "0 20px 45px rgba(0, 0, 0, 0.18)",
      }}>

        {/* ── TOP ACCENT BRAND BAR ── */}
        <div style={{
          height: 4,
          width: "100%",
          background:
            activeTab === "N2"
              ? "#9333EA"
              : activeTab === "RH"
              ? "#059669"
              : "#F0822A"
        }} />

        {/* ── HEADER MODAL ── */}
        <div style={{
          padding: "14px 24px",
          background: "#FFFFFF",
          borderBottom: "1px solid #E2E8F0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 36,
              height: 36,
              background: "#F8FAFC",
              border: "1px solid #CBD5E1",
              color: "#334155",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
              </svg>
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                  Fiche d'Évaluation de Performance Officielle
                </h2>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#059669", background: "#ECFDF5", padding: "2px 8px", border: "1px solid #A7F3D0" }}>
                  Campagne 2026
                </span>
              </div>
              <p style={{ fontSize: 12, color: "#64748B", margin: "1px 0 0 0", fontWeight: 500 }}>
                AGILLY RHEVAL · {collabNom} · {collabPoste}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              color: "#64748B",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >✕</button>
        </div>

        {/* ── BANNIÈRE SUCCÈS ── */}
        {saveSuccessMsg && (
          <div style={{
            padding: "10px 24px",
            background: "#ECFDF5",
            borderBottom: "1px solid #10B981",
            color: "#065F46",
            fontSize: 12,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between"
          }}>
            <span>{saveSuccessMsg}</span>
            <button onClick={() => setSaveSuccessMsg(null)} style={{ background: "none", border: "none", color: "#065F46", cursor: "pointer", fontWeight: 800 }}>✕</button>
          </div>
        )}

        {/* ── NAVIGATION DES RÔLES / ONGLETS DU CYCLE ── */}
        <div style={{
          padding: "8px 24px",
          background: "#F8FAFC",
          borderBottom: "1px solid #E2E8F0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          flexShrink: 0
        }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {/* Pour un manager N+1, il n'y a pas d'évaluateur N+1 intermédiaire : c'est directement le N+2 qui l'évalue */}
            {!isCollabManager && (
              <button
                onClick={() => setActiveTab("N1")}
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 700,
                  border: activeTab === "N1" ? "2px solid #F0822A" : "1px solid #CBD5E1",
                  background: activeTab === "N1" ? "#FFF7ED" : "#FFFFFF",
                  color: activeTab === "N1" ? "#F0822A" : "#475569",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                gap: 6
              }}
            >
              Évaluation Manager & Formations
            </button>
          )}

            <button
              onClick={() => setActiveTab("N2")}
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 700,
                border: activeTab === "N2" ? "2px solid #9333EA" : "1px solid #CBD5E1",
                background: activeTab === "N2" ? "#FAF5FF" : "#FFFFFF",
                color: activeTab === "N2" ? "#9333EA" : "#475569",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              Avis Direction (N+2)
            </button>

            <button
              onClick={() => setActiveTab("RH")}
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 700,
                border: activeTab === "RH" ? "2px solid #059669" : "1px solid #CBD5E1",
                background: activeTab === "RH" ? "#ECFDF5" : "#FFFFFF",
                color: activeTab === "RH" ? "#059669" : "#475569",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6
              }}
            >
              {isArbitrageStatut ? "Arbitrage RH (Litige)" : "Décision Finale DRH"}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            {/* ── INDICATEURS DE PERFORMANCE CONSOLIDÉS (Montés en haut) ── */}
            {isPhaseObjectifs ? (
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 12px",
                background: "#EFF6FF",
                border: "1px solid #BFDBFE",
              }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#1D4ED8" }}>
                  📌 Phase 1 · Fixation & Validation des Objectifs (Notation non démarrée)
                </span>
              </div>
            ) : hasNotes ? (
              <>
                {/* Jauge Taux d'atteinte dynamique */}
                <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 145 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                      Taux d&apos;atteinte
                    </span>
                    <span style={{
                      fontSize: 11,
                      fontWeight: 900,
                      color: jaugeText,
                      background: jaugeBg,
                      padding: "1px 7px",
                      border: `1px solid ${jaugeBorder}`,
                    }}>
                      {tauxGlobal}%
                    </span>
                  </div>
                  <div style={{
                    width: "100%",
                    height: 6,
                    background: "#E2E8F0",
                    overflow: "hidden",
                    position: "relative",
                  }}>
                    <div style={{
                      width: `${Math.min(100, Math.max(0, numTaux))}%`,
                      height: "100%",
                      background: jaugeColor,
                      transition: "width 0.4s ease, background-color 0.3s ease",
                    }} />
                  </div>
                </div>

                {/* Séparateur */}
                <div style={{ width: 1, height: 26, background: "#CBD5E1" }} />

                {/* Moyenne générale */}
                <div>
                  <span style={{ fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.03em", display: "block" }}>
                    Moyenne générale
                  </span>
                  <p style={{ fontSize: 14, fontWeight: 900, color: "#0F172A", margin: "1px 0 0 0", lineHeight: 1.2 }}>
                    {noteAffichee.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 700, color: "#64748B" }}>/ 20</span>
                  </p>
                </div>

                {/* Badge Éligibilité Bonus */}
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 9px",
                  background: jaugeBg,
                  border: `1px solid ${jaugeBorder}`,
                }}>
                  <span style={{ fontSize: 11, fontWeight: 900, color: jaugeText }}>{bonusIcon}</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: jaugeText }}>
                    {bonusLabel}
                  </span>
                </div>
              </>
            ) : null}

            <div style={{ fontSize: 11, fontWeight: 700, color: "#64748B", borderLeft: hasNotes ? "1px solid #CBD5E1" : "none", paddingLeft: hasNotes ? 12 : 0 }}>
              Rôle : <strong style={{ color: "#0F172A" }}>{effectiveRole}</strong>
            </div>
          </div>
        </div>

        {/* ── BODY SCROLLABLE ── */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20, background: "#F7F8FA" }}>
          {isLoadingFiche ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Stepper Skeleton */}
              <div className="animate-pulse" style={{ height: 44, background: "#E2E8F0", width: "100%" }} />

              {/* Collaborateur Hero Skeleton */}
              <div className="animate-pulse" style={{ background: "#FFFFFF", padding: 20, border: "1px solid #E2E8F0", display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 44, height: 44, background: "#CBD5E1" }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                    <div style={{ height: 16, width: "35%", background: "#CBD5E1" }} />
                    <div style={{ height: 12, width: "22%", background: "#E2E8F0" }} />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, background: "#F8FAFC", padding: 12, border: "1px solid #E2E8F0" }}>
                  <div style={{ height: 24, background: "#E2E8F0" }} />
                  <div style={{ height: 24, background: "#E2E8F0" }} />
                </div>
              </div>

              {/* Objectives Skeletons */}
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse" style={{ background: "#FFFFFF", padding: 20, border: "1px solid #E2E8F0", display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ height: 16, width: "50%", background: "#CBD5E1" }} />
                    <div style={{ height: 14, width: "12%", background: "#E2E8F0" }} />
                  </div>
                  <div style={{ height: 12, width: "80%", background: "#F1F5F9" }} />
                  <div style={{ height: 60, background: "#F8FAFC", border: "1px dashed #CBD5E1" }} />
                </div>
              ))}

              <div style={{ textAlign: "center", padding: "16px", color: "#0284C7", fontSize: 13, fontWeight: 700 }}>
                ⏳ Chargement de la fiche d&apos;évaluation en cours...
              </div>
            </div>
          ) : (
            <>
          <WorkflowStepper currentStep={dynamicStep} isCompleted={isFicheCloturee} />

          {/* BANNIÈRE OFFICIELLE CLÔTURÉE */}
          {isFicheCloturee && (
            <div style={{
              background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)",
              border: "1.5px solid #10B981",
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 16,
              boxShadow: "0 2px 8px rgba(16, 185, 129, 0.08)",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "#059669",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                  fontWeight: 900,
                  flexShrink: 0,
                }}>
                  ✓
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "0.05em", background: "#065F46", color: "#FFFFFF", padding: "2px 8px" }}>
                      {isArbitrageResolved
                        ? "ARBITRAGE RH RENDU & DOSSIER CLÔTURÉ"
                        : "CYCLE OFFICIELLEMENT CLÔTURÉ & ARCHIVÉ"}
                    </span>
                  </div>
                  <p style={{ margin: "4px 0 0 0", fontSize: 13, fontWeight: 700, color: "#065F46" }}>
                    {isArbitrageResolved
                      ? "La RH a rendu sa décision après réunion d'arbitrage. La note finale ci-contre est désormais la note officielle."
                      : "L'évaluation annuelle a été validée par le Manager, approuvée par le N+2 et signée par le collaborateur."}
                  </p>
                </div>
              </div>
              <div style={{ background: "#FFFFFF", border: "1.5px solid #059669", padding: "8px 16px", textAlign: "right" }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: "#059669", textTransform: "uppercase", display: "block" }}>Note Finale Officielle</span>
                <span style={{ fontSize: 20, fontWeight: 900, color: "#065F46" }}>
                  {isArbitrageResolved && noteFinaleFiche != null
                    ? Number(noteFinaleFiche).toFixed(2)
                    : noteAffichee.toFixed(2)} / 20
                </span>
              </div>
            </div>
          )}

          {/* BANNIÈRE VALIDATION OBJECTIFS RH */}
          {currentStatut === "VALIDATION_OBJECTIFS_RH" && (
            <div style={{
              background: "#F0F9FF",
              border: "1.5px solid #0284C7",
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 16,
            }}>
              <div>
                <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "0.05em", background: "#0284C7", color: "#FFFFFF", padding: "2px 8px" }}>
                  VALIDATION RH REQUISE · ÉTAPE 2/8
                </span>
                <p style={{ margin: "6px 0 0 0", fontSize: 13, fontWeight: 700, color: "#0369A1" }}>
                  Le Manager N+1 a fixé les objectifs de performance. Votre validation RH est requise pour transmission au N+2.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => handleValidateRhObjectifs("REJETE")}
                  disabled={isSaving}
                  style={{
                    padding: "8px 14px",
                    background: "#FFFFFF",
                    border: "1px solid #FDA4AF",
                    color: "#BE123C",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  ↩ Demander révision au N+1
                </button>
                <button
                  type="button"
                  onClick={() => handleValidateRhObjectifs("APPROUVE")}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: "#0284C7",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving ? "Validation en cours..." : "✓ Valider les Objectifs"}
                </button>
              </div>
            </div>
          )}

          {/* BANNIÈRE VALIDATION OBJECTIFS DIRECTION N+2 */}
          {currentStatut === "VALIDATION_OBJECTIFS_N2" && (
            <div style={{
              background: "#F5F3FF",
              border: "1.5px solid #7C3AED",
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 16,
            }}>
              <div>
                <span style={{ fontSize: 10, fontWeight: 900, letterSpacing: "0.05em", background: "#7C3AED", color: "#FFFFFF", padding: "2px 8px" }}>
                  VALIDATION DIRECTION N+2 · ÉTAPE 3/8
                </span>
                <p style={{ margin: "6px 0 0 0", fontSize: 13, fontWeight: 700, color: "#5B21B6" }}>
                  Les objectifs ont été validés par les RH. Votre validation de Direction N+2 est requise pour transmission au collaborateur.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => handleSaveN2("REJETE")}
                  disabled={isSaving}
                  style={{
                    padding: "8px 14px",
                    background: "#FFFFFF",
                    border: "1px solid #FDA4AF",
                    color: "#BE123C",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  ↩ Demander révision
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveN2("APPROUVE")}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: "#7C3AED",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving ? "Validation en cours..." : "✓ Valider les Objectifs"}
                </button>
              </div>
            </div>
          )}

          {/* SECTION 1 : COLLABORATEUR HERO */}
          <div style={{ background: "#FFFFFF", padding: 18, border: "1px solid #E2E8F0", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{
                  width: 44,
                  height: 44,
                  background: activeTab === "N2" ? "#9333EA" : activeTab === "RH" ? "#059669" : "#F0822A",
                  color: "#FFFFFF",
                  fontSize: 16,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}>
                  {collabInitials}
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                    {collabNom}
                  </h3>
                  <p style={{ fontSize: 12, fontWeight: 500, color: "#64748B", margin: "2px 0 0 0" }}>
                    {collabPoste}
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <TagChip label="Direction" value={effectiveDossier?.direction || (effectiveDossier as any)?.departement || "Direction"} />
                <TagChip label="Supérieur Direct" value={(effectiveDossier as any)?.n1?.nom ? `${(effectiveDossier as any)?.n1?.prenom || ""} ${(effectiveDossier as any)?.n1?.nom}` : ((effectiveDossier as any)?.n1 || "N/A")} />
                <TagChip label="Statut Fiche" value={currentStatut || "EN_COURS"} />
              </div>
            </div>

            {/* Comparatif synthétique des notes */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, background: "#F8FAFC", padding: 12, border: "1px solid #E2E8F0" }}>
              <div style={{ textAlign: "center", borderRight: "1px solid #E2E8F0" }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: isPhaseObjectifs ? "#64748B" : "#EA580C", textTransform: "uppercase", display: "block" }}>
                  {isPhaseObjectifs ? "Statut Notation" : "Note globale"}
                </span>
                <span style={{ fontSize: isPhaseObjectifs ? 13 : 15, fontWeight: 900, color: isPhaseObjectifs ? "#0284C7" : "#F0822A" }}>
                  {isPhaseObjectifs ? "⏳ Fixation des objectifs" : `${noteAffichee.toFixed(2)} / 20`}
                </span>
              </div>
              <div style={{ textAlign: "center" }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: isPhaseObjectifs ? "#64748B" : "#059669", textTransform: "uppercase", display: "block" }}>
                  Formations à Prévoir
                </span>
                <span style={{ fontSize: isPhaseObjectifs ? 13 : 15, fontWeight: 900, color: isPhaseObjectifs ? "#64748B" : "#059669" }}>
                  {isPhaseObjectifs ? "⏳ Phase 2 (Évaluation)" : `${formations.length} module(s)`}
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 2 : GRILLE DES OBJECTIFS */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                  2. Grille des Objectifs & Barème de Notation — Vue {activeTab}
                </h3>
                <p style={{ fontSize: 11, color: "#64748B", margin: "2px 0 0 0" }}>
                  {isPhaseObjectifs
                    ? "Consultation des objectifs fixés et de leurs critères d'évaluation. La notation sera ouverte lors de la Phase 2."
                    : activeTab === "N1"
                    ? "Attribuez les notes de performance par tranche ou valeur directe"
                    : activeTab === "N2"
                    ? "Examinez les notes attribuées par le manager et formulez votre avis N+2"
                    : "Supervision finale DRH des écarts et moyennes consolidées"}
                </p>
              </div>

              <span style={{ fontSize: 11, fontWeight: 700, color: "#64748B", background: "#FFFFFF", padding: "4px 10px", border: "1px solid #CBD5E1" }}>
                {objectifs.length} Objectif(s) · {objectifs.reduce((s, o) => s + (o.ponderation ?? 0), 0)}%
              </span>
            </div>

            {objectifs.map((obj) => {
              const currentNote = obj.noteObtenue;

              return (
                <div key={obj.id} style={{ background: "#FFFFFF", padding: 20, border: "1px solid #E2E8F0" }}>
                  {/* Objectif Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 10, fontWeight: 800, color: "#F0822A", background: "#FFF7ED", padding: "2px 8px", border: "1px solid #FFEDD5" }}>
                          OBJECTIF 0{obj.numero}
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: "#64748B" }}>
                          Pondération : <strong style={{ color: "#F0822A" }}>{obj.ponderation}%</strong>
                        </span>
                      </div>
                      <h4 style={{ fontSize: 14, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                        {obj.intitule}
                      </h4>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexShrink: 0, alignItems: "center" }}>
                      <div style={{
                        background: isPhaseObjectifs ? "#F1F5F9" : "#FFF7ED",
                        padding: "6px 10px",
                        border: isPhaseObjectifs ? "1px solid #CBD5E1" : "1px solid #FFEDD5",
                        textAlign: "right",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-end",
                        justifyContent: "center"
                      }}>
                        <span style={{ fontSize: 9, fontWeight: 800, color: isPhaseObjectifs ? "#64748B" : "#EA580C", textTransform: "uppercase", display: "block", marginBottom: 2 }}>
                          {isPhaseObjectifs ? "Évaluation" : "Note"}
                        </span>
                        {canEditN1 && !isPhaseObjectifs ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <input
                              type="number"
                              min="0"
                              max="20"
                              step="0.5"
                              value={obj.noteObtenue}
                              onChange={(e) => handleNoteChange(obj.id, e.target.value)}
                              style={{
                                width: 54,
                                height: 28,
                                textAlign: "center",
                                fontSize: 13,
                                fontWeight: 900,
                                color: "#EA580C",
                                border: "1px solid #FDBA74",
                                background: "#FFFFFF",
                                outline: "none"
                              }}
                            />
                            <span style={{ fontSize: 12, fontWeight: 800, color: "#EA580C" }}>/ 20</span>
                          </div>
                        ) : isPhaseObjectifs ? (
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#64748B", background: "#E2E8F0", padding: "2px 6px" }}>
                            Phase 2
                          </span>
                        ) : (
                          <span style={{ fontSize: 13, fontWeight: 900, color: "#F0822A" }}>
                            {obj.noteObtenue} / 20
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tranches d'atteinte cliquables ou indicatives */}
                  {isPhaseObjectifs && (
                    <div style={{ marginBottom: 4 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                        Barème indicatif :
                      </span>
                    </div>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {obj.criteres.map((c, i) => {
                      const isSelected = !isPhaseObjectifs && currentNote >= c.min && currentNote <= c.max && currentNote > 0;
                      return (
                        <div
                          key={i}
                          onClick={() => !isPhaseObjectifs && canEditN1 && handleSelectTranche(obj.id, c)}
                          style={{
                            padding: "8px 12px",
                            border: isSelected ? `2px solid ${c.color}` : "1px solid #E2E8F0",
                            background: isSelected ? c.bg : isPhaseObjectifs ? "#FAFAFA" : "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            cursor: canEditN1 && !isPhaseObjectifs ? "pointer" : "default",
                            opacity: isPhaseObjectifs ? 0.9 : 1,
                          }}
                        >
                          <span style={{
                            padding: "2px 8px",
                            fontSize: 10,
                            fontWeight: 800,
                            background: isSelected ? c.color : "#F1F5F9",
                            color: isSelected ? "#FFFFFF" : "#475569",
                            minWidth: 70,
                            textAlign: "center"
                          }}>
                            {c.tranche}
                          </span>
                          <span style={{ fontSize: 12, color: isSelected ? "#0F172A" : "#64748B", fontWeight: isSelected ? 700 : 500, flex: 1 }}>
                            {c.texte}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Commentaire général & Appréciation globale de fin */}
            <div style={{ background: "#FFFFFF", padding: 20, border: "1px solid #E2E8F0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: "#0F172A", margin: 0, textTransform: "uppercase", letterSpacing: "0.025em" }}>
                    Commentaire général & Appréciation du Manager (N+1)
                  </h4>
                  <p style={{ fontSize: 11, color: "#64748B", margin: "2px 0 0 0" }}>
                    Bilan global sur la période : atteinte des objectifs, investissement, points forts et axes d'amélioration.
                  </p>
                </div>
                {canEditN1 && !isPhaseObjectifs && (
                  <span style={{ fontSize: 10, fontWeight: 800, color: "#F0822A", background: "#FFF7ED", padding: "2px 8px", border: "1px solid #FFEDD5" }}>
                    SYNTHÈSE FINALE
                  </span>
                )}
              </div>

              {isPhaseObjectifs && !observationN1 ? (
                <div style={{
                  padding: "16px 20px",
                  background: "#F8FAFC",
                  border: "1px dashed #CBD5E1",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 900, color: "#0284C7", background: "#E0F2FE", padding: "3px 8px", border: "1px solid #BAE6FD", letterSpacing: "0.025em" }}>
                      PHASE 1 : FIXATION DES OBJECTIFS
                    </span>
                    <span style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>
                      Section réservée à la phase d&apos;évaluation annuelle
                    </span>
                  </div>
                  <p style={{ fontSize: 12, color: "#475569", margin: 0, lineHeight: 1.5 }}>
                    Le commentaire général et l&apos;appréciation globale seront rédigés par le manager N+1 lors de l&apos;entretien annuel d&apos;évaluation (Phase 2).
                  </p>
                  {/* Squelette visuel indicatif */}
                  <div className="animate-pulse" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4, opacity: 0.5 }}>
                    <div style={{ height: 10, background: "#CBD5E1", width: "85%" }} />
                    <div style={{ height: 10, background: "#E2E8F0", width: "65%" }} />
                    <div style={{ height: 10, background: "#F1F5F9", width: "40%" }} />
                  </div>
                </div>
              ) : (
                <textarea
                  rows={4}
                  disabled={!canEditN1 || isPhaseObjectifs}
                  value={observationN1}
                  onChange={(e) => setObservationN1(e.target.value)}
                  placeholder={
                    canEditN1 && !isPhaseObjectifs
                      ? "Saisissez votre commentaire général d'évaluation (forces, compétences démontrées, axes de progrès...)..."
                      : "Aucun commentaire général renseigné par le manager."
                  }
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    fontSize: 12,
                    border: "1px solid #CBD5E1",
                    background: canEditN1 && !isPhaseObjectifs ? "#FFFFFF" : "#F8FAFC",
                    color: "#0F172A",
                    fontFamily: "inherit",
                    resize: "vertical",
                    boxSizing: "border-box",
                    outline: "none",
                  }}
                />
              )}
            </div>
          </div>

          {/* SECTION 3 : FORMATIONS RECOMMANDÉES (VISIBLE PAR TOUS) */}
          <div style={{ background: "#FFFFFF", padding: 20, border: "1px solid #E2E8F0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: "#0F172A", margin: 0 }}>
                  3. Formations à envisager & Plan de développement
                </h3>
                <p style={{ fontSize: 11, color: "#64748B", margin: "2px 0 0 0" }}>
                  Besoins en compétences identifiés par le manager pour accompagner les objectifs futurs
                </p>
              </div>

              {(canEditN1 || (isCollabManager && canEditN2)) && !isPhaseObjectifs && !showAddFormationForm && (
                <button
                  type="button"
                  onClick={() => setShowAddFormationForm(true)}
                  style={{
                    padding: "6px 12px",
                    background: "#F0822A",
                    color: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: 700,
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  + Ajouter un besoin en formation
                </button>
              )}
            </div>

            {/* Formulaire d'ajout N+1 / N+2 */}
            {(canEditN1 || (isCollabManager && canEditN2)) && showAddFormationForm && (
              <div style={{ background: "#FFF7ED", padding: 14, border: "1px solid #FFEDD5", marginBottom: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#EA580C" }}>Nouvelle préconisation de formation</span>
                <input
                  type="text"
                  value={newFormationIntitule}
                  onChange={(e) => setNewFormationIntitule(e.target.value)}
                  placeholder="Intitulé de la formation (ex : Architecture Cloud Azure, Leadership...)"
                  style={{ width: "100%", height: 32, padding: "0 10px", fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <select
                    value={newFormationDelai}
                    onChange={(e) => setNewFormationDelai(e.target.value)}
                    style={{ height: 32, fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF", padding: "0 8px" }}
                  >
                    <option value="Court terme (1 à 3 mois)">Court terme (1 à 3 mois)</option>
                    <option value="Moyen terme (3 à 6 mois)">Moyen terme (3 à 6 mois)</option>
                    <option value="Long terme (6 à 12 mois)">Long terme (6 à 12 mois)</option>
                    <option value="Exercice 2027">Exercice 2027</option>
                  </select>
                  <select
                    value={newFormationPriorite}
                    onChange={(e) => setNewFormationPriorite(e.target.value as any)}
                    style={{ height: 32, fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF", padding: "0 8px" }}
                  >
                    <option value="HAUTE">Priorité Haute</option>
                    <option value="MOYENNE">Priorité Moyenne</option>
                    <option value="BASSE">Priorité Basse</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={newFormationObjectif}
                  onChange={(e) => setNewFormationObjectif(e.target.value)}
                  placeholder="Objectif opérationnel visé..."
                  style={{ width: "100%", height: 32, padding: "0 10px", fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setShowAddFormationForm(false)}
                    style={{ padding: "6px 12px", background: "#FFFFFF", border: "1px solid #CBD5E1", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleAddFormation}
                    disabled={isAddingFormation}
                    style={{ padding: "6px 14px", background: "#F0822A", border: "none", color: "#FFFFFF", fontSize: 11, fontWeight: 800, cursor: "pointer" }}
                  >
                    {isAddingFormation ? "Ajout..." : "Ajouter la formation"}
                  </button>
                </div>
              </div>
            )}

            {/* TABLEAU DES FORMATIONS */}
            {formations.length > 0 ? (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #E2E8F0" }}>
                  <thead>
                    <tr style={{ background: "#F8FAFC", borderBottom: "2px solid #E2E8F0" }}>
                      <th style={{ padding: "8px 12px", textAlign: "left", fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", width: 40 }}>#</th>
                      <th style={{ padding: "8px 12px", textAlign: "left", fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase" }}>Formation</th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", width: 160 }}>Délai</th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", width: 100 }}>Priorité</th>
                      {canEditN1 && (
                        <th style={{ padding: "8px 12px", textAlign: "center", fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", width: 60 }}>Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {formations.map((f, idx) => (
                      <tr key={f.id || idx} style={{ borderBottom: "1px solid #E2E8F0" }}>
                        <td style={{ padding: "8px 12px", fontSize: 11, fontWeight: 700, color: "#94A3B8" }}>0{idx + 1}</td>
                        <td style={{ padding: "8px 12px" }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", display: "block" }}>{f.intitule}</span>
                          {f.objectifVise && <span style={{ fontSize: 10, color: "#64748B" }}>Objectif visé : {f.objectifVise}</span>}
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center", fontSize: 11, color: "#475569" }}>{f.delai || "Non précisé"}</td>
                        <td style={{ padding: "8px 12px", textAlign: "center" }}>
                          <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 6px",
                            background: f.priorite === "HAUTE" ? "#FEF2F2" : f.priorite === "BASSE" ? "#ECFDF5" : "#FFFBEB",
                            color: f.priorite === "HAUTE" ? "#DC2626" : f.priorite === "BASSE" ? "#059669" : "#D97706",
                            border: "1px solid rgba(0,0,0,0.06)",
                          }}>
                            {f.priorite || "MOYENNE"}
                          </span>
                        </td>
                        {canEditN1 && (
                          <td style={{ padding: "8px 12px", textAlign: "center" }}>
                            <button
                              onClick={() => handleDeleteFormation(f.id, idx)}
                              style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 14 }}
                              title="Supprimer"
                            >
                              ✕
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : isPhaseObjectifs && formations.length === 0 ? (
              <div style={{
                padding: "16px 20px",
                background: "#F8FAFC",
                border: "1px dashed #CBD5E1",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 900, color: "#0284C7", background: "#E0F2FE", padding: "3px 8px", border: "1px solid #BAE6FD", letterSpacing: "0.025em" }}>
                    PHASE 1 : FIXATION DES OBJECTIFS
                  </span>
                  <span style={{ fontSize: 11, color: "#64748B", fontWeight: 600 }}>
                    Plan de formation réservé à la Phase 2
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "#475569", margin: 0, lineHeight: 1.5 }}>
                  Les besoins en compétences et les formations à envisager seront discutés et planifiés lors de l&apos;entretien annuel d&apos;évaluation.
                </p>
                {/* Squelette visuel indicatif */}
                <div className="animate-pulse" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4, opacity: 0.5 }}>
                  <div style={{ height: 10, background: "#CBD5E1", width: "80%" }} />
                  <div style={{ height: 10, background: "#E2E8F0", width: "55%" }} />
                </div>
              </div>
            ) : (
              <div style={{ padding: "16px", background: "#F8FAFC", border: "1px dashed #CBD5E1", textAlign: "center" }}>
                <p style={{ fontSize: 12, color: "#64748B", margin: 0 }}>
                  Aucune formation n&apos;a encore été ajoutée par le manager pour ce collaborateur.
                </p>
              </div>
            )}
          </div>

          {/* SECTION 4 : AVIS & VALIDATION DIRECTION (N+2) */}
          {activeTab === "N2" && (
            <div style={{
              background: "#FAF5FF",
              padding: 20,
              border: "1px solid #E9D5FF"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 13, fontWeight: 800, color: "#581C87", margin: 0, textTransform: "uppercase", letterSpacing: "0.025em" }}>
                  {isPhaseObjectifs
                    ? "Validation des Objectifs — Direction (N+2)"
                    : "Revue & Visa de la Notation — Direction (N+2)"}
                </h3>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#7E22CE", background: "#F3E8FF", padding: "3px 8px", border: "1px solid #E9D5FF" }}>
                  Instance Hiérarchique N+2
                </span>
              </div>

              <p style={{ fontSize: 12, color: "#6B21A8", margin: "0 0 12px 0" }}>
                {isPhaseObjectifs
                  ? "En tant que Direction N+2, vous supervisez et validez les objectifs fixés par le manager N+1 pour ce collaborateur."
                  : "En tant que Direction N+2, vous examinez les notes et appréciations attribuées par le manager N+1. Vous pouvez approuver la notation ou demander une révision au manager."}
              </p>

              {canEditN2 && (
                <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                  <button
                    type="button"
                    onClick={() => setDecisionN2("APPROUVE")}
                    style={{
                      flex: 1,
                      padding: "9px 12px",
                      border: decisionN2 === "APPROUVE" ? "2px solid #059669" : "1px solid #CBD5E1",
                      background: decisionN2 === "APPROUVE" ? "#ECFDF5" : "#FFFFFF",
                      color: decisionN2 === "APPROUVE" ? "#065F46" : "#475569",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isPhaseObjectifs ? "✓ Valider les Objectifs" : "✓ Approuver la notation du Manager"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionN2("REJETE")}
                    style={{
                      flex: 1,
                      padding: "9px 12px",
                      border: decisionN2 === "REJETE" ? "2px solid #DC2626" : "1px solid #CBD5E1",
                      background: decisionN2 === "REJETE" ? "#FEF2F2" : "#FFFFFF",
                      color: decisionN2 === "REJETE" ? "#991B1B" : "#475569",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {isPhaseObjectifs ? "↩ Demander révision des objectifs au N+1" : "↩ Demander révision au Manager N+1"}
                  </button>
                </div>
              )}

              <textarea
                value={observationN2}
                onChange={(e) => setObservationN2(e.target.value)}
                disabled={!canEditN2}
                placeholder={
                  decisionN2 === "REJETE"
                    ? "Précisez obligatoirement le motif de la révision demandée au Manager N+1..."
                    : "Observations hiérarchiques et visa de la Direction N+2 (optionnel)..."
                }
                style={{ width: "100%", height: 64, padding: "8px 10px", fontSize: 12, border: "1px solid #CBD5E1", background: canEditN2 ? "#FFFFFF" : "#F8FAFC", marginBottom: 8 }}
              />

              {!canEditN2 && (
                <p style={{ fontSize: 11, color: "#7E22CE", fontStyle: "italic", margin: "4px 0 0" }}>
                  {isPhaseObjectifs && currentStatut !== "VALIDATION_OBJECTIFS_N2"
                    ? "Phase 1 : En attente de validation préalable avant l'étape Direction N+2."
                    : currentStatut === "VALIDATION_NOTES_N2"
                    ? "La fiche est en attente d'examen par la Direction N+2."
                    : "L'avis de la Direction N+2 est enregistré. Les champs sont en consultation seule."}
                </p>
              )}
            </div>
          )}

          {/* SECTION VISA & ACCORD DU SALARIÉ (ÉTAPE 7) */}
          {(currentStatut === "ACCORD_SALARIE" || currentStatut === "VISA_SALARIE") && (
            <div style={{
              background: "#F0FDF4",
              border: "1.5px solid #10B981",
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 18, color: "#059669", fontWeight: 900 }}>✍</span>
                  <h4 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: "#065F46" }}>
                    Étape 7/8 · Visa & Accord du Collaborateur
                  </h4>
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#065F46", background: "#D1FAE5", padding: "3px 8px" }}>
                  Action Requise : Salarié
                </span>
              </div>
              <p style={{ fontSize: 12, color: "#065F46", margin: 0, lineHeight: 1.5 }}>
                Votre manager N+1 a finalisé votre évaluation et la Direction N+2 a validé la notation. Veuillez examiner attentivement les notes, commentaires et propositions de formation, puis confirmer votre accord pour clôturer définitivement le dossier ou demander un arbitrage DRH en cas de désaccord.
              </p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
                <button
                  type="button"
                  onClick={handleAccordSalarie}
                  disabled={isSaving}
                  style={{
                    padding: "10px 20px",
                    background: "#059669",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  {isSaving ? "Clôture en cours..." : "✓ Donner mon accord"}
                </button>
                <button
                  type="button"
                  onClick={handleContestationSalarie}
                  disabled={isSaving}
                  style={{
                    padding: "10px 18px",
                    background: "#FFFFFF",
                    border: "1.5px solid #FDA4AF",
                    color: "#BE123C",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Contester mon évaluation
                </button>
              </div>
            </div>
          )}

          {/* SECTION 5 : DÉCISION & VALIDATION RH */}
          {activeTab === "RH" && (
            <div style={{
              background: (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "#FFF7ED" : "#ECFDF5",
              padding: 20,
              border: `1px solid ${(currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "#FDBA74" : "#A7F3D0"}`
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 13, fontWeight: 800, color: (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "#9A3412" : "#065F46", margin: 0, textTransform: "uppercase" }}>
                  {(currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "Arbitrage RH — Saisie de la Note Retenue après Entretien" : "Validation Finale RH & Clôture"}
                </h3>
                <span style={{ fontSize: 11, fontWeight: 800, color: (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "#EA580C" : "#059669", background: (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "#FED7AA" : "#D1FAE5", padding: "3px 8px" }}>
                  {(currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "Dossier en Arbitrage" : `Moyenne : ${noteAffichee.toFixed(2)}/20`}
                </span>
              </div>

              {/* ── CAS 1 : FICHE CLÔTURÉE ── */}
              {isFicheCloturee ? (
                <div style={{ background: "#FFFFFF", border: "1.5px solid #10B981", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 18, color: "#059669", fontWeight: 900 }}>✓</span>
                      <h4 style={{ margin: 0, fontSize: 14, fontWeight: 900, color: "#065F46" }}>
                        Dossier d&apos;Évaluation Validé & Clôturé Définitivement
                      </h4>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 800, color: "#047857", background: "#D1FAE5", padding: "4px 10px", border: "1px solid #A7F3D0" }}>
                      STATUT : ARCHIVÉ RH
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: "#047857", lineHeight: 1.5 }}>
                    L&apos;ensemble des étapes de notation, d&apos;approbation N+2 et de visa collaborateur ont été accomplies avec succès. Ce dossier est désormais scellé et conservé au registre du personnel.
                  </p>
                  <div style={{ display: "flex", gap: 20, marginTop: 4, flexWrap: "wrap" }}>
                    <div style={{ background: "#F0FDF4", border: "1px solid #A7F3D0", padding: "8px 14px" }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>Note finale officielle</span>
                      <p style={{ margin: "2px 0 0 0", fontSize: 16, fontWeight: 900, color: "#065F46" }}>{noteAffichee.toFixed(2)} / 20 ({tauxGlobal}%)</p>
                    </div>
                    <div style={{ background: "#F0FDF4", border: "1px solid #A7F3D0", padding: "8px 14px" }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>Taux d&apos;atteinte global</span>
                      <p style={{ margin: "2px 0 0 0", fontSize: 16, fontWeight: 900, color: "#065F46" }}>{tauxGlobal}%</p>
                    </div>
                  </div>
                </div>
              ) : (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? (
                /* ── CAS 2 : DOSSIER EN ARBITRAGE → RH saisit la note finale après entretien de conciliation ── */
                <>
                  <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", padding: 12, marginBottom: 14 }}>
                    <p style={{ fontSize: 12, fontWeight: 700, color: "#991B1B", margin: "0 0 4px 0" }}>
                      ⚖ Contestation & Demande d&apos;Arbitrage Salarié
                    </p>
                    <p style={{ fontSize: 12, color: "#7F1D1D", margin: 0 }}>
                      Le collaborateur a contesté sa notation. Après avoir mené l&apos;entretien de conciliation avec le salarié et le manager, la Direction RH renseigne ci-dessous la note définitive arrêtée et les conclusions d&apos;arbitrage pour clore le dossier.
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 16, marginBottom: 12, alignItems: "center" }}>
                    <div>
                      <label style={{ fontSize: 10, fontWeight: 800, color: "#64748B", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                        Note finale arrêtée après entretien (/20)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="20"
                        step="0.25"
                        value={noteArbitrage}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setNoteArbitrage(isNaN(v) ? "" : Math.min(20, Math.max(0, v)));
                        }}
                        placeholder={noteAffichee.toFixed(2)}
                        style={{
                          width: 120,
                          height: 36,
                          textAlign: "center",
                          fontSize: 15,
                          fontWeight: 900,
                          border: "1.5px solid #F59E0B",
                          background: "#FFFFFF",
                          color: "#0F172A",
                        }}
                      />
                    </div>
                  </div>
                  <textarea
                    value={commentaireRH}
                    onChange={(e) => setCommentaireRH(e.target.value)}
                    placeholder="Conclusions de l'entretien d'arbitrage RH, motif de la note arrêtée et accord trouvé..."
                    style={{ width: "100%", height: 70, padding: "8px 10px", fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                  />
                </>
              ) : (
                /* ── CAS 3 : VALIDATION NORMALE (VALIDATION_DRH) ── */
                <>
                  <p style={{ fontSize: 12, color: "#047857", margin: "0 0 12px 0" }}>
                    La Direction RH examine l'évaluation définitive. Vous pouvez valider le dossier ou le placer en arbitrage.
                  </p>
                  <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                    <button
                      type="button"
                      onClick={() => setDecisionRH("VALIDE")}
                      style={{
                        flex: 1, padding: "9px 12px",
                        border: decisionRH === "VALIDE" ? "2px solid #059669" : "1px solid #CBD5E1",
                        background: decisionRH === "VALIDE" ? "#ECFDF5" : "#FFFFFF",
                        color: "#065F46", fontSize: 12, fontWeight: 700, cursor: "pointer",
                      }}
                    >
                      Dossier Conforme — Validation
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionRH("ARBITRAGE")}
                      style={{
                        flex: 1, padding: "9px 12px",
                        border: decisionRH === "ARBITRAGE" ? "2px solid #DC2626" : "1px solid #CBD5E1",
                        background: decisionRH === "ARBITRAGE" ? "#FEF2F2" : "#FFFFFF",
                        color: "#991B1B", fontSize: 12, fontWeight: 700, cursor: "pointer",
                      }}
                    >
                      Placer en Arbitrage (Litige)
                    </button>
                  </div>
                  <textarea
                    value={commentaireRH}
                    onChange={(e) => setCommentaireRH(e.target.value)}
                    placeholder={decisionRH === "ARBITRAGE" ? "Motif de l'arbitrage..." : "Commentaire RH (optionnel)..."}
                    style={{ width: "100%", height: 60, padding: "8px 10px", fontSize: 12, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                  />
                </>
              )}
            </div>
          )}

            </>
          )}

        </div>

        {/* ── FOOTER ACTIONS MODAL (Barre d'action institutionnelle unique) ── */}
        <div style={{
          padding: "12px 24px",
          background: "#FFFFFF",
          borderTop: "1px solid #E2E8F0",
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          flexShrink: 0
        }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button
              onClick={onClose}
              style={{
                padding: "8px 16px",
                border: "1px solid #CBD5E1",
                background: "#FFFFFF",
                color: "#475569",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Fermer
            </button>

            {/* ACTION SELON LE RÔLE ET L'ÉTAPE DU CYCLE */}
            {isFicheCloturee ? (
              <div style={{ padding: "8px 16px", background: "#ECFDF5", border: "1.5px solid #10B981", color: "#065F46", fontWeight: 800, fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 900 }}>✓</span> Dossier Clôturé & Archivé (Lecture seule)
              </div>
            ) : (currentStatut === "ACCORD_SALARIE" || currentStatut === "VISA_SALARIE") && (isCollabHimself || effectiveRole === "SALARIE") ? (
              /* ÉTAPE 7 : LE SALARIÉ DONNE SON ACCORD OU DEMANDE ARBITRAGE */
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleContestationSalarie}
                  disabled={isSaving}
                  style={{
                    padding: "8px 14px",
                    background: "#FFFFFF",
                    border: "1px solid #FDA4AF",
                    color: "#BE123C",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Contester mon évaluation
                </button>
                <button
                  type="button"
                  onClick={handleAccordSalarie}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: "#059669",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving ? "Clôture en cours..." : "Donner mon accord"}
                </button>
              </div>
            ) : activeTab === "N1" ? (
              canEditN1 ? (
                <button
                  onClick={handleSaveEvaluation}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: "#0F172A",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving ? "Transmission..." : "Valider & Transmettre"}
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {currentStatut === "VALIDATION_OBJECTIFS_RH" ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => handleValidateRhObjectifs("REJETE")}
                        disabled={isSaving}
                        style={{
                          padding: "8px 14px",
                          background: "#FFFFFF",
                          border: "1px solid #FDA4AF",
                          color: "#BE123C",
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        ↩ Demander révision au N+1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleValidateRhObjectifs("APPROUVE")}
                        disabled={isSaving}
                        style={{
                          padding: "8px 18px",
                          background: "#0284C7",
                          color: "#FFFFFF",
                          border: "none",
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        {isSaving ? "Validation..." : "✓ Valider les Objectifs (RH)"}
                      </button>
                    </div>
                  ) : currentStatut === "VALIDATION_OBJECTIFS_N2" && canEditN2 ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => handleSaveN2("REJETE")}
                        disabled={isSaving}
                        style={{
                          padding: "8px 14px",
                          background: "#FFFFFF",
                          border: "1px solid #FDA4AF",
                          color: "#BE123C",
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        ↩ Demander révision
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveN2("APPROUVE")}
                        disabled={isSaving}
                        style={{
                          padding: "8px 18px",
                          background: "#7C3AED",
                          color: "#FFFFFF",
                          border: "none",
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        {isSaving ? "Validation..." : "✓ Valider les Objectifs (N+2)"}
                      </button>
                    </div>
                  ) : isPhaseObjectifs ? (
                    <div style={{ padding: "8px 14px", background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1D4ED8", fontWeight: 700, fontSize: 12 }}>
                      {currentStatut === "VALIDATION_OBJECTIFS_RH"
                        ? "En attente de validation RH"
                        : currentStatut === "VALIDATION_OBJECTIFS_N2"
                        ? "En attente de validation Direction N+2"
                        : currentStatut === "VALIDATION_OBJECTIFS_SALARIE"
                        ? "En attente d'accord du salarié"
                        : "Phase 1 : Fixation des objectifs"}
                    </div>
                  ) : (
                    !isCollabHimself && (
                      <div style={{ padding: "8px 14px", background: "#F1F5F9", border: "1px solid #CBD5E1", color: "#475569", fontWeight: 700, fontSize: 12 }}>
                        {isFicheCloturee ? "Dossier clôturé" : "Évaluation N+1 transmise"}
                      </div>
                    )
                  )}
                  {canEditN2 && !isFicheCloturee && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("N2")}
                      style={{
                        padding: "8px 16px",
                        background: "#9333EA",
                        color: "#FFFFFF",
                        border: "none",
                        fontWeight: 800,
                        fontSize: 12,
                        cursor: "pointer",
                      }}
                    >
                      Valider en tant que N+2 →
                    </button>
                  )}
                </div>
              )
            ) : activeTab === "N2" ? (
              canEditN2 ? (
                <button
                  onClick={() => handleSaveN2()}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: decisionN2 === "REJETE" ? "#DC2626" : "#7C3AED",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving
                    ? "Enregistrement..."
                    : decisionN2 === "REJETE"
                    ? "↩ Renvoyer au Manager pour révision"
                    : currentStatut === "VALIDATION_OBJECTIFS_N2"
                    ? "✓ Valider les Objectifs (N+2)"
                    : "✓ Valider & Transmettre au Collaborateur"}
                </button>
              ) : (
                <div style={{ padding: "8px 14px", background: "#F1F5F9", border: "1px solid #CBD5E1", color: "#475569", fontWeight: 700, fontSize: 12 }}>
                  {isPhaseObjectifs
                    ? "Phase 1 : Fixation des objectifs"
                    : isFicheCloturee
                    ? "Dossier clôturé"
                    : "Avis Direction N+2 enregistré"}
                </div>
              )
            ) : activeTab === "RH" ? (
              canEditRH ? (
                <button
                  onClick={() => handleValiderRH((currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "VALIDE" : decisionRH)}
                  disabled={isSaving}
                  style={{
                    padding: "8px 18px",
                    background: (decisionRH === "ARBITRAGE" && currentStatut !== "ARBITRAGE" && currentStatut !== "ARBITRAGE_RH") ? "#DC2626" : "#059669",
                    color: "#FFFFFF",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {isSaving ? "Traitement..." : (currentStatut === "ARBITRAGE" || currentStatut === "ARBITRAGE_RH") ? "Valider la note d'arbitrage et clôturer" : decisionRH === "ARBITRAGE" ? "Placer en Arbitrage" : "Valider et Clôturer Définitivement"}
                </button>
              ) : (
                <div style={{ padding: "8px 14px", background: "#F1F5F9", border: "1px solid #CBD5E1", color: "#475569", fontWeight: 700, fontSize: 12 }}>
                  Dossier finalisé
                </div>
              )
            ) : null}

            {/* EXPORT EXCEL OFFICIEL (VISIBLE UNIQUEMENT LORSQUE LE DOSSIER EST CLÔTURÉ) */}
            {isFicheCloturee && (
              <button
                onClick={async () => {
                  const id = fetchedEval?.id || resolvedFicheId;
                  if (!id) return;
                  const { exporterFicheExcel } = await import("@/lib/utils/exporterFiche");
                  await exporterFicheExcel(id).then(() => toast.succes("La fiche a été téléchargée (fichier Excel).")).catch((e) => toast.depuisErreur(e, "La fiche n'a pas pu être exportée."));
                }}
                style={{
                  padding: "8px 14px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#0F172A",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <FileSpreadsheetIcon size={14} color="#059669" />
                <span>Export Excel (.xlsx)</span>
              </button>
            )}
          </div>
        </div>



      </div>
    </div>
  );
}

function TagChip({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: "#F8FAFC", padding: "4px 10px", border: "1px solid #CBD5E1", display: "flex", flexDirection: "column", gap: 1 }}>
      <span style={{ fontSize: 9, fontWeight: 700, color: "#64748B", textTransform: "uppercase", display: "block", letterSpacing: "0.025em" }}>{label}</span>
      <span style={{ fontSize: 11, fontWeight: 700, color: "#0F172A" }}>{value}</span>
    </div>
  );
}
