// ============================================================
// features/achats/libelles.ts — vocabulaire, couleurs et formats
// Les mots sont ceux du demandeur, jamais les codes techniques.
// ============================================================

export const LIBELLE_ROLE: Record<string, string> = {
  ACHATS: "Service Achats",
  FINANCE: "Finance",
  RH: "Ressources humaines",
  DG: "Direction générale",
  ADMIN_ACHATS: "Administration",
  AUDITEUR: "Contrôle interne",
};

/** Couleurs de la charte : en attente = orange clair, avancé = gris foncé, remis = vert, à corriger = ambre, rejet = rouge */
const ATTENTE = "bg-orange-50 text-[#C25E00] border-orange-200";
const AVANCE = "bg-slate-800 text-white border-slate-800";
export const STATUT: Record<string, { libelle: string; classe: string }> = {
  BROUILLON: { libelle: "Brouillon", classe: "bg-slate-100 text-slate-600 border-slate-300" },
  SOUMISE: { libelle: "Envoyée", classe: ATTENTE },
  EN_VALIDATION_N1: { libelle: "Chez le responsable", classe: ATTENTE },
  EN_VALIDATION_RH: { libelle: "Vérification RH", classe: ATTENTE },
  EN_CHIFFRAGE: { libelle: "Recherche du prix", classe: ATTENTE },
  EN_VALIDATION_FINANCE: { libelle: "Validation du budget", classe: ATTENTE },
  EN_VALIDATION_DG: { libelle: "Accord de la direction", classe: ATTENTE },
  APPROUVEE: { libelle: "Accordée, à commander", classe: AVANCE },
  COMMANDEE: { libelle: "Commandée", classe: AVANCE },
  RECEPTIONNEE: { libelle: "Arrivée, à remettre", classe: AVANCE },
  LIVREE: { libelle: "Remise, terminée", classe: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  RETOURNEE: { libelle: "À corriger", classe: "bg-amber-50 text-amber-900 border-amber-300" },
  REJETEE: { libelle: "Rejetée", classe: "bg-red-50 text-red-700 border-red-300" },
  ANNULEE: { libelle: "Annulée", classe: "bg-slate-100 text-slate-500 border-slate-300" },
  EXPIREE: { libelle: "Expirée", classe: "bg-red-50 text-red-700 border-red-300" },
};

export const STATUTS_CLOS = ["LIVREE", "REJETEE", "ANNULEE", "EXPIREE"];

export const URGENCES: Array<{ code: "BASSE" | "NORMALE" | "HAUTE" | "CRITIQUE"; libelle: string; aide: string }> = [
  { code: "BASSE", libelle: "Pas pressé", aide: "Dans les prochains mois" },
  { code: "NORMALE", libelle: "Normale", aide: "Dans les prochaines semaines" },
  { code: "HAUTE", libelle: "Urgente", aide: "Le travail est gêné" },
  { code: "CRITIQUE", libelle: "Bloquante", aide: "Le travail est arrêté" },
];
export const LIBELLE_URGENCE: Record<string, string> = Object.fromEntries(URGENCES.map((u) => [u.code, u.libelle]));

export function fcfa(montant: number | null | undefined): string {
  // Espaces insécables : le montant ne se coupe jamais en fin de ligne
  return `${Number(montant ?? 0).toLocaleString("fr-FR").replace(/[\u202f\u00a0 ]/g, "\u00a0")}\u00a0FCFA`;
}

/** Saisie d'un montant : chiffres seuls, groupés par milliers pendant la frappe */
export function formaterSaisieMontant(v: string): string {
  const chiffres = v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13);
  return chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function dateFr(iso: string | null | undefined, avecHeure = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return avecHeure
    ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function dateCourte(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
}

/** « depuis 3 jours », « depuis aujourd'hui » */
export function depuis(iso: string | null | undefined): string {
  if (!iso) return "";
  const jours = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (jours <= 0) return "depuis aujourd'hui";
  if (jours === 1) return "depuis hier";
  return `depuis ${jours} jours`;
}

export function aujourdhuiIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Libellé d'une action du journal, dans les mots du métier */
export const LIBELLE_ACTION: Record<string, string> = {
  creer: "Brouillon créé",
  soumettre: "Demande envoyée",
  resoumettre: "Demande corrigée et renvoyée",
  annuler: "Demande annulée",
  "valide.n1": "Besoin confirmé par le responsable",
  "retour.n1": "Renvoyée par le responsable",
  "rejet.n1": "Refusée par le responsable",
  "valide.rh": "Validée par les RH",
  "retour.rh": "Renvoyée par les RH",
  "rejet.rh": "Rejetée par les RH",
  "valide.dg": "Validée par la Direction générale",
  "retour.dg": "Renvoyée par la Direction générale",
  "rejet.dg": "Rejetée par la Direction générale",
  chiffrer: "Prix saisi par le service Achats",
  engager: "Budget validé et engagé par la Finance",
  "retour.finance.achats": "Prix à revoir (Finance → Achats)",
  "retour.finance.demandeur": "Besoin à revoir (Finance → demandeur)",
  "rejet.finance": "Rejetée par la Finance",
  "revoir-chiffrage": "Chiffrage revu par le service Achats",
  "emettre-bc": "Bon de commande émis",
  receptionner: "Matériel reçu et contrôlé",
  remettre: "Matériel remis",
};
