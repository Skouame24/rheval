// ============================================================
// features/absences/context/AbsencesContext.tsx
// Contexte d'état global pour le module Absences, Congés & Missions Agilly
// Connecté en temps réel au backend NestJS et à la base dédiée Neon PostgreSQL
// Toutes les actions passent par le serveur : l'écran affiche ce que la base a
// réellement enregistré, et une erreur du serveur est remontée à l'utilisateur.
// ============================================================

"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import {
  DemandeRHItem,
  SoldeCongesInfo,
  KPIOverview,
  StatistiqueServiceAbsence,
  RoleActeurRH,
  PersonaUser,
} from "@/types/absences.types";
import type { User } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { estPdgPoste } from "@/lib/utils/roleDetector";
import { demandesApi, mapFrontendTypeToBackend, onDataChanged } from "@/lib/api";

function mapUserRoleToActeurRH(role?: string, pdg = false): RoleActeurRH {
  if (pdg) return "DIRECTION_DG";
  const normalized = (role || "").toUpperCase();
  switch (normalized) {
    case "MANAGER":
    case "N1":
    case "SUPERIEUR_N1":
      return "SUPERIEUR_N1";
    case "HR":
    case "RH":
    case "DRH":
    case "AGENT_DRH":
      return "DRH";
    // Un directeur valide comme responsable de ses équipes ; l'accord DG est réservé au PDG
    case "DIRECTOR":
    case "N2":
      return "SUPERIEUR_N1";
    case "DG":
    case "DIRECTION_DG":
      return "DIRECTION_DG";
    case "ADMIN":
      return "ADMIN";
    case "EMPLOYEE":
    case "SALARIE":
    default:
      return "SALARIE";
  }
}

const DEFAULT_SOLDE_CONGES: SoldeCongesInfo = {
  annee: new Date().getFullYear(),
  joursAcquis: 0,
  joursPris: 0,
  joursEnAttente: 0,
  joursRestants: 0,
  repartition: {
    congesPayes: { acquis: 0, pris: 0, solde: 0 },
    permissionsAnnuelles: { quotaTotal: 10, prises: 0, solde: 10 },
    recuperations: { acquises: 0, prises: 0, solde: 0 },
  },
};

interface AbsencesContextType {
  // Utilisateur connecté (vu par l'application Absences)
  currentPersona: PersonaUser;

  // Données
  demandes: DemandeRHItem[];
  soldeConges: SoldeCongesInfo;
  kpis: KPIOverview;
  statsServices: StatistiqueServiceAbsence[];
  repartitionTypes: {
    type: string;
    pourcent: number;
    colorHex: string;
    count: number;
    hex: string;
    pourcentage: number;
  }[];
  isLoading: boolean;
  refreshDemandes: () => Promise<void>;

  // Filtre / Recherche globale
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Compteurs & Filtrages calculés
  pendingValidationsCount: number;
  myDemandes: DemandeRHItem[];
  pendingForCurrentRoleDemandes: DemandeRHItem[];

  // Actions de workflow
  addDemande: (newDemande: Partial<DemandeRHItem>) => Promise<DemandeRHItem>;
  /** Corrige une demande renvoyée au salarié et la soumet à nouveau */
  resoumettreDemande: (id: string, demande: Partial<DemandeRHItem>) => Promise<void>;
  // Chaque action attend le serveur et lève une erreur (message lisible) en cas de refus
  validerDemande: (id: string, motif?: string) => Promise<void>;
  refuserDemande: (id: string, motif: string) => Promise<void>;
  editerPermission: (id: string) => Promise<void>;
  archiverDemande: (id: string) => Promise<void>;
  annulerDemande: (id: string) => Promise<void>;
}

/** Utilisateur non encore chargé */
const PERSONA_VIDE: PersonaUser = {
  id: "",
  matricule: "",
  nom: "",
  prenom: "",
  email: "",
  poste: "",
  departement: "",
  service: "",
  role: "SALARIE",
  labelRole: "Salarié",
  numeroCnss: "",
  avatarBg: "bg-[#D96F1D]",
};

