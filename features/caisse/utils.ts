// ============================================================
// features/caisse/utils.ts — libellés, couleurs et formats
// ============================================================

export const LIBELLE_TYPE: Record<string, string> = {
  AVANCE: "Avance de caisse",
  DEPENSE: "Dépense de caisse",
  REMBOURSEMENT: "Remboursement de frais",
};

export const LIBELLE_ROLE: Record<string, string> = {
  SUPERIEUR: "Supérieur hiérarchique",
  TRESORIER: "Trésorerie",
  DFC: "DFC",
  DG: "Direction Générale",
  CAISSIER: "Caissier",
  COMPTABLE: "Comptable",
  ADMIN_CAISSE: "Administrateur caisse",
  AUDITEUR: "Auditeur",
};

export const STATUT: Record<string, { libelle: string; classe: string }> = {
  BROUILLON: { libelle: "Brouillon", classe: "bg-slate-100 text-slate-700 border-slate-300" },
  EN_VALIDATION_SUPERIEUR: { libelle: "Chez le supérieur", classe: "bg-amber-50 text-amber-800 border-amber-300" },
  EN_VALIDATION_TRESORERIE: { libelle: "À la Trésorerie", classe: "bg-amber-50 text-amber-800 border-amber-300" },
  EN_VALIDATION_DFC: { libelle: "À la DFC", classe: "bg-amber-50 text-amber-800 border-amber-300" },
  EN_VALIDATION_DG: { libelle: "À la Direction Générale", classe: "bg-amber-50 text-amber-800 border-amber-300" },
  RETOURNEE: { libelle: "Retournée au demandeur", classe: "bg-red-50 text-red-700 border-red-300" },
  APPROUVEE: { libelle: "Approuvée · pièce à éditer", classe: "bg-blue-50 text-blue-800 border-blue-300" },
  PIECE_EDITEE: { libelle: "Pièce éditée · à décaisser", classe: "bg-blue-50 text-blue-800 border-blue-300" },
  FONDS_DECAISSES: { libelle: "Décaissée · bon à archiver", classe: "bg-indigo-50 text-indigo-800 border-indigo-300" },
  BON_ARCHIVE: { libelle: "Bon archivé · à comptabiliser", classe: "bg-indigo-50 text-indigo-800 border-indigo-300" },
  COMPTABILISEE: { libelle: "Comptabilisée · close", classe: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  ANNULEE: { libelle: "Annulée", classe: "bg-slate-100 text-slate-500 border-slate-300" },
};

export function fcfa(montant: number | null | undefined): string {
  return `${Number(montant ?? 0).toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA`;
}

export function dateFr(iso: string | null | undefined, avecHeure = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return avecHeure
    ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Montant en lettres (pièce de caisse) — FCFA entiers */
export function montantEnLettres(n: number): string {
  const unites = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
  const dizaines = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
  const moinsDeCent = (x: number): string => {
    if (x <= 16) return unites[x];
    if (x < 20) return `dix-${unites[x - 10]}`;
    const d = Math.floor(x / 10);
    let u = x % 10;
    if (d === 7 || d === 9) u += 10;
    const base = dizaines[d];
    if (u === 0) return d === 8 ? "quatre-vingts" : base;
    if ((u === 1 || u === 11) && d < 8) return `${base} et ${unites[u]}`;
    return `${base}-${u < 17 ? unites[u] : `dix-${unites[u - 10]}`}`;
  };
  const moinsDeMille = (x: number): string => {
    const c = Math.floor(x / 100);
    const r = x % 100;
    const centaine = c === 0 ? "" : c === 1 ? "cent" : `${unites[c]} cent${r === 0 ? "s" : ""}`;
    return [centaine, r ? moinsDeCent(r) : ""].filter(Boolean).join(" ");
  };
  if (n === 0) return "zéro";
  const parties: string[] = [];
  const milliards = Math.floor(n / 1e9);
  const millions = Math.floor((n % 1e9) / 1e6);
  const milliers = Math.floor((n % 1e6) / 1e3);
  const reste = n % 1e3;
  if (milliards) parties.push(`${moinsDeMille(milliards)} milliard${milliards > 1 ? "s" : ""}`);
  if (millions) parties.push(`${moinsDeMille(millions)} million${millions > 1 ? "s" : ""}`);
  if (milliers) parties.push(milliers === 1 ? "mille" : `${moinsDeMille(milliers).replace(/(cent|vingt)s$/, "$1")} mille`);
  if (reste) parties.push(moinsDeMille(reste));
  return parties.join(" ");
}

export const ACTIONS_EN_ATTENTE = ["decider", "editerPiece", "decaisser", "archiverBon", "comptabiliser"];

// ── Langage clair : une phrase pour dire où en est le dossier ──

interface DossierResume {
  statut: string;
  type: string;
  superieurNom?: string | null;
  demandeurId?: string;
  etape?: { role: string } | null;
  circuit?: { roleAval?: string } | null;
}

const QUI: Record<string, string> = {
  TRESORIER: "la Trésorerie",
  DFC: "la Direction Financière (DFC)",
  DG: "la Direction Générale",
};

/** Où en est le dossier, dit simplement. `moi` = l'utilisateur qui regarde. */
export function phraseStatut(d: DossierResume, moi?: string): string {
  const pourMoi = !!moi && d.demandeurId === moi;
  const caisse = d.circuit?.roleAval === "COMPTABLE" ? "la comptabilité" : "la caisse";
  switch (d.statut) {
    case "BROUILLON":
      return pourMoi ? "Brouillon : votre demande n'est pas encore envoyée." : "Brouillon, pas encore envoyé.";
    case "RETOURNEE":
      return pourMoi ? "Renvoyée : corrigez-la puis renvoyez-la." : "Renvoyée au demandeur pour correction.";
    case "APPROUVEE":
      return `Accordée. ${caisse.charAt(0).toUpperCase()}${caisse.slice(1)} prépare la pièce de caisse.`;
    case "PIECE_EDITEE":
      return pourMoi ? "Prête : passez à la caisse retirer l'argent." : "Pièce prête : l'argent peut être remis.";
    case "FONDS_DECAISSES":
      return "Argent remis. Le bon signé doit être scanné et archivé.";
    case "BON_ARCHIVE":
      return "Bon archivé. En attente de comptabilisation.";
    case "COMPTABILISEE":
      return "Terminé : dossier comptabilisé et archivé.";
    case "ANNULEE":
      return "Demande annulée.";
  }
  if (d.statut.startsWith("EN_VALIDATION")) {
    const role = d.etape?.role ?? "";
    const qui = role === "SUPERIEUR" ? (d.superieurNom ? `${d.superieurNom} (responsable)` : "le responsable") : QUI[role] ?? "le valideur";
    return `En attente de la validation de ${qui}.`;
  }
  return d.statut;
}

/** Ce que l'utilisateur doit faire sur un dossier de sa liste « À faire » */
export function actionAttendue(statut: string): { cle: string; libelle: string } {
  if (statut.startsWith("EN_VALIDATION")) return { cle: "decider", libelle: "Valider ou refuser" };
  if (statut === "APPROUVEE") return { cle: "editerPiece", libelle: "Éditer la pièce de caisse" };
  if (statut === "PIECE_EDITEE") return { cle: "decaisser", libelle: "Remettre l'argent" };
  if (statut === "FONDS_DECAISSES") return { cle: "archiverBon", libelle: "Joindre le bon signé" };
  if (statut === "BON_ARCHIVE") return { cle: "comptabiliser", libelle: "Comptabiliser" };
  return { cle: "voir", libelle: "Ouvrir" };
}

export const EXPLICATION_TYPE: Record<string, string> = {
  AVANCE: "Vous avez besoin d'argent avant d'engager une dépense (achat, déplacement…).",
  DEPENSE: "Vous avez une facture ou un reçu à faire payer par la caisse.",
  REMBOURSEMENT: "Vous avez payé vous-même une dépense professionnelle : la caisse vous rembourse sur justificatif.",
};

/** Types pour lesquels la facture ou le reçu est exigé dès la demande */
export const JUSTIFICATIF_OBLIGATOIRE = ["DEPENSE", "REMBOURSEMENT"];

/** Dossiers terminés : réglés et comptabilisés, ou annulés. Ils quittent « Mes demandes » pour l'historique. */
export const STATUTS_CLOS = ["COMPTABILISEE", "ANNULEE"];
