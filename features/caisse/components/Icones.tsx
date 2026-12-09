// ============================================================
// features/caisse/components/Icones.tsx — pictogrammes de l'application
// ============================================================

import React from "react";

type P = { taille?: number; className?: string };
const base = (taille: number, className?: string) => ({
  width: taille,
  height: taille,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
});

export const IconeAccueil = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
);
export const IconeDossiers = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
);
export const IconeAFaire = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
);
export const IconeCaisse = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><rect x="2" y="6" width="20" height="14" /><path d="M2 10h20" /><path d="M6 15h4" /><path d="M7 6V3h10v3" /></svg>
);
export const IconeReglages = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>
);
/** Facture / reçu : dépense de caisse */
export const IconeFacture = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z" /><line x1="8" y1="8" x2="16" y2="8" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="8" y1="16" x2="12" y2="16" /></svg>
);
/** Billets : avance de caisse */
export const IconeBillets = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><rect x="2" y="6" width="20" height="12" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></svg>
);
export const IconeCloche = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
);
export const IconeValidation = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><polyline points="16 11 18 13 22 9" /></svg>
);
export const IconeRetrait = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M12 2v14" /><polyline points="7 11 12 16 17 11" /><rect x="3" y="18" width="18" height="4" /></svg>
);
export const IconeArchive = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><rect x="2" y="3" width="20" height="5" /><path d="M4 8v13h16V8" /><line x1="10" y1="12" x2="14" y2="12" /></svg>
);
export const IconeFleche = ({ taille = 14, className }: P) => (
  <svg {...base(taille, className)}><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
);
export const IconeAttention = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
);
/** Flèche retour + billet : remboursement de frais */
export const IconeRemboursement = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M3 7h13a5 5 0 0 1 0 10H8" /><polyline points="7 3 3 7 7 11" /><path d="M8 13l-3 4 3 4" /></svg>
);
export const IconeHistorique = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><path d="M3 12a9 9 0 1 0 3-6.7" /><polyline points="3 3 3 8 8 8" /><polyline points="12 7 12 12 15 14" /></svg>
);
export const IconeRecherche = ({ taille = 18, className }: P) => (
  <svg {...base(taille, className)}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
);
