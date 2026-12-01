// ============================================================
// lib/utils/exporterFiche.ts
// Export Excel d'UNE fiche, identique quel que soit l'écran (fiche,
// équipe, RH, salarié). La fiche est rechargée complète pour que
// TOUS les retours y figurent :
//   - appréciation générale du N+1, sa note, avis de la Direction (N+2)
//   - commentaire du N+1 (et du N+2) sur chaque objectif
//   - observation du salarié lors de son visa
//   - le vrai N+1 du salarié (jamais celui de la personne qui exporte)
// ============================================================

import { evaluationsApi } from "@/lib/api/evaluations.api";
import { employeesApi } from "@/lib/api/employees.api";
import { exportEvaluationToExcel } from "./exportExcelEvaluation";

interface Historique {
  action?: string;
  commentaire?: string;
}

interface ObjectifFiche {
  intitule: string;
  ponderation?: number;
  noteObtenue?: number;
  noteN2?: number;
  commentaire?: string;
  commentaireN2?: string;
  indicateurs?: Array<{ noteMin?: number; noteMax?: number; intitule?: string }>;
  evaluations?: unknown[];
}

const ACTIONS_N1 = ["EVALUATION_N1_SOUMISE"];
const ACTIONS_N2 = ["VALIDATION_NOTES_N2_APPROUVE", "VALIDATION_NOTES_N2_REJETE"];
const ACTIONS_VISA = ["VISA_SALARIE_ACCORD", "VISA_SALARIE_DESACCORD"];

/** Moyenne pondérée des notes du N+1 (sur 20), ou null si aucune note */
function noteN1(objectifs: ObjectifFiche[]): number | null {
  const notes = objectifs.filter((o) => typeof o.noteObtenue === "number");
  const poids = notes.reduce((t, o) => t + (o.ponderation || 0), 0);
  if (notes.length === 0 || poids === 0) return null;
  return notes.reduce((t, o) => t + (o.noteObtenue as number) * (o.ponderation || 0), 0) / poids;
}

export async function exporterFicheExcel(ficheId: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fiche: any = await evaluationsApi.getById(ficheId);
  if (!fiche) throw new Error("Fiche introuvable");

  const salarie = fiche.salarie ?? {};
  const n1 = salarie.managerId ? await employeesApi.getById(salarie.managerId).catch(() => null) : null;

  const historique: Historique[] = Array.isArray(fiche.historique) ? fiche.historique : [];
  const dernier = (actions: string[]) =>
    [...historique].reverse().find((h) => h.action && actions.includes(h.action))?.commentaire?.trim() || "";

  const objectifs: ObjectifFiche[] = Array.isArray(fiche.objectifs) ? fiche.objectifs : [];
  const note = noteN1(objectifs);

  const blocSuperieur = [
    dernier(ACTIONS_N1),
    note !== null ? `Note N+1 : ${note.toFixed(2)}/20` : "",
    dernier(ACTIONS_N2) ? `Avis de la Direction (N+2) : ${dernier(ACTIONS_N2)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  await exportEvaluationToExcel({
    salarie: {
      nom: salarie.nom || "",
      prenom: salarie.prenom || "",
      poste: salarie.poste || "",
      departement: salarie.departement || "",
      direction: salarie.departement || "",
      site: "Abidjan - AGILLY",
    },
    n1: {
      nom: n1 ? `${n1.prenom ? n1.prenom + " " : ""}${n1.nom}`.trim() : "",
      poste: n1?.poste || "",
    },
    cycle: fiche.cycle,
    statut: fiche.statut,
    noteGlobale: fiche.noteGlobale,
    objectifs: objectifs.map((o) => ({
      intitule: o.intitule,
      ponderation: o.ponderation,
      noteGlobale: o.noteObtenue,
      indicateurs: o.indicateurs,
      evaluations: o.evaluations,
      // Colonne « Commentaires » de chaque objectif : retour du N+1, puis du N+2
      observation: [o.commentaire?.trim(), o.commentaireN2?.trim() ? `N+2 : ${o.commentaireN2.trim()}` : ""]
        .filter(Boolean)
        .join("\n"),
    })),
    formations: Array.isArray(fiche.formations)
      ? fiche.formations.map((f: { intitule?: string; delai?: string }) => ({ formation: f.intitule, delai: f.delai }))
      : [],
    observationN1: blocSuperieur,
    observationSalarie: dernier(ACTIONS_VISA),
  });
}
