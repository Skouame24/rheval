// ============================================================
// app/absences/jours-feries/page.tsx
// Jours fériés de l'année : calculés automatiquement (dates fixes, Pâques,
// Ascension, Pentecôte) + fêtes à date variable saisies par la RH
// (Aïd el-Fitr, Tabaski, Maouloud…) dès la publication du décret.
// Tout le monde consulte ; seule la RH ajoute ou supprime.
// ============================================================

"use client";

import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { useCallback, useEffect, useState } from "react";
import { joursFeriesApi, type JourFerieApi } from "@/lib/api/joursFeries.api";
import { useAbsences } from "@/features/absences/context/AbsencesContext";
import { chargerFeriesSaisis, EVENEMENT_FERIES } from "@/features/absences/hooks/useFeriesSaisis";

const SUGGESTIONS = [
  "Aïd el-Fitr (fin du Ramadan)",
  "Tabaski (Aïd el-Kébir)",
  "Maouloud (naissance du Prophète)",
  "Lendemain de la Nuit du Destin",
  "Jour férié exceptionnel",
];

const dateLongue = (iso: string) => {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

export default function JoursFeriesPage() {
  const { currentPersona } = useAbsences();
  const peutModifier = ["DRH", "ADMIN", "AGENT_DRH"].includes(currentPersona.role);

  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [jours, setJours] = useState<JourFerieApi[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [libelle, setLibelle] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback((a: number) => {
    joursFeriesApi
      .liste(a)
      .then((l) => {
        setJours(Array.isArray(l) ? l : []);
        setErreur(null);
      })
      .catch((e) => setErreur(e instanceof Error ? e.message : "Liste indisponible pour le moment."));
  }, []);

  useEffect(() => {
    charger(annee);
  }, [annee, charger]);

  /** Après une modification : relire la liste et prévenir calendrier et formulaires ouverts */
  const apresModification = async (texte: string) => {
    charger(annee);
    await chargerFeriesSaisis(annee).catch(() => {});
    window.dispatchEvent(new Event(EVENEMENT_FERIES));
    setMessage(texte);
    setTimeout(() => setMessage(null), 3500);
  };

  const ajouter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !libelle.trim()) return;
    setEnvoi(true);
    try {
      await joursFeriesApi.ajouter(date, libelle.trim());
      setDate("");
      setLibelle("");
      await apresModification(`${libelle.trim()} ajouté.`);
    } catch (err) {
      toast.depuisErreur(err, "Le jour férié n'a pas pu être ajouté.");
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async (j: JourFerieApi) => {
    if (!j.id) return;
    const ok = await confirmer({
      titre: `Supprimer « ${j.libelle} » ?`,
      message: `Jour férié du ${dateLongue(j.date)}.`,
      points: ["Ce jour sera de nouveau compté comme jour ouvré dans le calcul des congés et des missions."],
      libelleConfirmer: "Supprimer le jour férié",
      ton: "danger",
    });
    if (!ok) return;
    try {
      await joursFeriesApi.supprimer(j.id);
      await apresModification(`${j.libelle} supprimé.`);
    } catch (err) {
      toast.depuisErreur(err, "Le jour férié n'a pas pu être supprimé.");
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6 py-2">
      <div className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Jours fériés</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Ils ne sont jamais décomptés des congés et apparaissent dans l’agenda. Les dates fixes, le lundi de Pâques,
            l’Ascension et le lundi de Pentecôte sont calculés automatiquement. Les fêtes à date variable (Aïd el-Fitr,
            Tabaski, Maouloud…) sont ajoutées par la RH dès la publication du décret.
          </p>
        </div>
        <div className="flex items-center gap-1 text-sm font-bold">
          <button type="button" onClick={() => setAnnee((a) => a - 1)} className="px-2.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50" aria-label="Année précédente">
            ‹
          </button>
          <span className="px-4 py-1.5 border-y border-slate-300 bg-white min-w-[80px] text-center">{annee}</span>
          <button type="button" onClick={() => setAnnee((a) => a + 1)} className="px-2.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50" aria-label="Année suivante">
            ›
          </button>
        </div>
      </div>

      {peutModifier && (
        <form onSubmit={ajouter} className="bg-white border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-3 items-end text-xs">
          <div>
            <label htmlFor="ferie-date" className="block font-semibold text-slate-700 mb-1">Date *</label>
            <input
              id="ferie-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-2 border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label htmlFor="ferie-libelle" className="block font-semibold text-slate-700 mb-1">Libellé *</label>
            <input
              id="ferie-libelle"
              type="text"
              required
              list="ferie-suggestions"
              value={libelle}
              onChange={(e) => setLibelle(e.target.value)}
              placeholder="Ex. Tabaski (Aïd el-Kébir)"
              className="w-full h-10 px-2 border border-slate-300"
            />
            <datalist id="ferie-suggestions">
              {SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <button
            type="submit"
            disabled={envoi}
            className="h-10 px-5 bg-[#F0822A] hover:bg-[#D96F1D] text-white font-bold disabled:opacity-50"
          >
            {envoi ? "Ajout…" : "Ajouter"}
          </button>
          <p className="sm:col-span-3 text-[11px] text-slate-500">
            Les demandes déjà déposées gardent leur décompte : prévenez la personne concernée si un nouveau jour férié tombe
            pendant son congé.
          </p>
        </form>
      )}

      {message && <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2">{message}</p>}
      {erreur && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">{erreur}</p>}

      <div className="bg-white border border-slate-200">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-600">
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Jour férié</th>
              <th className="py-2.5 px-4">Origine</th>
              {peutModifier && <th className="py-2.5 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody>
            {jours === null && !erreur && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-400">Chargement…</td>
              </tr>
            )}
            {jours?.map((j) => (
              <tr key={j.date} className="border-t border-slate-100">
                <td className="py-2.5 px-4 font-semibold text-slate-900 capitalize">{dateLongue(j.date)}</td>
                <td className="py-2.5 px-4 text-slate-800">{j.libelle}</td>
                <td className="py-2.5 px-4 text-slate-500">
                  {j.source === "SAISI" ? `Ajouté par ${j.creeParNom || "la RH"}` : "Calculé automatiquement"}
                </td>
                {peutModifier && (
                  <td className="py-2.5 px-4 text-right">
                    {j.source === "SAISI" && (
                      <button type="button" onClick={() => supprimer(j)} className="text-rose-700 font-semibold hover:underline">
                        Supprimer
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
