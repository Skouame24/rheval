// ============================================================
// lib/api/joursFeries.api.ts — jours fériés (calculés + saisis par la RH)
// ============================================================

import { client } from "./client";

export interface JourFerieApi {
  id: string | null;
  date: string; // AAAA-MM-JJ
  libelle: string;
  /** CALCULE : géré par l'application ; SAISI : ajouté par la RH (supprimable) */
  source: "CALCULE" | "SAISI";
  creeParNom?: string | null;
}

export const joursFeriesApi = {
  liste: (annee: number) => client.get<JourFerieApi[]>(`/jours-feries?annee=${annee}`, { bypassCache: true }),
  ajouter: (date: string, libelle: string) => client.post<JourFerieApi>("/jours-feries", { date, libelle }),
  supprimer: (id: string) => client.delete<{ success: boolean }>(`/jours-feries/${encodeURIComponent(id)}`),
};
