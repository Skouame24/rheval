// ============================================================
// lib/server/modeDemo.ts — CÔTÉ SERVEUR UNIQUEMENT
// Connexion de DÉMONSTRATION (comptes fictifs) pour les formations
// et le manuel utilisateur.
//
// Triple verrou (voir modeDemoActif) : AUTORISER_CONNEXION_DEMO=true,
// ENVIRONNEMENT=demo, et une instance qui n'utilise NI le portail NI l'API
// de production. Fonctionne sur un serveur (next start) dédié à la démo,
// branché sur une API de démo et une base de démo distinctes.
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
  /** Rôles de l'application Pièces de caisse (DFC, TRESORIER…) */
  rolesCaisse?: string[];
}

/** Adresses de PRODUCTION : une instance qui les utilise n'est jamais en démo */
const PORTAIL_PRODUCTION = "portal.agillycloud.net";
const PORT_API_PRODUCTION = ":3001";

/** true si cette instance est branchée sur le portail ou l'API de production */
function pointeVersProduction(): boolean {
  const portail = process.env.NEXTAUTH_URL ?? "";
  const api = process.env.BACKEND_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "";
  return !api || portail.includes(PORTAIL_PRODUCTION) || new URL(api, "http://x").port === PORT_API_PRODUCTION.slice(1);
}

/**
 * Triple verrou : la démo ne s'active que sur une instance DÉDIÉE
 *   1. AUTORISER_CONNEXION_DEMO=true
 *   2. ENVIRONNEMENT=demo
 *   3. ni le portail de production, ni l'API de production (port 3001) ;
 *      l'API de démo tourne sur un autre port, avec sa propre base.
 */
export function modeDemoActif(): boolean {
  return (
    process.env.AUTORISER_CONNEXION_DEMO === "true" &&
    process.env.ENVIRONNEMENT === "demo" &&
    !pointeVersProduction()
  );
}

export const COMPTES_DEMO: CompteDemo[] = donnees.comptes as CompteDemo[];

export function compteDemo(cle: string): CompteDemo | undefined {
  return COMPTES_DEMO.find((c) => c.cle === cle);
}
