// ============================================================
// lib/utils/accesPages.ts
// Qui peut ouvrir quelle page de l'espace Performances.
// Mêmes règles que la barre latérale : une page absente du menu
// d'un utilisateur ne s'ouvre pas non plus en tapant son adresse.
// Le PDG a tous les droits. Les données restent protégées par l'API.
// ============================================================

export interface RegleAcces {
  /** Rôles autorisés */
  roles: string[];
  /** Autorise aussi toute personne qui encadre au moins un collaborateur */
  equipe?: boolean;
}

/** Du préfixe le plus précis au plus général */
const REGLES: Array<[string, RegleAcces]> = [
  ["/dashboard/mon-equipe", { roles: ["N2"], equipe: true }],
  ["/dashboard/pilotage-rh", { roles: ["RH", "DRH"] }],
  ["/dashboard/personnel", { roles: ["RH", "DRH"] }],
  ["/dashboard/admin", { roles: ["ADMIN"] }],
];

/** Règle applicable à une adresse, ou null si la page est ouverte à tous les connectés */
export function regleAcces(chemin: string): RegleAcces | null {
  for (const [prefixe, regle] of REGLES) {
    if (chemin === prefixe || chemin.startsWith(prefixe + "/")) return regle;
  }
  return null;
}
