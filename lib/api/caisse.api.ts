// ============================================================
// lib/api/caisse.api.ts — application Pièces de caisse (DFC)
// Toutes les autorisations sont vérifiées par l'API ;
// `actions` (sur le détail) dit quels boutons afficher.
// ============================================================

import { client } from "./client";

export type TypeCaisse = "AVANCE" | "DEPENSE" | "REMBOURSEMENT";
export type RoleEtape = "SUPERIEUR" | "TRESORIER" | "DFC" | "DG";

export interface EtapeCircuit {
  ordre: number;
  role: RoleEtape;
  seuilMin?: number | null;
}

export interface CircuitFige {
  typeDemande: TypeCaisse;
  regleRefus: "RETOUR_DEMANDEUR" | "RETOUR_ETAPE_PRECEDENTE";
  roleAval: "CAISSIER" | "COMPTABLE";
  justificatifsObligatoires?: boolean;
  etapes: EtapeCircuit[];
}

export interface FichierCaisse {
  id: string;
  nature: "JUSTIFICATIF" | "BON" | "PIECE";
  nomFichier: string;
  mimeType: string;
  tailleOctets: number;
  hashSha256: string;
  createdAt: string;
}

export interface ValidationCaisse {
  id: string;
  ordre: number;
  role: RoleEtape;
  valideurId: string;
  valideurNom: string | null;
  decision: "OK" | "NON";
  motif: string | null;
  createdAt: string;
}

export interface DemandeCaisse {
  id: string;
  reference: string;
  type: TypeCaisse;
  demandeurId: string;
  demandeurNom: string | null;
  superieurId: string | null;
  superieurNom: string | null;
  montant: number;
  devise: string;
  motif: string;
  beneficiaire: string | null;
  statut: string;
  etapeCourante: number;
  circuit: CircuitFige | null;
  soumiseLe: string | null;
  approuveeLe: string | null;
  createdAt: string;
  updatedAt: string;
  etape: EtapeCircuit | null;
  piece?: { numero: string; editeeLe?: string; editeurNom?: string | null } | null;
  validations?: ValidationCaisse[];
}

export interface DetailDemandeCaisse extends DemandeCaisse {
  fichiers: FichierCaisse[];
  validations: ValidationCaisse[];
  piece: { id: string; numero: string; editeeLe: string; editeurNom: string | null } | null;
  ecriture: { reference: string; compte: string | null; libelle: string; createdAt: string; comptableNom: string | null } | null;
  mouvement: { montant: number; soldeApres: number; createdAt: string; effectueParNom: string | null; beneficiaire: string | null; caisse: { libelle: string } } | null;
  journal: Array<{ id: string; acteurNom: string | null; action: string; createdAt: string }>;
  actions: string[];
}

export interface ProfilCaisse {
  id: string;
  nom: string | null;
  roles: string[];
  superieur: { id: string; nom: string | null } | null;
  /** A une équipe : valide les demandes de ses collaborateurs */
  estResponsable?: boolean;
  voitTout: boolean;
}

export interface Caisse {
  id: string;
  libelle: string;
  solde: number;
  plafond: number | null;
  devise: string;
  actif: boolean;
}

export interface MouvementCaisse {
  id: string;
  sens: "ENTREE" | "SORTIE";
  montant: number;
  soldeApres: number;
  libelle: string;
  effectueParNom: string | null;
  beneficiaire: string | null;
  createdAt: string;
}

export interface Habilitation {
  id: string;
  userId: string;
  userNom: string | null;
  role: string;
  createdAt: string;
}

export interface CircuitParametre extends CircuitFige {
  id: string;
  version: number;
  updatedAt: string;
}

export interface EntreeJournal {
  id: string;
  acteurNom: string | null;
  action: string;
  objet: string;
  objetId: string | null;
  ip: string | null;
  createdAt: string;
}

const B = "/caisse";
const enc = encodeURIComponent;

