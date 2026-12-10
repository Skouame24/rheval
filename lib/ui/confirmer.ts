// ============================================================
// lib/ui/confirmer.ts — confirmations et motifs, sans fenêtre du navigateur
// Remplace confirm() et prompt(). Utilisable partout, sans contexte :
//
//   if (!(await confirmer({ titre: "Signer mon évaluation ?", libelleConfirmer: "Signer" }))) return;
//
//   const motif = await demanderMotif({ titre: "Contester l'évaluation", libelle: "Motif", min: 10 });
//   if (motif === null) return; // annulé
//
// Avec `action`, la fenêtre reste ouverte pendant l'envoi (bouton en chargement),
// affiche l'erreur du serveur sans se fermer, et ne se ferme qu'en cas de succès.
// L'affichage est assuré par <Confirmateur />, monté dans le layout racine.
// ============================================================

export const EVENEMENT_CONFIRMATION = "agilly-confirmation";

export interface OptionsConfirmation {
  titre: string;
  /** Phrase d'explication sous le titre */
  message?: string;
  /** Récapitulatif : ce qui va se passer, ce qui ne sera plus modifiable */
  points?: string[];
  /** Verbe précis (« Signer mon évaluation », « Clôturer la campagne ») — jamais « OK » */
  libelleConfirmer: string;
  libelleAnnuler?: string;
  /** « danger » pour une action destructrice ou définitive */
  ton?: "normal" | "danger";
  /** Confirmation renforcée : case à cocher obligatoire avant d'activer le bouton */
  attestation?: string;
  /** Action exécutée dans la fenêtre (chargement + erreur affichés dedans) */
  action?: (motif?: string) => Promise<unknown>;
}

export interface OptionsMotif extends Omit<OptionsConfirmation, "action"> {
  /** Libellé du champ de saisie */
  libelle: string;
  placeholder?: string;
  /** Longueur minimale du motif (10 par défaut) */
  min?: number;
  /** Motif facultatif (observation libre) */
  facultatif?: boolean;
  /** Valeur de départ */
  valeur?: string;
  action?: (motif: string) => Promise<unknown>;
}

export interface DemandeConfirmation {
  id: number;
  options: OptionsConfirmation & Partial<Pick<OptionsMotif, "libelle" | "placeholder" | "min" | "facultatif" | "valeur">>;
  avecMotif: boolean;
  repondre: (resultat: { ok: boolean; motif?: string }) => void;
}

let compteur = 0;

function ouvrir(options: DemandeConfirmation["options"], avecMotif: boolean) {
  return new Promise<{ ok: boolean; motif?: string }>((resolve) => {
    if (typeof window === "undefined") return resolve({ ok: false });
    const detail: DemandeConfirmation = { id: ++compteur, options, avecMotif, repondre: resolve };
    window.dispatchEvent(new CustomEvent<DemandeConfirmation>(EVENEMENT_CONFIRMATION, { detail }));
  });
}

/** Demande une confirmation. Renvoie true si la personne confirme (et si `action` a réussi). */
export async function confirmer(options: OptionsConfirmation): Promise<boolean> {
  return (await ouvrir(options, false)).ok;
}

/** Demande un motif. Renvoie le texte saisi, ou null si la personne annule. */
export async function demanderMotif(options: OptionsMotif): Promise<string | null> {
  const r = await ouvrir(options as DemandeConfirmation["options"], true);
  return r.ok ? (r.motif ?? "") : null;
}
