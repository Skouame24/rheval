// ============================================================
// lib/api/achats.api.ts — application Demandes d'achat
// Toutes les autorisations sont vérifiées par l'API ; les rôles
// renvoyés ici ne servent qu'à choisir ce que le menu affiche.
// ============================================================

import { client } from "./client";

export type RoleAchats = "ACHATS" | "FINANCE" | "RH" | "DG" | "ADMIN_ACHATS" | "AUDITEUR";

export interface ProfilAchats {
  id: string;
  nom: string | null;
  departement: string | null;
  poste: string | null;
  roles: RoleAchats[];
  /** N+1 lu dans l'annuaire : c'est lui qui validera le besoin */
  superieur: { id: string; nom: string | null } | null;
  /** A une équipe : valide les besoins de ses collaborateurs */
  estResponsable: boolean;
}

export interface CategorieArticle {
  id: string;
  code: string;
  libelle: string;
  validationRhRequise: boolean;
}

const B = "/achats";

export const achatsApi = {
  moi: () => client.get<ProfilAchats>(`${B}/moi`, { bypassCache: true }),
  categories: () => client.get<CategorieArticle[]>(`${B}/categories`),
};