async function envoyerFichier<T>(chemin: string, fichier: File): Promise<T> {
  const formulaire = new FormData();
  formulaire.append("fichier", fichier, fichier.name);
  const res = await fetch(`/api/proxy${chemin}`, { method: "POST", body: formulaire });
  const corps = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error((typeof corps?.message === "string" && corps.message) || `Le fichier « ${fichier.name} » n'a pas pu être envoyé.`);
  }
  client.clearCache();
  return corps as T;
}

export const caisseApi = {
  moi: () => client.get<ProfilCaisse>(`${B}/moi`, { bypassCache: true }),
  lister: (vue: "mes" | "a-traiter" | "toutes") => client.get<DemandeCaisse[]>(`${B}/demandes?vue=${vue}`, { bypassCache: true }),
  detail: (id: string) => client.get<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}`, { bypassCache: true }),
  creer: (d: { type: TypeCaisse; montant: string | number; motif: string; beneficiaire?: string }) => client.post<DemandeCaisse>(`${B}/demandes`, d),
  modifier: (id: string, d: Partial<{ type: TypeCaisse; montant: string | number; motif: string; beneficiaire: string }>) =>
    client.put<DemandeCaisse>(`${B}/demandes/${enc(id)}`, d),
  joindre: (id: string, f: File) => envoyerFichier<FichierCaisse>(`${B}/demandes/${enc(id)}/justificatifs`, f),
  retirerJustificatif: (id: string, fid: string) => client.delete<{ success: boolean }>(`${B}/demandes/${enc(id)}/justificatifs/${enc(fid)}`),
  urlFichier: (fid: string) => `/api/proxy${B}/fichiers/${enc(fid)}`,
  soumettre: (id: string) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/soumettre`, {}),
  decider: (id: string, decision: "OK" | "NON", motif?: string) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/decision`, { decision, motif }),
  annuler: (id: string) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/annuler`, {}),
  editerPiece: (id: string) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/editer-piece`, {}),
  decaisser: (id: string, d: { caisseId?: string; beneficiaire?: string }) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/decaisser`, d),
  archiverBon: (id: string, f: File) => envoyerFichier<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/bon`, f),
  comptabiliser: (id: string, compte?: string) => client.post<DetailDemandeCaisse>(`${B}/demandes/${enc(id)}/comptabiliser`, { compte }),
  exporterEcritures: (du: string, au: string) => client.download(`${B}/export/ecritures?du=${enc(du)}&au=${enc(au)}`, `ecritures-caisse-${du}-${au}.csv`),

  caisses: () => client.get<Caisse[]>(`${B}/caisses`, { bypassCache: true }),
  creerCaisse: (libelle: string, plafond?: string) => client.post<Caisse>(`${B}/caisses`, { libelle, plafond: plafond || null }),
  approvisionner: (id: string, montant: string, libelle: string) => client.post<MouvementCaisse>(`${B}/caisses/${enc(id)}/approvisionner`, { montant, libelle }),
  mouvements: (id: string) => client.get<MouvementCaisse[]>(`${B}/caisses/${enc(id)}/mouvements`, { bypassCache: true }),

  habilitations: () => client.get<Habilitation[]>(`${B}/habilitations`, { bypassCache: true }),
  ajouterHabilitation: (userId: string, role: string) => client.post<Habilitation>(`${B}/habilitations`, { userId, role }),
  retirerHabilitation: (id: string) => client.delete<{ success: boolean }>(`${B}/habilitations/${enc(id)}`),
  annuaire: (q: string) => client.get<Array<{ id_microsoft: string; nom: string; email: string; poste: string | null }>>(`${B}/annuaire?q=${enc(q)}`, { bypassCache: true }),
  circuits: () => client.get<CircuitParametre[]>(`${B}/circuits`, { bypassCache: true }),
  modifierCircuit: (type: TypeCaisse, c: Pick<CircuitFige, "regleRefus" | "roleAval" | "etapes" | "justificatifsObligatoires">) =>
    client.put<CircuitParametre>(`${B}/circuits/${type}`, c),
  journal: () => client.get<EntreeJournal[]>(`${B}/journal?limite=300`, { bypassCache: true }),
};
