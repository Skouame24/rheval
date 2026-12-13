// ============================================================
// lib/api/achats.api.ts — application Demandes d'achat
// Toutes les autorisations sont vérifiées par l'API ; `actions`
// (renvoyé avec chaque demande) dit quels boutons afficher.
// ============================================================

import { client } from "./client";

export type RoleAchats = "ACHATS" | "FINANCE" | "RH" | "DG" | "ADMIN_ACHATS" | "AUDITEUR";
export type Urgence = "BASSE" | "NORMALE" | "HAUTE" | "CRITIQUE";
export type EtatEtape = "FAITE" | "EN_COURS" | "A_VENIR" | "NON_REQUISE";
export type ActionAchats =
  | "modifier"
  | "soumettre"
  | "annuler"
  | "decider"
  | "chiffrer"
  | "deciderFinance"
  | "emettreBc"
  | "revoirChiffrage"
  | "receptionner"
  | "remettre";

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

export interface EtapeSuivi {
  cle: string;
  role: string | null;
  libelle: string;
  etat: EtatEtape;
  acteurNom: string | null;
  date: string | null;
}

export interface DemandeAchat {
  id: string;
  numero: string | null;
  statut: string;
  objet: string;
  urgence: Urgence;
  demandeurId: string;
  demandeurNom: string | null;
  beneficiaireId: string;
  beneficiaireNom: string | null;
  superieurNom: string | null;
  departement: string | null;
  dateSouhaitee: string | null;
  montantRetenu: number | null;
  montantFige: number | null;
  soumiseLe: string | null;
  clotureeLe: string | null;
  createdAt: string;
  updatedAt: string;
  prochainActeur: string | null;
  suivi: EtapeSuivi[];
  actions: ActionAchats[];
}

export interface PieceAchat {
  id: string;
  type: "DEVIS" | "BON_COMMANDE" | "BON_LIVRAISON" | "PV_REMISE" | "AUTRE";
  nomFichier: string;
  mimeType: string;
  tailleOctets: number;
  hashSha256: string;
  chiffrageId: string | null;
  deposeParNom: string | null;
  createdAt: string;
}

export interface Chiffrage {
  id: string;
  montantTtc: number;
  fournisseurRetenu: string;
  acheteurNom: string | null;
  commentaire: string | null;
  alternativeProposee: boolean;
  actif: boolean;
  createdAt: string;
}

export interface DetailDemandeAchat extends DemandeAchat {
  justification: string;
  lignes: Array<{ id: string; categorie: CategorieArticle; designation: string; quantite: number; specifications: string | null }>;
  rhRequise: boolean;
  motifEnCours: { motif: string | null; par: string | null; role: string; date: string; decision: "RETOUR" | "REJET" | "VALIDE" } | null;
  historique: Array<{ id: string; de: string | null; vers: string; action: string; acteurNom: string | null; date: string; motif: string | null; decision: string | null }>;
  chiffrage: Chiffrage | null;
  chiffragesPrecedents: Chiffrage[];
  engagement: { id: string; montant: number; financeNom: string | null; createdAt: string; ligne: { id: string; code: string; libelle: string; exercice: number } } | null;
  bonCommande: { id: string; numero: string; montant: number; fournisseur: string; emisParNom: string | null; createdAt: string } | null;
  receptions: Array<{ id: string; dateReception: string; conformite: "CONFORME" | "NON_CONFORME" | "PARTIELLE"; commentaire: string | null; receptionneParNom: string | null; createdAt: string }>;
  remise: { id: string; dateRemise: string; beneficiaireNom: string | null; remisParNom: string | null; createdAt: string } | null;
  pieces: PieceAchat[];
}

export interface LigneBudgetaire {
  id: string;
  code: string;
  libelle: string;
  exercice: number;
  departement: string | null;
  dotation: number;
  consomme: number;
  disponible: number;
  actif: boolean;
}

export interface SaisieDemandeAchat {
  beneficiaireId?: string;
  justification: string;
  urgence: Urgence;
  dateSouhaitee?: string | null;
  lignes: Array<{ categorieId: string; designation: string; quantite: number; specifications?: string }>;
}

export interface PersonneAnnuaire {
  id_microsoft: string;
  nom: string;
  email: string;
  poste: string | null;
  departement?: string | null;
}

export interface Habilitation {
  id: string;
  userId: string;
  userNom: string | null;
  role: RoleAchats;
  createdAt: string;
}

export interface ReglagesAchats {
  categories: Array<CategorieArticle & { actif: boolean; ordre: number }>;
  parametres: Array<{ cle: string; valeur: unknown; description: string; updatedAt: string }>;
  circuit: { id: string; version: number; etapes: Array<{ id: string; ordre: number; code: string; role: string; conditionRh: boolean; seuilMin: number | null; delaiRelanceHeures: number | null }> } | null;
}

export interface EntreeJournalAchats {
  id: string;
  acteurNom: string | null;
  action: string;
  objet: string;
  objetId: string | null;
  ip: string | null;
  avant: unknown;
  apres: unknown;
  createdAt: string;
}

const B = "/achats";
const enc = encodeURIComponent;

