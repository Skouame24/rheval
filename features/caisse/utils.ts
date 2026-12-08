// ============================================================
// features/caisse/utils.ts — libellés, couleurs et formats
// ============================================================

export const LIBELLE_TYPE: Record<string, string> = {
  AVANCE: "Avance de caisse",
  DEPENSE: "Dépense de caisse",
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