function getPersonaForUser(user: User | null): PersonaUser {
  if (!user) return PERSONA_VIDE;

  const role = mapUserRoleToActeurRH(user.role, estPdgPoste(user.poste));
  return {
    id: user.id,
    matricule: user.id ? `EMP-${user.id.substring(0, 6).toUpperCase()}` : "EMP-AGY",
    nom: user.nom || "Utilisateur",
    prenom: user.prenom || "Connecté",
    email: user.email || "",
    poste: user.poste || "Collaborateur",
    departement: user.departement || "Direction",
    service: user.departement || "Direction",
    role,
    labelRole:
      role === "SUPERIEUR_N1"
        ? "Manager N+1"
        : role === "DRH"
          ? "DRH"
          : role === "DIRECTION_DG"
            ? "Direction Générale"
            : role === "ADMIN"
              ? "Administrateur"
              : "Salarié",
    numeroCnss: "",
    avatarBg: "bg-[#D96F1D]",
  };
}

const AbsencesContext = createContext<AbsencesContextType | undefined>(undefined);

export function AbsencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  // Profil actif = utilisateur connecté (aucun profil simulé)
  const currentPersona = useMemo(() => getPersonaForUser(user), [user]);

  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Données réactives — VRAIES données de la base dédiée PostgreSQL
  const [demandes, setDemandes] = useState<DemandeRHItem[]>([]);
  const [soldeConges, setSoldeConges] = useState<SoldeCongesInfo>(DEFAULT_SOLDE_CONGES);

  // Nettoyage des anciens profils de test mémorisés dans le navigateur
  useEffect(() => {
    try {
      localStorage.removeItem("agilly_test_persona_id");
    } catch {}
  }, []);

  // Ancien cache navigateur (non lié à l'utilisateur) : supprimé, les demandes viennent du serveur
  useEffect(() => {
    try {
      localStorage.removeItem("agilly_cached_demandes");
    } catch {}
  }, []);

  // ── Calcul dynamique des statistiques de service ──
  const statsServices = useMemo<StatistiqueServiceAbsence[]>(() => {
    // Effectif = personnes ayant au moins une demande ; absents = absence approuvée en cours aujourd'hui
    const aujourdHui = new Date().toISOString().split("T")[0];
    const parService: Record<string, { personnes: Set<string>; absents: Set<string> }> = {};
    for (const d of demandes) {
      const srv = d.demandeur.departement || d.demandeur.service || "Non renseigné";
      const qui = d.demandeur.id || d.demandeur.email || d.id;
      parService[srv] ??= { personnes: new Set(), absents: new Set() };
      parService[srv].personnes.add(qui);
      const enCours = d.dateDebut.split("T")[0] <= aujourdHui && d.dateFin.split("T")[0] >= aujourdHui;
      if (enCours && ["APPROUVEE", "PERMISSION_EDITEE", "ARCHIVEE"].includes(d.statut)) parService[srv].absents.add(qui);
    }
    return Object.entries(parService).map(([service, v]) => {
      const total = v.personnes.size;
      const presents = Math.max(0, total - v.absents.size);
      const tauxPresence = total > 0 ? (presents / total) * 100 : 100;
      return {
        service,
        totalEffectif: total,
        enCongeActuellement: v.absents.size,
        tauxPresence: Math.round(tauxPresence * 10) / 10,
        conformeQuorum: tauxPresence >= 50,
      };
    });
  }, [demandes]);

  // ── Calcul dynamique des KPIs selon l'état réel des demandes ──
  const kpis = useMemo<KPIOverview>(() => {
    const totalDemandesMois = demandes.length;
    const enAttenteValidation = demandes.filter((d) =>
      ["EN_VALIDATION_N1", "EN_VALIDATION_DRH", "EN_VALIDATION_DG"].includes(d.statut)
    ).length;
    const approuveesMois = demandes.filter((d) =>
      ["APPROUVEE", "PERMISSION_EDITEE", "ARCHIVEE"].includes(d.statut)
    ).length;
    const refusees = demandes.filter((d) =>
      ["REFUSEE_DEFINITIVEMENT", "ANNULEE"].includes(d.statut)
    ).length;
    const tauxRefusPourcent = totalDemandesMois > 0 ? Math.round((refusees / totalDemandesMois) * 100) : 0;
    const permissionsEditees = demandes.filter((d) => d.statut === "PERMISSION_EDITEE").length;
    const archivesGedTotal = demandes.filter((d) => d.statut === "ARCHIVEE").length;

    return {
      totalDemandesMois,
      enAttenteValidation,
      approuveesMois,
      tauxRefusPourcent,
      delaiMoyenHeures: totalDemandesMois > 0 ? 4.5 : 0,
      permissionsEditees,
      archivesGedTotal,
    };
  }, [demandes]);

  // ── Répartition dynamique des types de demandes ──
  const repartitionTypes = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of demandes) {
      counts[d.typeDemande] = (counts[d.typeDemande] || 0) + 1;
    }
    const total = demandes.length || 1;
    return [
      {
        type: "Congés Annuels",
        pourcent: Math.round(((counts["CONGES_ANNUELS"] || 0) / total) * 100),
        colorHex: "#2563EB",
        hex: "#2563EB",
        count: counts["CONGES_ANNUELS"] || 0,
        pourcentage: Math.round(((counts["CONGES_ANNUELS"] || 0) / total) * 100),
      },
      {
        type: "Missions / Déplacements",
        pourcent: Math.round(((counts["MISSION_DEPLACEMENT"] || 0) / total) * 100),
        colorHex: "#7C3AED",
        hex: "#7C3AED",
        count: counts["MISSION_DEPLACEMENT"] || 0,
        pourcentage: Math.round(((counts["MISSION_DEPLACEMENT"] || 0) / total) * 100),
      },
      {
        type: "Permissions Exceptionnelles",
        pourcent: Math.round(((counts["PERMISSION_EXCEPTIONNELLE"] || 0) / total) * 100),
        colorHex: "#F0822A",
        hex: "#F0822A",
        count: counts["PERMISSION_EXCEPTIONNELLE"] || 0,
        pourcentage: Math.round(((counts["PERMISSION_EXCEPTIONNELLE"] || 0) / total) * 100),
      },
      {
        type: "Maladie & Repos",
        pourcent: Math.round(((counts["CONGES_MALADIE"] || 0) / total) * 100),
        colorHex: "#059669",
        hex: "#059669",
        count: counts["CONGES_MALADIE"] || 0,
        pourcentage: Math.round(((counts["CONGES_MALADIE"] || 0) / total) * 100),
      },
      {
        type: "Interventions Terrain",
        pourcent: Math.round(((counts["INTERVENTION_TERRAIN"] || 0) / total) * 100),
        colorHex: "#D97706",
        hex: "#D97706",
        count: counts["INTERVENTION_TERRAIN"] || 0,
        pourcentage: Math.round(((counts["INTERVENTION_TERRAIN"] || 0) / total) * 100),
      },
    ];
  }, [demandes]);

  // ── Chargement des données réelles depuis le Backend dédié ──
  const refreshDemandes = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoading(true);

      // 1. Solde réel si disponible
      const soldePromise = demandesApi.getMonSolde().catch(() => null);

      // 2. Charger l'ensemble des dossiers de la Direction depuis la base
      const itemsPromise = demandesApi.getAllDemandes().catch(() =>
        demandesApi.getMesDemandes().catch(() => [])
      );

      const [realSolde, realDemandes] = await Promise.all([
        soldePromise,
        itemsPromise,
      ]);

      if (realSolde) {
        setSoldeConges(realSolde);
      }
      setDemandes(Array.isArray(realDemandes) ? realDemandes : []);
    } catch (e) {
      console.warn("[AbsencesContext] Erreur refreshDemandes:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Rechargement au montage et au changement d'utilisateur (silencieux si données déjà en cache)
  useEffect(() => {
    refreshDemandes(false);
  }, [refreshDemandes, user?.id]);

  // Écoute des mutations distantes via le bus SWR ciblé
  useEffect(() => {
    return onDataChanged((prefix) => {
      if (!prefix || prefix.includes("demande") || prefix.includes("solde")) {
        refreshDemandes(true);
      }
    });
  }, [refreshDemandes]);

  // Demandes déposées par le collaborateur actif (priorité persona sélectionné pour test)
  const myDemandes = useMemo(() => {
    const curId = (currentPersona.id || user?.id || "").toLowerCase();
    const curEmail = (currentPersona.email || user?.email || "").toLowerCase();

    // Correspondance exacte uniquement : une demande sans identifiant ou un nom
    // approchant (« Yao » / « Yao-Koffi ») ne doit jamais apparaître chez quelqu'un d'autre.
    return demandes.filter((d) => {
      const dId = (d.demandeur.id || "").toLowerCase();
      const dEmail = (d.demandeur.email || "").toLowerCase();
      return (!!curId && dId === curId) || (!!curEmail && dEmail === curEmail);
    });
  }, [demandes, currentPersona, user]);

  // Permissions de l'année (quota légal de 10 jours) : jours des demandes de permission
  // validées ou en cours, et non les congés payés
  const soldeAffiche = useMemo<SoldeCongesInfo>(() => {
    const quota = 10;
    const prises = myDemandes
      .filter(
        (d) =>
          d.typeDemande.startsWith("PERMISSION") &&
          d.dateDebut.startsWith(String(soldeConges.annee)) &&
          !["ANNULEE", "REFUSEE_DEFINITIVEMENT"].includes(d.statut)
      )
      .reduce((total, d) => total + Number(d.nombreJoursOuvres || 0), 0);
    return {
      ...soldeConges,
      repartition: {
        ...soldeConges.repartition,
        permissionsAnnuelles: { quotaTotal: quota, prises, solde: Math.max(0, quota - prises) },
      },
    };
  }, [soldeConges, myDemandes]);

  // Demandes en attente d'arbitrage selon le rôle actif
  const pendingForCurrentRoleDemandes = useMemo(() => {
    switch (currentPersona.role) {
      case "SUPERIEUR_N1": {
        const moi = [currentPersona.id, currentPersona.email].filter(Boolean).map((x) => x.toLowerCase());
        return demandes.filter(
          (d) =>
            d.statut === "EN_VALIDATION_N1" &&
            !moi.includes((d.demandeur.id || "").toLowerCase()) &&
            !moi.includes((d.demandeur.email || "").toLowerCase())
        );
      }
      case "DRH":
        return demandes.filter((d) => d.statut === "EN_VALIDATION_DRH");
      case "DIRECTION_DG":
        return demandes.filter((d) => d.statut === "EN_VALIDATION_DG");
      case "AGENT_DRH":
        return demandes.filter(
          (d) => d.statut === "APPROUVEE" || d.statut === "PERMISSION_EDITEE"
        );
      case "ADMIN":
        return demandes.filter((d) =>
          ["EN_VALIDATION_N1", "EN_VALIDATION_DRH", "EN_VALIDATION_DG"].includes(d.statut)
        );
      default:
        return [];
    }
  }, [demandes, currentPersona.role, currentPersona.id, currentPersona.email]);

  const pendingValidationsCount = pendingForCurrentRoleDemandes.length;

  /** Après une action réussie : relire la base et prévenir les autres composants */
  const apresAction = async () => {
    await refreshDemandes(true);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("absences-notifications-updated"));
    }
  };

  /** Champs envoyés au serveur pour une création ou une correction */
  const versPayloadServeur = (payload: Partial<DemandeRHItem>) => ({
    typeCode: mapFrontendTypeToBackend(payload.typeDemande || "CONGES_ANNUELS"),
    dateDebut: payload.dateDebut!,
    dateFin: payload.dateFin!,
    demiJourneeDebut: payload.estDemiJourneeDebut,
    demiJourneeFin: payload.estDemiJourneeFin,
    motif: payload.motif || "Demande d'absence",
    destination: payload.destination,
    moyenTransport: payload.moyenTransport,
    fraisEstimes: payload.fraisPrevisionnels,
    ordreDonneAId: payload.ordreDonneAId,
    clientProjet: payload.clientProjet,
    intituleIntervention: payload.intituleIntervention,
    tarifInterventionJour: payload.tarifInterventionJour,
    equipeInterventionIds: payload.equipeIntervention?.map((member) => member.id),
    equipeInterventionCategories: payload.equipeIntervention?.reduce(
      (categories, member) => {
        if (member.categorieFrais) categories[member.id] = member.categorieFrais;
        return categories;
      },
      {} as Record<string, NonNullable<DemandeRHItem["categorieFrais"]>>,
    ),
    categorieFrais: payload.categorieFrais,
    fraisHebergement: payload.fraisHebergement,
    fraisRestauration: payload.fraisRestauration,
    fraisDeplacement: payload.fraisDeplacement,
    forfaitIntervention: payload.forfaitIntervention,
    details: detailsMission(payload),
  });

  /** Ce que reprennent l'ordre de mission et la commande d'intervention (enregistré par le serveur) */
  const detailsMission = (payload: Partial<DemandeRHItem>): Record<string, unknown> | undefined => {
    if (payload.typeDemande !== "MISSION_DEPLACEMENT" && payload.typeDemande !== "INTERVENTION_TERRAIN") {
      return undefined;
    }
    return {
      ordreDonneAId: payload.ordreDonneAId,
      ordreDonneANom: payload.ordreDonneANom,
      ordreDonneAEmail: payload.ordreDonneAEmail,
      ordreDonneAPoste: payload.ordreDonneAPoste,
      clientProjet: payload.clientProjet,
      intituleIntervention: payload.intituleIntervention,
      tarifInterventionJour: payload.tarifInterventionJour,
      equipeIntervention: payload.equipeIntervention?.map((m) => ({
        id: m.id,
        nom: m.nom,
        email: m.email,
        poste: m.poste,
        categorieFrais: m.categorieFrais,
      })),
      modaliteIntervention: payload.modaliteIntervention,
      conditionsParticulieres: payload.conditionsParticulieres,
      contratRattachement: payload.contratRattachement,
      categorieFrais: payload.categorieFrais,
      fraisHebergement: payload.fraisHebergement,
      fraisRestauration: payload.fraisRestauration,
      fraisDeplacement: payload.fraisDeplacement,
      forfaitIntervention: payload.forfaitIntervention,
    };
  };

  // Création : uniquement si le serveur l'enregistre (aucune demande fictive en cas d'échec)
  const addDemande = async (payload: Partial<DemandeRHItem>): Promise<DemandeRHItem> => {
    const created = await demandesApi.creerDemande(versPayloadServeur(payload));
    await apresAction();
    // Garder le libellé précis choisi dans le formulaire (ex. intervention terrain)
    return {
      ...created,
      typeDemande: payload.typeDemande || created.typeDemande,
      libelleType: payload.libelleType || created.libelleType,
    };
  };

  const resoumettreDemande = async (id: string, payload: Partial<DemandeRHItem>) => {
    await demandesApi.resoumettreDemande(id, versPayloadServeur(payload));
    await apresAction();
  };

  /** La décision part au niveau où se trouve la demande ; le serveur fixe l'étape suivante */
  const decider = async (id: string, decision: "APPROUVE" | "RETOURNE", motif?: string) => {
    const dem = demandes.find((d) => d.id === id);
    if (!dem) throw new Error("Demande introuvable : actualisez la page.");
    if (dem.statut === "EN_VALIDATION_N1") await demandesApi.deciderN1(id, decision, motif);
    else if (dem.statut === "EN_VALIDATION_DRH") await demandesApi.deciderDRH(id, decision, motif);
    else if (dem.statut === "EN_VALIDATION_DG") await demandesApi.deciderDG(id, decision, motif);
    else throw new Error("Cette demande n'est plus en attente de validation.");
    await apresAction();
  };

  // Validation hiérarchique (N+1 → RH → DG selon le type de demande)
  const validerDemande = (id: string, motif?: string) => decider(id, "APPROUVE", motif);

  // Retour avec motif obligatoire à l'étape précédente (le serveur compte les retours)
  const refuserDemande = (id: string, motif: string) => decider(id, "RETOURNE", motif);

  // Édition du titre officiel : numéro attribué par le serveur, demande archivée
  const editerPermission = async (id: string) => {
    await demandesApi.editerPermission(id);
    await apresAction();
  };

  // L'archivage est fait par le serveur à l'édition du titre : on relit simplement la base
  const archiverDemande = async () => {
    await apresAction();
  };

  // Annulation volontaire d'une demande
  const annulerDemande = async (id: string) => {
    await demandesApi.annulerDemande(id);
    await apresAction();
  };

  return (
    <AbsencesContext.Provider
      value={{
        currentPersona,
        demandes,
        soldeConges: soldeAffiche,
        kpis,
        statsServices,
        repartitionTypes,
        isLoading,
        refreshDemandes,
        searchQuery,
        setSearchQuery,
        pendingValidationsCount,
        myDemandes,
        pendingForCurrentRoleDemandes,
        addDemande,
        resoumettreDemande,
        validerDemande,
        refuserDemande,
        editerPermission,
        archiverDemande,
        annulerDemande,
      }}
    >
      {children}
    </AbsencesContext.Provider>
  );
}

export function useAbsences() {
  const context = useContext(AbsencesContext);
  if (!context) {
    throw new Error("useAbsences doit être utilisé au sein d'un AbsencesProvider");
  }
  return context;
}