/** Envoi multipart (fichiers + champs) : passe par le proxy, qui ajoute l'identité vérifiée */
async function envoyerFormulaire<T>(chemin: string, champs: Record<string, string>, fichiers: Array<[string, File]>): Promise<T> {
  const formulaire = new FormData();
  for (const [k, v] of Object.entries(champs)) formulaire.append(k, v);
  for (const [k, f] of fichiers) formulaire.append(k, f, f.name);
  const res = await fetch(`/api/proxy${chemin}`, { method: "POST", body: formulaire });
  const corps = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error((typeof corps?.message === "string" && corps.message) || "L'envoi n'a pas abouti. Réessayez.") as Error & { statusCode?: number };
    err.statusCode = res.status;
    throw err;
  }
  client.clearCache();
  return corps as T;
}

type Resultat = { id: string; statut: string };

export const achatsApi = {
  moi: () => client.get<ProfilAchats>(`${B}/moi`, { bypassCache: true }),
  categories: () => client.get<CategorieArticle[]>(`${B}/categories`, { bypassCache: true }),
  annuaire: (q: string) => client.get<PersonneAnnuaire[]>(`${B}/annuaire?q=${enc(q)}`, { bypassCache: true }),

  lister: (vue: "mes" | "a-traiter" | "achats" | "finance" | "toutes" | "traitees") => client.get<DemandeAchat[]>(`${B}/demandes?vue=${vue}`, { bypassCache: true }),
  detail: (id: string) => client.get<DetailDemandeAchat>(`${B}/demandes/${enc(id)}`, { bypassCache: true }),
  creer: (d: SaisieDemandeAchat) => client.post<{ id: string }>(`${B}/demandes`, d),
  modifier: (id: string, d: SaisieDemandeAchat) => client.put<{ id: string }>(`${B}/demandes/${enc(id)}`, d),
  soumettre: (id: string) => client.post<Resultat & { numero: string; prochainActeur: string | null }>(`${B}/demandes/${enc(id)}/soumettre`, {}),
  annuler: (id: string) => client.post<Resultat>(`${B}/demandes/${enc(id)}/annuler`, {}),
  decider: (id: string, decision: "VALIDE" | "RETOUR" | "REJET", motif?: string) => client.post<Resultat>(`${B}/demandes/${enc(id)}/decision`, { decision, motif }),
  chiffrer: (id: string, d: { montant: string; fournisseur: string; commentaire?: string; alternative: boolean }, devis: File[]) =>
    envoyerFormulaire<Resultat>(
      `${B}/demandes/${enc(id)}/chiffrage`,
      { montant: d.montant, fournisseur: d.fournisseur, commentaire: d.commentaire ?? "", alternative: String(d.alternative) },
      devis.map((f) => ["devis", f] as [string, File]),
    ),
  deciderFinance: (id: string, d: { decision: "VALIDE" | "RETOUR" | "REJET"; ligneId?: string; cibleRetour?: "ACHATS" | "DEMANDEUR"; motif?: string }) =>
    client.post<Resultat>(`${B}/demandes/${enc(id)}/finance`, d),
  revoirChiffrage: (id: string, motif: string) => client.post<Resultat>(`${B}/demandes/${enc(id)}/revoir-chiffrage`, { motif }),
  emettreBc: (id: string) => client.post<Resultat & { numero: string }>(`${B}/demandes/${enc(id)}/bon-commande`, {}),
  receptionner: (id: string, d: { dateReception: string; conformite: "CONFORME" | "NON_CONFORME" | "PARTIELLE"; commentaire?: string }, bl: File) =>
    envoyerFormulaire<Resultat>(`${B}/demandes/${enc(id)}/reception`, { dateReception: d.dateReception, conformite: d.conformite, commentaire: d.commentaire ?? "" }, [["bonLivraison", bl]]),
  remettre: (id: string, dateRemise: string) => client.post<Resultat>(`${B}/demandes/${enc(id)}/remise`, { dateRemise }),
  urlFichier: (fid: string) => `/api/proxy${B}/fichiers/${enc(fid)}`,

  lignesBudgetaires: (exercice?: number) => client.get<LigneBudgetaire[]>(`${B}/lignes-budgetaires${exercice ? `?exercice=${exercice}` : ""}`, { bypassCache: true }),
  enregistrerLigne: (l: { id?: string; code: string; libelle: string; exercice: number; departement?: string; dotation: string; actif?: boolean }) =>
    client.post<LigneBudgetaire>(`${B}/lignes-budgetaires`, l),

  reglages: () => client.get<ReglagesAchats>(`${B}/reglages`, { bypassCache: true }),
  creerCategorie: (c: { code: string; libelle: string; validationRhRequise: boolean }) => client.post<CategorieArticle>(`${B}/categories`, c),
  modifierCategorie: (id: string, c: { validationRhRequise?: boolean; actif?: boolean; libelle?: string }) => client.put<CategorieArticle>(`${B}/categories/${enc(id)}`, c),
  habilitations: () => client.get<Habilitation[]>(`${B}/habilitations`, { bypassCache: true }),
  ajouterHabilitation: (userId: string, role: RoleAchats) => client.post<Habilitation>(`${B}/habilitations`, { userId, role }),
  retirerHabilitation: (id: string) => client.delete<{ id: string }>(`${B}/habilitations/${enc(id)}`),
  journal: () => client.get<EntreeJournalAchats[]>(`${B}/journal?limite=300`, { bypassCache: true }),
};
