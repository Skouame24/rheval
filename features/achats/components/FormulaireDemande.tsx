// ============================================================
// features/achats/components/FormulaireDemande.tsx
// Un salarié exprime SON besoin : il choisit l'objet dans un catalogue
// (ordinateur, écran, téléphone, chaise…), dit pourquoi et pour quand.
// Jamais de prix : c'est le service Achats qui le trouve.
// Sert à la création, au brouillon et à la correction d'une demande renvoyée.
// ============================================================

"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { achatsApi, type CategorieArticle, type DetailDemandeAchat, type Urgence } from "@/lib/api/achats.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { Bouton, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { URGENCES, aujourdhuiIso } from "../libelles";
import { CLASSE_CHAMP, LIEN_PRIMAIRE, LIEN_SECONDAIRE } from "./Elements";

/* ── Catalogue : des objets concrets, rattachés aux catégories de l'administration ── */

interface Modele {
  id: string;
  libelle: string;
  categorie: string; // code de catégorie
  aide: string; // exemple de précision
  icone: React.ReactNode;
}

const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const svg = (contenu: React.ReactNode) => (
  <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden {...trait}>
    {contenu}
  </svg>
);

const CATALOGUE: Modele[] = [
  { id: "portable", libelle: "Ordinateur portable", categorie: "INFORMATIQUE", aide: "Ex. 14 pouces, 16 Go de mémoire", icone: svg(<><rect x="5" y="5" width="14" height="10" /><path d="M3 18h18" /></>) },
  { id: "fixe", libelle: "Ordinateur fixe", categorie: "INFORMATIQUE", aide: "Ex. pour le poste de l'accueil", icone: svg(<><rect x="3" y="4" width="13" height="10" /><path d="M7 18h5M9.5 14v4M19 5v14" /></>) },
  { id: "ecran", libelle: "Écran", categorie: "INFORMATIQUE", aide: "Ex. 27 pouces, prise HDMI", icone: svg(<><rect x="3" y="4" width="18" height="12" /><path d="M9 20h6M12 16v4" /></>) },
  { id: "clavier", libelle: "Clavier et souris", categorie: "INFORMATIQUE", aide: "Ex. sans fil, clavier AZERTY", icone: svg(<><rect x="2" y="8" width="14" height="8" /><path d="M5 11h1M8 11h1M11 11h1M5 13.5h7" /><rect x="18" y="8" width="4" height="7" rx="2" /></>) },
  { id: "casque", libelle: "Casque et micro", categorie: "INFORMATIQUE", aide: "Ex. pour les visioconférences", icone: svg(<><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="4" height="6" /><rect x="17" y="14" width="4" height="6" /></>) },
  { id: "imprimante", libelle: "Imprimante", categorie: "INFORMATIQUE", aide: "Ex. couleur, pour le service", icone: svg(<><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" /><path d="M7 14h10v7H7z" /></>) },
  { id: "telephone", libelle: "Téléphone", categorie: "TELEPHONIE", aide: "Ex. smartphone avec forfait pro", icone: svg(<><rect x="7" y="2.5" width="10" height="19" /><path d="M11 18.5h2" /></>) },
  { id: "chaise", libelle: "Chaise de bureau", categorie: "MOBILIER", aide: "Ex. avec soutien lombaire", icone: svg(<><path d="M8 3h8v8H8zM6 11h12v3H6zM12 14v4M8 21l4-3 4 3" /></>) },
  { id: "bureau", libelle: "Bureau", categorie: "MOBILIER", aide: "Ex. 140 cm, réglable en hauteur", icone: svg(<><path d="M3 8h18M5 8v12M19 8v12M5 13h6v7" /></>) },
  { id: "autre", libelle: "Autre chose", categorie: "AUTRE", aide: "", icone: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>) },
];

interface Ligne {
  cle: number;
  modele: string; // id du catalogue, ou "" tant que rien n'est choisi
  designation: string; // utilisé pour « Autre chose »
  categorieId: string; // pour « Autre chose »
  quantite: number;
  specifications: string;
}

let compteurLigne = 0;
const ligneVide = (): Ligne => ({ cle: ++compteurLigne, modele: "", designation: "", categorieId: "", quantite: 1, specifications: "" });

const RAISONS = ["Mon matériel est en panne", "Mon matériel est trop ancien", "J'arrive sur un nouveau poste", "Il me manque pour travailler"];

export function FormulaireDemande({ existante }: { existante?: DetailDemandeAchat }) {
  const router = useRouter();
  const { profil } = useAchats();
  const [categories, setCategories] = useState<CategorieArticle[] | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>(() =>
    existante
      ? existante.lignes.map((l) => {
          const m = CATALOGUE.find((c) => c.id !== "autre" && c.libelle.toLowerCase() === l.designation.trim().toLowerCase());
          return { cle: ++compteurLigne, modele: m?.id ?? "autre", designation: m ? "" : l.designation, categorieId: l.categorie.id, quantite: l.quantite, specifications: l.specifications ?? "" };
        })
      : [ligneVide()],
  );
  const [justification, setJustification] = useState(existante?.justification ?? "");
  const [urgence, setUrgence] = useState<Urgence>(existante?.urgence ?? "NORMALE");
  const [dateSouhaitee, setDateSouhaitee] = useState(existante?.dateSouhaitee?.slice(0, 10) ?? "");
  const [envoi, setEnvoi] = useState<"brouillon" | "envoyer" | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [idCree, setIdCree] = useState<string | null>(existante?.id ?? null);
  const [envoyee, setEnvoyee] = useState<{ id: string; numero: string } | null>(null);

  useEffect(() => {
    let actif = true;
    achatsApi
      .categories()
      .then((c) => actif && setCategories(c))
      .catch((e) => toast.depuisErreur(e, "Impossible de charger le catalogue."));
    return () => {
      actif = false;
    };
  }, []);

  /** Catégorie réelle d'une ligne : celle du catalogue, sinon « Autre », sinon la première */
  const categorieDe = useMemo(
    () => (l: Ligne) => {
      if (!categories?.length) return "";
      if (l.modele === "autre" && l.categorieId) return l.categorieId;
      const code = CATALOGUE.find((m) => m.id === l.modele)?.categorie ?? "AUTRE";
      return (categories.find((c) => c.code === code) ?? categories.find((c) => c.code === "AUTRE") ?? categories[0]).id;
    },
    [categories],
  );
  const rhRequise = lignes.some((l) => categories?.find((c) => c.id === categorieDe(l))?.validationRhRequise);

  if (!categories || !profil) return <Chargement forme="dossier" />;
  if (envoyee) return <Envoyee numero={envoyee.numero} id={envoyee.id} rh={rhRequise} />;

  const maj = (cle: number, champ: Partial<Ligne>) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...champ } : l)));
  const designationDe = (l: Ligne) => (l.modele === "autre" ? l.designation.trim() : CATALOGUE.find((m) => m.id === l.modele)?.libelle ?? "");

  const q1 = lignes.every((l) => designationDe(l).length >= 2);
  const q2 = justification.trim().length >= 10;
  const faites = [q1, q2, true].filter(Boolean).length;

  function verifier(): string[] {
    const e: string[] = [];
    lignes.forEach((l, i) => {
      const n = lignes.length > 1 ? `Objet ${i + 1} : ` : "";
      if (!l.modele) e.push(`${n}choisissez ce dont vous avez besoin.`);
      else if (designationDe(l).length < 2) e.push(`${n}dites quel matériel il vous faut.`);
    });
    if (!q2) e.push("Dites en quelques mots pourquoi vous en avez besoin.");
    if (dateSouhaitee && dateSouhaitee < aujourdhuiIso()) e.push("La date ne peut pas être déjà passée.");
    return e;
  }

  async function enregistrer(): Promise<string> {
    const saisie = {
      beneficiaireId: existante && existante.beneficiaireId !== existante.demandeurId ? existante.beneficiaireId : undefined,
      justification: justification.trim(),
      urgence,
      dateSouhaitee: dateSouhaitee || null,
      lignes: lignes.map((l) => ({ categorieId: categorieDe(l), designation: designationDe(l), quantite: l.quantite, specifications: l.specifications.trim() || undefined })),
    };
    const r = idCree ? await achatsApi.modifier(idCree, saisie) : await achatsApi.creer(saisie);
    setIdCree(r.id);
    return r.id;
  }

  async function brouillon() {
    const e = verifier();
    setErreurs(e);
    if (e.length) return;
    setEnvoi("brouillon");
    try {
      const id = await enregistrer();
      toast.succes("Brouillon enregistré.");
      router.push(`/achats/demandes/${id}`);
    } catch (err) {
      toast.depuisErreur(err, "Le brouillon n'a pas été enregistré.");
    } finally {
      setEnvoi(null);
    }
  }

  async function envoyer() {
    const e = verifier();
    if (!profil?.superieur) e.push("Votre responsable n'est pas renseigné dans l'annuaire. Prévenez les ressources humaines.");
    setErreurs(e);
    if (e.length) return;
    const ok = await confirmer({
      titre: "Envoyer votre demande ?",
      points: ["Votre responsable la reçoit pour validation."],
      libelleConfirmer: "Envoyer",
      action: async () => {
        setEnvoi("envoyer");
        try {
          const id = await enregistrer();
          const r = await achatsApi.soumettre(id);
          setEnvoyee({ id, numero: r.numero });
          window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
          setEnvoi(null);
        }
      },
    });
    if (!ok) setEnvoi(null);
  }

  const correction = existante?.statut === "RETOURNEE";
  const apparition = (ordre: number) => ({ className: "motion-safe:animate-[achats-monte_420ms_cubic-bezier(.2,.7,.3,1)_both]", style: { animationDelay: `${ordre * 70}ms` } });

  const boutons = (
    <>
      <Bouton type="submit" chargement={envoi === "envoyer"} disabled={!!envoi} className="w-full h-11">
        {correction ? "Renvoyer ma demande" : "Envoyer ma demande"}
      </Bouton>
      <Bouton type="button" variante="secondaire" chargement={envoi === "brouillon"} disabled={!!envoi} onClick={() => void brouillon()} className="w-full h-11">
        Finir plus tard
      </Bouton>
    </>
  );

  return (
    <form
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] items-start"
      onSubmit={(e) => {
        e.preventDefault();
        void envoyer();
      }}
    >
      <div className="flex flex-col gap-5 min-w-0">
        {correction && existante?.motifEnCours && (
          <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 p-4 text-sm text-amber-900">
            <p className="font-bold">À corriger :</p>
            <p className="mt-1 whitespace-pre-line">« {existante.motifEnCours.motif} »</p>
          </div>
        )}

        {/* 1. Quoi */}
        <div {...apparition(0)}>
          <Etape numero={1} titre="De quoi avez-vous besoin ?" faite={q1}>
            <div className="flex flex-col gap-5">
              {lignes.map((l, i) => {
                const modele = CATALOGUE.find((m) => m.id === l.modele);
                return (
                  <fieldset key={l.cle} className={lignes.length > 1 ? "border-t border-slate-100 pt-5 first:border-0 first:pt-0" : ""}>
                    <legend className="sr-only">Objet {i + 1}</legend>
                    {lignes.length > 1 && (
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-[12px] font-bold text-slate-500">Objet {i + 1}</span>
                        <button type="button" onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} className="text-[12px] font-bold text-slate-500 hover:text-red-700">
                          Retirer
                        </button>
                      </div>
                    )}
                    <div role="radiogroup" aria-label="Matériel" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {CATALOGUE.map((m) => {
                        const choisi = l.modele === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={choisi}
                            onClick={() => maj(l.cle, { modele: m.id })}
                            className={`group relative h-[88px] flex flex-col items-center justify-center gap-2 border text-center transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A] ${
                              choisi
                                ? "border-[#F0822A] bg-orange-50/70 text-[#C25E00] shadow-[inset_0_0_0_1px_#F0822A]"
                                : "border-slate-200 bg-white text-slate-500 hover:border-slate-400 hover:text-slate-800 hover:-translate-y-0.5"
                            }`}
                          >
                            <span className={`transition-transform duration-200 ${choisi ? "scale-110" : "group-hover:scale-105"}`}>{m.icone}</span>
                            <span className={`text-[12px] font-bold leading-tight px-1 ${choisi ? "text-slate-900" : ""}`}>{m.libelle}</span>
                            {choisi && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 flex items-center justify-center bg-[#F0822A] text-white motion-safe:animate-[caisse-pop_260ms_ease-out]" aria-hidden>
                                <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="4">
                                  <path d="M5 12l5 5L20 7" />
                                </svg>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {modele && (
                      <div key={modele.id} className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_8.5rem] motion-safe:animate-[achats-deplie_240ms_ease-out_both]">
                        {modele.id === "autre" ? (
                          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:col-span-1">
                            <input className={CLASSE_CHAMP} value={l.designation} maxLength={200} placeholder="Quel matériel ?" aria-label="Quel matériel ?" onChange={(e) => maj(l.cle, { designation: e.target.value })} autoFocus />
                            <select aria-label="Type" className={CLASSE_CHAMP} value={l.categorieId || categorieDe(l)} onChange={(e) => maj(l.cle, { categorieId: e.target.value })}>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.libelle}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <input className={CLASSE_CHAMP} value={l.specifications} maxLength={1000} placeholder={`Une précision ? ${modele.aide}`} aria-label="Précision (facultatif)" onChange={(e) => maj(l.cle, { specifications: e.target.value })} />
                        )}
                        <div className="flex h-10 border border-slate-300 bg-white" aria-label="Quantité">
                          <button type="button" aria-label="Un de moins" onClick={() => maj(l.cle, { quantite: Math.max(1, l.quantite - 1) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-30" disabled={l.quantite <= 1}>
                            −
                          </button>
                          <span className="flex-1 flex items-center justify-center text-sm font-black text-slate-900 border-x border-slate-200 tabular-nums">{l.quantite}</span>
                          <button type="button" aria-label="Un de plus" onClick={() => maj(l.cle, { quantite: Math.min(999, l.quantite + 1) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                            +
                          </button>
                        </div>
                      </div>
                    )}
                  </fieldset>
                );
              })}
              {lignes.length < 20 && lignes.every((l) => l.modele) && (
                <button type="button" onClick={() => setLignes((ls) => [...ls, ligneVide()])} className="self-start text-[13px] font-bold text-[#C25E00] hover:underline">
                  + Autre chose
                </button>
              )}
            </div>
          </Etape>
        </div>

        {/* 2. Pourquoi */}
        <div {...apparition(1)}>
          <Etape numero={2} titre="Pourquoi ?" faite={q2}>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {RAISONS.map((r) => {
                  const pris = justification.startsWith(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        setJustification((j) => {
                          const reste = RAISONS.reduce((t, x) => (t.startsWith(`${x}.`) ? t.slice(x.length + 1).trim() : t), j);
                          return `${r}. ${reste}`.trim();
                        })
                      }
                      className={`px-3 h-8 border text-[12px] font-semibold transition-colors ${pris ? "border-[#F0822A] bg-orange-50 text-[#C25E00]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"}`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
              <textarea
                aria-label="Pourquoi en avez-vous besoin ?"
                className={`${CLASSE_CHAMP} min-h-24`}
                value={justification}
                maxLength={2000}
                placeholder="En quelques mots"
                onChange={(e) => setJustification(e.target.value)}
              />
            </div>
          </Etape>
        </div>

        {/* 3. Quand */}
        <div {...apparition(2)}>
          <Etape numero={3} titre="Pour quand ?" faite>
            <div className="flex flex-col gap-4">
              <div role="radiogroup" aria-label="Urgence" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {URGENCES.map((u) => {
                  const choisi = urgence === u.code;
                  const rouge = u.code === "HAUTE" || u.code === "CRITIQUE";
                  return (
                    <label
                      key={u.code}
                      className={`border px-3 py-2.5 cursor-pointer transition-all duration-200 ${
                        choisi ? (rouge ? "border-red-500 bg-red-50/70 shadow-[inset_0_0_0_1px_#ef4444]" : "border-[#F0822A] bg-orange-50/70 shadow-[inset_0_0_0_1px_#F0822A]") : "border-slate-200 bg-white hover:border-slate-400"
                      }`}
                    >
                      <input type="radio" name="urgence" className="sr-only" checked={choisi} onChange={() => setUrgence(u.code)} />
                      <span className={`block text-[13px] font-bold ${choisi ? (rouge ? "text-red-700" : "text-slate-900") : "text-slate-700"}`}>{u.libelle}</span>
                      <span className="block text-[11px] text-slate-500">{u.aide}</span>
                    </label>
                  );
                })}
              </div>
              <label className="flex items-center gap-3 text-[13px] text-slate-600">
                Avant le
                <input type="date" className={`${CLASSE_CHAMP} max-w-[11rem]`} min={aujourdhuiIso()} value={dateSouhaitee} onChange={(e) => setDateSouhaitee(e.target.value)} />
                <span className="text-slate-400">(facultatif)</span>
              </label>
            </div>
          </Etape>
        </div>

        {erreurs.length > 0 && (
          <div role="alert" className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 p-4 flex gap-3 text-sm text-red-800 motion-safe:animate-[achats-deplie_200ms_ease-out]">
            <IconeAttention className="shrink-0 text-red-600" />
            <ul className="flex flex-col gap-1">
              {erreurs.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="lg:hidden flex flex-col gap-2 sticky bottom-0 -mx-4 px-4 py-3 bg-white/95 backdrop-blur border-t border-slate-200">{boutons}</div>
      </div>

      {/* Le circuit, en un coup d'œil */}
      <aside className="hidden lg:block lg:sticky lg:top-20">
        <section className="bg-white border border-slate-200">
          <div className="px-5 pt-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-bold text-slate-900">Votre demande</p>
              <p className="text-[12px] font-bold text-slate-500 tabular-nums">{faites} / 3</p>
            </div>
            <span className="mt-2 block h-1 bg-slate-100">
              <span className="block h-full bg-[#F0822A] transition-[width] duration-500 ease-out" style={{ width: `${(faites / 3) * 100}%` }} />
            </span>
          </div>
          <Circuit rh={rhRequise} etapeCourante={0} />
          <div className="px-5 pb-5 flex flex-col gap-2">{boutons}</div>
        </section>
      </aside>
    </form>
  );
}

/** Le chemin de la demande, sans phrases ni noms */
function Circuit({ rh, etapeCourante }: { rh: boolean; etapeCourante: number }) {
  const etapes = ["Vous", "Votre responsable", ...(rh ? ["Ressources humaines"] : []), "Achats : le prix", "Finance : le budget", "Achats : la commande", "Vous recevez le matériel"];
  return (
    <ol className="px-5 py-5 flex flex-col">
      {etapes.map((e, i) => {
        const faite = i < etapeCourante;
        const courante = i === etapeCourante;
        return (
          <li key={e} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`w-3 h-3 mt-1 shrink-0 transition-colors duration-500 ${faite ? "bg-[#F0822A]" : courante ? "bg-slate-900 ring-4 ring-orange-100" : "bg-white border-2 border-slate-300"}`}
                style={{ transitionDelay: `${i * 120}ms` }}
              />
              {i < etapes.length - 1 && (
                <span aria-hidden className="relative w-0.5 flex-1 min-h-4 bg-slate-200 overflow-hidden">
                  {faite && <span className="absolute inset-0 bg-[#F0822A] origin-top motion-safe:animate-[achats-remplit_400ms_ease-out_both] [transform-origin:top]" style={{ animationDelay: `${i * 120}ms` }} />}
                </span>
              )}
            </div>
            <span className={`pb-3 text-[13px] leading-5 ${courante ? "font-bold text-slate-900" : faite ? "text-slate-700" : "text-slate-500"}`}>{e}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Après l'envoi : une confirmation nette, et la suite */
function Envoyee({ numero, id, rh }: { numero: string; id: string; rh: boolean }) {
  return (
    <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] max-w-2xl mx-auto w-full motion-safe:animate-[achats-monte_420ms_ease-out_both]">
      <div className="px-6 pt-10 pb-6 text-center">
        <span className="mx-auto w-16 h-16 flex items-center justify-center bg-[#F0822A] text-white motion-safe:animate-[caisse-pop_380ms_ease-out_both]">
          <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12l5 5L20 7" strokeDasharray="24" strokeDashoffset="24" className="motion-safe:animate-[achats-trait_420ms_ease-out_250ms_forwards] motion-reduce:[stroke-dashoffset:0]" />
          </svg>
        </span>
        <h2 className="mt-5 text-[24px] font-black tracking-tight text-slate-900">Demande envoyée</h2>
        <p className="mt-1 text-[14px] text-slate-600">
          Votre responsable l&apos;a reçue. Référence <span className="font-mono font-bold text-slate-800">{numero}</span>.
        </p>
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60">
        <div className="max-w-xs mx-auto">
          <Circuit rh={rh} etapeCourante={1} />
        </div>
      </div>
      <div className="p-6 flex flex-col sm:flex-row gap-2 justify-center">
        <Link href={`/achats/demandes/${id}`} className={`${LIEN_PRIMAIRE} h-11 px-6`}>
          Suivre ma demande
        </Link>
        <Link href="/achats" className={`${LIEN_SECONDAIRE} h-11 px-6`}>
          Retour à l&apos;accueil
        </Link>
      </div>
    </section>
  );
}

/** Une question du formulaire */
function Etape({ numero, titre, faite, children }: { numero: number; titre: string; faite?: boolean; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200">
      <div className="px-5 pt-5 flex items-center gap-3">
        <span className={`w-7 h-7 shrink-0 flex items-center justify-center text-[13px] font-black transition-colors duration-300 ${faite ? "bg-[#F0822A] text-white" : "bg-slate-900 text-white"}`}>
          {faite ? (
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 motion-safe:animate-[caisse-pop_260ms_ease-out]" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden>
              <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            numero
          )}
        </span>
        <h2 className="text-[17px] font-bold text-slate-900">{titre}</h2>
      </div>
      <div className="p-5 sm:pl-15">{children}</div>
    </section>
  );
}
