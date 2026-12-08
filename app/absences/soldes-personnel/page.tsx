// ============================================================
// app/absences/soldes-personnel/page.tsx
// Soldes du personnel (RH) : droits de congés et récupérations de chaque
// salarié, ajustement tracé, crédit de récupération, import depuis Excel
// et historique. Les données viennent toutes du serveur.
// ============================================================

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { demandesApi, employeesApi } from "@/lib/api";
import { useAbsences } from "@/features/absences/context/AbsencesContext";
import type { User } from "@/types";

interface SoldeServeur {
  salarieId: string;
  joursAcquis: number | string;
  reliquatN1: number | string;
  joursPris: number | string;
  joursEnAttente: number | string;
  soldeRestantNet: number;
  recuperationsAcquises: number;
}

interface Ligne {
  user: User;
  solde: SoldeServeur | null;
}

type Fenetre =
  | { type: "AJUSTER"; ligne: Ligne }
  | { type: "RECUPERATION"; ligne: Ligne }
  | { type: "HISTORIQUE"; ligne: Ligne };

const n = (v: unknown) => Number(v ?? 0);
const jours = (v: unknown) => `${n(v).toLocaleString("fr-FR")} j`;
const nomDe = (u: User) => `${u.prenom ? u.prenom + " " : ""}${u.nom}`.trim();

