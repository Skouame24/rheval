// ============================================================
// features/auth/data/comptesDemo.ts
// Libellés des comptes fictifs proposés en mode démonstration.
// Le serveur fait foi (lib/server/modeDemo.ts) : sans mode démo actif,
// la connexion « demo » n'existe pas et ces libellés ne servent à rien.
// ============================================================

export const COMPTES_DEMO = [
  { cle: "salarie", libelle: "Salariée — Aminata DIALLO" },
  { cle: "salarie2", libelle: "Salarié — Yannick ASSI" },
  { cle: "responsable", libelle: "Responsable (N+1) — Koffi BROU" },
  { cle: "directeur", libelle: "Directeur (N+2) — Serge AKA" },
  { cle: "rh", libelle: "Chargée RH — Fatim KONATÉ" },
  { cle: "drh", libelle: "DRH — Mariam TOURÉ" },
  { cle: "dg", libelle: "Directeur Général — Paul-Henri N'GUESSAN" },
  { cle: "admin", libelle: "Administrateur — Ibrahim SANGARÉ" },
  { cle: "dfc", libelle: "DFC — Awa BAKAYOKO" },
  { cle: "tresorier", libelle: "Trésorier — Jean-Marc KOUASSI" },
  { cle: "caissier", libelle: "Caissière — Salimata OUATTARA" },
  { cle: "comptable", libelle: "Comptable — Hervé YAPI" },
] as const;
