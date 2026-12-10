// ============================================================
// lib/ui/toast.ts — notifications à l'écran (toasts)
// Remplace les alert() du navigateur. Utilisable partout, sans contexte :
//   toast.succes("Demande transmise.")
//   toast.depuisErreur(err, "La demande n'a pas pu être envoyée.")
// Les toasts sont affichés par <Toaster />, monté dans le layout racine.
// ============================================================

export type GenreToast = "succes" | "erreur" | "attention" | "info";

export interface ToastMessage {
  id: number;
  genre: GenreToast;
  titre?: string;
  message: string;
  /** Bouton dans le toast (ex. « Annuler » après une suppression) */
  action?: { libelle: string; onClick: () => void };
}

export const EVENEMENT_TOAST = "agilly-toast";

let compteur = 0;

function emettre(genre: GenreToast, message: string, titre?: string, action?: ToastMessage["action"]) {
  if (typeof window === "undefined") return;
  const detail: ToastMessage = { id: ++compteur, genre, titre, message, action };
  window.dispatchEvent(new CustomEvent<ToastMessage>(EVENEMENT_TOAST, { detail }));
}

/**
 * Message lisible à partir d'une erreur : les messages techniques
 * (« Internal server error », coupure réseau, session expirée) sont traduits
 * en phrases compréhensibles ; les messages métier du serveur sont gardés.
 */
export function messageErreur(err: unknown, defaut: string): string {
  const statut =
    err && typeof err === "object" && "statusCode" in err ? Number((err as { statusCode: unknown }).statusCode) : NaN;
  const brut = err instanceof Error ? err.message.trim() : "";

  if (statut === 401) return "Votre session a expiré. Rechargez la page pour vous reconnecter.";
  if (statut === 403) return brut && !/^forbidden/i.test(brut) ? brut : "Vous n'avez pas les droits pour cette action.";
  if (statut >= 500 || /internal server error|erreur 5\d\d/i.test(brut)) {
    return `${defaut} Le serveur a rencontré un problème : réessayez dans un instant ; si cela persiste, prévenez le support.`;
  }
  if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(brut)) {
    return `${defaut} Le serveur est injoignable : vérifiez votre connexion puis réessayez.`;
  }
  return brut || defaut;
}

export const toast = {
  succes: (message: string, titre?: string) => emettre("succes", message, titre),
  erreur: (message: string, titre?: string) => emettre("erreur", message, titre),
  attention: (message: string, titre?: string) => emettre("attention", message, titre),
  info: (message: string, titre?: string) => emettre("info", message, titre),
  /** Succès réversible : le toast propose de défaire l'action (ex. « Annuler ») */
  avecAction: (message: string, libelle: string, onClick: () => void, titre?: string) =>
    emettre("succes", message, titre, { libelle, onClick }),
  /** Erreur d'un appel serveur, traduite en message lisible */
  depuisErreur: (err: unknown, defaut: string, titre?: string) => emettre("erreur", messageErreur(err, defaut), titre),
};