export default function SoldesPersonnelPage() {
  const { currentPersona } = useAbsences();
  const estRh = ["DRH", "ADMIN", "AGENT_DRH"].includes(currentPersona.role);

  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [personnes, setPersonnes] = useState<User[]>([]);
  const [soldes, setSoldes] = useState<SoldeServeur[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const charger = useCallback((a: number) => {
    Promise.all([employeesApi.getAllUsers(), demandesApi.getTousLesSoldes(a)])
      .then(([users, liste]) => {
        setPersonnes(Array.isArray(users) ? users : []);
        setSoldes(Array.isArray(liste) ? liste : []);
        setErreur(null);
      })
      .catch((e) => setErreur(e instanceof Error ? e.message : "Données indisponibles pour le moment."))
      .finally(() => setChargement(false));
  }, []);

  useEffect(() => {
    charger(annee);
  }, [annee, charger]);

  const lignes = useMemo<Ligne[]>(() => {
    const parId = new Map(soldes.map((s) => [s.salarieId, s]));
    const q = recherche.trim().toLowerCase();
    return personnes
      .filter((u) => !q || `${nomDe(u)} ${u.email} ${u.departement ?? ""} ${u.poste ?? ""}`.toLowerCase().includes(q))
      .map((user) => ({ user, solde: parId.get(user.id) ?? null }))
      .sort((a, b) => nomDe(a.user).localeCompare(nomDe(b.user), "fr"));
  }, [personnes, soldes, recherche]);

  const apresAction = (texte: string) => {
    setFenetre(null);
    charger(annee);
    setMessage(texte);
    setTimeout(() => setMessage(null), 4000);
  };

  if (!estRh) {
    return (
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
        Cet écran est réservé à l’équipe RH.
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6 py-2">
      <div className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Soldes du personnel</h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Droits de congés payés et jours de récupération de chaque salarié. Chaque modification est tracée avec son
            motif. Un salarié sans solde enregistré reçoit 26 jours par défaut à sa première demande : importez les soldes
            réels avant l’ouverture.
          </p>
        </div>
        <div className="flex items-center gap-1 text-sm font-bold">
          <button type="button" onClick={() => setAnnee((a) => a - 1)} className="px-2.5 py-1.5 border border-slate-300 bg-white" aria-label="Année précédente">‹</button>
          <span className="px-4 py-1.5 border-y border-slate-300 bg-white min-w-[80px] text-center">{annee}</span>
          <button type="button" onClick={() => setAnnee((a) => a + 1)} className="px-2.5 py-1.5 border border-slate-300 bg-white" aria-label="Année suivante">›</button>
        </div>
      </div>

      <ImportSoldes annee={annee} onImporte={(texte) => apresAction(texte)} />

      {message && <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2">{message}</p>}
      {erreur && <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">{erreur}</p>}

      <div className="bg-white border border-slate-200">
        <div className="p-3 border-b border-slate-200">
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un collaborateur, un service…"
            className="w-full sm:w-80 h-9 px-3 text-xs border border-slate-300"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-600">
                <th className="py-2.5 px-3">Collaborateur</th>
                <th className="py-2.5 px-3 text-right">Acquis</th>
                <th className="py-2.5 px-3 text-right">Reliquat</th>
                <th className="py-2.5 px-3 text-right">Pris</th>
                <th className="py-2.5 px-3 text-right">En attente</th>
                <th className="py-2.5 px-3 text-right">Restant</th>
                <th className="py-2.5 px-3 text-right">Récup. créditées</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {chargement && (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">Chargement…</td></tr>
              )}
              {!chargement && lignes.length === 0 && (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">Aucun collaborateur.</td></tr>
              )}
              {lignes.map((l) => (
                <tr key={l.user.id} className="border-t border-slate-100">
                  <td className="py-2.5 px-3">
                    <p className="font-semibold text-slate-900">{nomDe(l.user)}</p>
                    <p className="text-[11px] text-slate-500">{[l.user.poste, l.user.departement].filter(Boolean).join(" · ") || l.user.email}</p>
                  </td>
                  {l.solde ? (
                    <>
                      <td className="py-2.5 px-3 text-right font-mono">{jours(l.solde.joursAcquis)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{jours(l.solde.reliquatN1)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{jours(l.solde.joursPris)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{jours(l.solde.joursEnAttente)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{jours(l.solde.soldeRestantNet)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{jours(l.solde.recuperationsAcquises)}</td>
                    </>
                  ) : (
                    <td colSpan={6} className="py-2.5 px-3 text-right text-amber-700">Solde non enregistré</td>
                  )}
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setFenetre({ type: "AJUSTER", ligne: l })} className="px-2 py-1 font-semibold text-[#C25E00] hover:underline">Ajuster</button>
                    <button type="button" onClick={() => setFenetre({ type: "RECUPERATION", ligne: l })} className="px-2 py-1 font-semibold text-slate-700 hover:underline">Récupération</button>
                    <button type="button" onClick={() => setFenetre({ type: "HISTORIQUE", ligne: l })} className="px-2 py-1 font-semibold text-slate-500 hover:underline">Historique</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {fenetre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {fenetre.type === "AJUSTER" ? "Ajuster les droits" : fenetre.type === "RECUPERATION" ? "Créditer une récupération" : "Historique"} —{" "}
                {nomDe(fenetre.ligne.user)}
              </h2>
              <button type="button" onClick={() => setFenetre(null)} className="text-slate-400 hover:text-slate-800 text-base font-bold" aria-label="Fermer">×</button>
            </div>
            {fenetre.type === "AJUSTER" && (
              <FormAjuster ligne={fenetre.ligne} annee={annee} onFait={() => apresAction(`Droits de ${nomDe(fenetre.ligne.user)} mis à jour.`)} />
            )}
            {fenetre.type === "RECUPERATION" && (
              <FormRecuperation ligne={fenetre.ligne} annee={annee} onFait={() => apresAction(`Récupération créditée à ${nomDe(fenetre.ligne.user)}.`)} />
            )}
            {fenetre.type === "HISTORIQUE" && <Historique ligne={fenetre.ligne} annee={annee} />}
          </div>
        </div>
      )}
    </div>
  );
}

function ImportSoldes({ annee, onImporte }: { annee: number; onImporte: (texte: string) => void }) {
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [rapport, setRapport] = useState<{ importes: number; inconnus: string[]; invalides: string[] } | null>(null);

  const importer = async () => {
    setEnvoi(true);
    try {
      const r = await demandesApi.importerSoldes(texte, annee);
      setRapport(r);
      if (r.importes > 0) {
        setTexte("");
        onImporte(`${r.importes} solde(s) importé(s) pour ${annee}.`);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "L'import n'a pas pu être enregistré.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <details className="bg-white border border-slate-200 p-5 text-xs">
      <summary className="cursor-pointer font-bold text-slate-900 text-sm">Importer les soldes depuis Excel</summary>
      <p className="mt-3 text-slate-600">
        Une ligne par salarié : <span className="font-mono">e-mail ; jours acquis ; reliquat</span> (le reliquat est
        facultatif). Copiez les colonnes depuis Excel et collez-les ici : la ligne d’en-tête est ignorée.
      </p>
      <textarea
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        rows={6}
        placeholder={"aminata.diallo@agilly.net;26;3,5\nyannick.assi@agilly.net;24"}
        className="mt-3 w-full border border-slate-300 p-2 font-mono"
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={importer}
          disabled={envoi || !texte.trim()}
          className="h-9 px-4 bg-[#F0822A] hover:bg-[#D96F1D] text-white font-bold disabled:opacity-50"
        >
          {envoi ? "Import…" : `Importer pour ${annee}`}
        </button>
        {rapport && (
          <span className="text-slate-700">
            {rapport.importes} importé(s)
            {rapport.inconnus.length > 0 && ` · inconnus : ${rapport.inconnus.join(", ")}`}
            {rapport.invalides.length > 0 && ` · lignes invalides : ${rapport.invalides.length}`}
          </span>
        )}
      </div>
    </details>
  );
}

function FormAjuster({ ligne, annee, onFait }: { ligne: Ligne; annee: number; onFait: () => void }) {
  const [acquis, setAcquis] = useState(String(ligne.solde ? n(ligne.solde.joursAcquis) : 26));
  const [reliquat, setReliquat] = useState(String(ligne.solde ? n(ligne.solde.reliquatN1) : 0));
  const [motif, setMotif] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    try {
      await demandesApi.ajusterSolde(
        ligne.user.id,
        { joursAcquis: Number(acquis.replace(",", ".")), reliquatN1: Number(reliquat.replace(",", ".")), motif: motif.trim() },
        annee,
      );
      onFait();
    } catch (err) {
      alert(err instanceof Error ? err.message : "L'ajustement n'a pas pu être enregistré.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={enregistrer} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 font-semibold text-slate-700">
          Jours acquis {annee}
          <input value={acquis} onChange={(e) => setAcquis(e.target.value)} inputMode="decimal" required className="h-9 px-2 border border-slate-300 font-mono" />
        </label>
        <label className="flex flex-col gap-1 font-semibold text-slate-700">
          Reliquat de l’année précédente
          <input value={reliquat} onChange={(e) => setReliquat(e.target.value)} inputMode="decimal" required className="h-9 px-2 border border-slate-300 font-mono" />
        </label>
      </div>
      <label className="flex flex-col gap-1 font-semibold text-slate-700">
        Motif *
        <input value={motif} onChange={(e) => setMotif(e.target.value)} required placeholder="Ex. Reprise du solde de la paie" className="h-9 px-2 border border-slate-300" />
      </label>
      <button type="submit" disabled={envoi} className="h-9 bg-[#F0822A] hover:bg-[#D96F1D] text-white font-bold disabled:opacity-50">
        {envoi ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}

function FormRecuperation({ ligne, annee, onFait }: { ligne: Ligne; annee: number; onFait: () => void }) {
  const [joursSaisis, setJoursSaisis] = useState("1");
  const [motif, setMotif] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const crediter = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    try {
      await demandesApi.crediterRecuperation(ligne.user.id, Number(joursSaisis.replace(",", ".")), motif.trim(), annee);
      onFait();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Le crédit n'a pas pu être enregistré.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={crediter} className="flex flex-col gap-3">
      <p className="text-slate-600">
        Jours gagnés par des heures supplémentaires, un week-end ou un jour férié travaillé. Le salarié les pose ensuite
        avec une demande de type « Récupération ». Un nombre négatif corrige un crédit erroné.
      </p>
      <label className="flex flex-col gap-1 font-semibold text-slate-700">
        Jours (demi-journées acceptées) *
        <input value={joursSaisis} onChange={(e) => setJoursSaisis(e.target.value)} inputMode="decimal" required className="h-9 px-2 border border-slate-300 font-mono w-32" />
      </label>
      <label className="flex flex-col gap-1 font-semibold text-slate-700">
        Motif *
        <input value={motif} onChange={(e) => setMotif(e.target.value)} required placeholder="Ex. Samedi 12 décembre travaillé (inventaire)" className="h-9 px-2 border border-slate-300" />
      </label>
      <button type="submit" disabled={envoi} className="h-9 bg-[#F0822A] hover:bg-[#D96F1D] text-white font-bold disabled:opacity-50">
        {envoi ? "Enregistrement…" : "Créditer"}
      </button>
    </form>
  );
}

interface LigneHistorique {
  id: string;
  createdAt: string;
  libelle: string;
  auteur: string;
}

function Historique({ ligne, annee }: { ligne: Ligne; annee: number }) {
  const [elements, setElements] = useState<LigneHistorique[] | null>(null);

  useEffect(() => {
    let actif = true;
    Promise.all([demandesApi.historiqueSolde(ligne.user.id, annee), demandesApi.creditsRecuperation(ligne.user.id, annee)])
      .then(([hist, credits]) => {
        if (!actif) return;
        const liste: LigneHistorique[] = [
          ...(hist || []).map((h) => ({
            id: h.id,
            createdAt: h.createdAt,
            libelle: `${h.source === "IMPORT" ? "Import" : "Ajustement"} : acquis ${h.ancienAcquis ?? "—"} → ${h.nouveauAcquis}, reliquat ${h.ancienReliquat ?? "—"} → ${h.nouveauReliquat} (${h.motif})`,
            auteur: h.auteurNom || "RH",
          })),
          ...(credits || []).map((c) => ({
            id: c.id,
            createdAt: c.createdAt,
            libelle: `Récupération ${n(c.jours) > 0 ? "+" : ""}${n(c.jours).toLocaleString("fr-FR")} j (${c.motif})`,
            auteur: c.auteurNom || "RH",
          })),
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setElements(liste);
      })
      .catch(() => {
        if (actif) setElements([]);
      });
    return () => {
      actif = false;
    };
  }, [ligne.user.id, annee]);

  if (elements === null) return <p className="text-slate-400">Chargement…</p>;
  if (elements.length === 0) return <p className="text-slate-500">Aucune modification enregistrée pour {annee}.</p>;
  return (
    <ul className="flex flex-col divide-y divide-slate-100">
      {elements.map((e) => (
        <li key={e.id} className="py-2">
          <p className="text-slate-800">{e.libelle}</p>
          <p className="text-[11px] text-slate-500">
            {new Date(e.createdAt).toLocaleString("fr-FR")} · {e.auteur}
          </p>
        </li>
      ))}
    </ul>
  );
}
