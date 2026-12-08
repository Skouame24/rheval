// ============================================================
// lib/utils/joursFeries.ts
// Jours fériés de Côte d'Ivoire, calculés pour n'importe quelle année.
// Même règle que l'API (rhevalback/src/modules/demandes-rh/utils/date-calcul.util.ts) :
// le décompte affiché au salarié est celui que le serveur appliquera.
// Les fêtes musulmanes (Aïd el-Fitr, Tabaski, Maouloud…), fixées chaque année par
// décret, sont saisies par la RH : chargées depuis l'API (hook useFeriesSaisis),
// elles sont enregistrées ici et reconnues par jourFerie / estJourOuvre.
// ============================================================

const FIXES: Array<[string, string]> = [
  ["01-01", "Jour de l’An"],
  ["05-01", "Fête du Travail"],
  ["08-07", "Fête de l’Indépendance"],
  ["08-15", "Assomption"],
  ["11-01", "Toussaint"],
  ["11-15", "Journée nationale de la Paix"],
  ["12-25", "Noël"],
];

const deuxChiffres = (n: number) => String(n).padStart(2, "0");

/** Date au format AAAA-MM-JJ, en heure locale */
export function cleDate(d: Date): string {
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
}

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus/Jones/Butcher) */
function paques(annee: number): Date {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const jour = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(annee, mois - 1, jour);
}

const cache = new Map<number, Map<string, string>>();

/** Jours fériés d'une année : « AAAA-MM-JJ » → libellé */
export function joursFeriesDeLAnnee(annee: number): Map<string, string> {
  const connu = cache.get(annee);
  if (connu) return connu;
  const feries = new Map<string, string>();
  for (const [mmjj, libelle] of FIXES) feries.set(`${annee}-${mmjj}`, libelle);
  const p = paques(annee);
  const apresPaques = (jours: number) => new Date(p.getFullYear(), p.getMonth(), p.getDate() + jours);
  feries.set(cleDate(apresPaques(1)), "Lundi de Pâques");
  feries.set(cleDate(apresPaques(39)), "Ascension");
  feries.set(cleDate(apresPaques(50)), "Lundi de Pentecôte");
  cache.set(annee, feries);
  return feries;
}

/** Jours fériés saisis par la RH, chargés depuis l'API (« AAAA-MM-JJ » → libellé) */
const saisis = new Map<string, string>();
const anneesChargees = new Set<number>();

/** Enregistre les jours saisis par la RH pour une année (remplace ceux déjà connus pour cette année) */
export function enregistrerFeriesSaisis(annee: number, jours: Array<{ date: string; libelle: string }>): void {
  for (const cle of [...saisis.keys()]) if (cle.startsWith(`${annee}-`)) saisis.delete(cle);
  for (const j of jours) saisis.set(j.date, j.libelle);
  anneesChargees.add(annee);
}

export function feriesSaisisCharges(annee: number): boolean {
  return anneesChargees.has(annee);
}

/** Libellé du jour férié (calculé ou saisi par la RH), ou null */
export function jourFerie(d: Date): string | null {
  const cle = cleDate(d);
  return joursFeriesDeLAnnee(d.getFullYear()).get(cle) ?? saisis.get(cle) ?? null;
}

/** Jour ouvré : ni samedi, ni dimanche, ni jour férié */
export function estJourOuvre(d: Date): boolean {
  const j = d.getDay();
  return j !== 0 && j !== 6 && jourFerie(d) === null;
}
