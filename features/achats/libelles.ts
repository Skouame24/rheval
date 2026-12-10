// ============================================================
// features/achats/libelles.ts — vocabulaire affiché à l'écran
// ============================================================

export const LIBELLE_ROLE: Record<string, string> = {
  ACHATS: "Achats",
  FINANCE: "Finance",
  RH: "Ressources humaines",
  DG: "Direction générale",
  ADMIN_ACHATS: "Administration",
  AUDITEUR: "Contrôle interne",
};

/** Statuts d'une demande, dans les mots du demandeur */
export const LIBELLE_STATUT: Record<string, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "Envoyée",
  EN_VALIDATION_N1: "Validation N+1",
  EN_VALIDATION_RH: "Validation RH",
  EN_CHIFFRAGE: "Chiffrage Achats",
  EN_VALIDATION_FINANCE: "Validation Finance",
  EN_VALIDATION_DG: "Validation Direction générale",
  APPROUVEE: "Budget validé",
  COMMANDEE: "Commandée",
  RECEPTIONNEE: "Reçue",
  LIVREE: "Remise",
  RETOURNEE: "À corriger",
  REJETEE: "Rejetée",
  ANNULEE: "Annulée",
  EXPIREE: "Expirée",
};
