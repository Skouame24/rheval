// ============================================================
// lib/server/modeDemo.ts — CÔTÉ SERVEUR UNIQUEMENT
// Connexion de DÉMONSTRATION (comptes fictifs) pour les formations
// et le manuel utilisateur.
//
// Double verrou :
//   1. AUTORISER_CONNEXION_DEMO=true doit être défini explicitement ;
//   2. jamais en production (NODE_ENV=production → toujours désactivé,
//      même si la variable est présente).
// À utiliser uniquement avec une base de données de démonstration.
// ============================================================

import donnees from "./comptes-demo.json";

export interface CompteDemo {
  cle: string;
  id: string;
  prenom: string;
  nom: string;
  email: string;
  poste: string;
  departement: string;
  role: string;
  isCodir: boolean;
  managerCle: string | null;
  matricule: string;
  telephone: string;
  anniversaire: [number, number];
}

export function modeDemoActif(): boolean {
  return process.env.AUTORISER_CONNEXION_DEMO === "true" && process.env.NODE_ENV !== "production";
}

export const COMPTES_DEMO: CompteDemo[] = donnees.comptes as CompteDemo[];

export function compteDemo(cle: string): CompteDemo | undefined {
  return COMPTES_DEMO.find((c) => c.cle === cle);
}
