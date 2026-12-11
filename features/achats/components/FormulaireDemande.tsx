// ============================================================
// features/achats/components/FormulaireDemande.tsx
// Un salarié exprime SON besoin en matériel : quoi, pourquoi, quand.
// Jamais de prix : c'est le service Achats qui le trouve, sur devis.
// Sert à la création, à la modification d'un brouillon et à la correction
// d'une demande renvoyée.
// ============================================================

"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { achatsApi, type CategorieArticle, type DetailDemandeAchat, type Urgence } from "@/lib/api/achats.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { Bouton, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { URGENCES, aujourdhuiIso } from "../libelles";
import { CLASSE_CHAMP, IconeCategorie } from "./Elements";

interface Ligne {
  cle: number;
  categorieId: string;
  designation: string;
  quantite: string;
  specifications: string;
}

let compteurLigne = 0;
const ligneVide = (categorieId = ""): Ligne => ({ cle: ++compteurLigne, categorieId, designation: "", quantite: "1", specifications: "" });

/** Débuts de phrase pour aider à expliquer le besoin */
const RAISONS = ["Mon matériel actuel est en panne.", "Mon matériel est trop ancien et ralentit mon travail.", "Mon poste ou mes missions ont changé.", "Il me manque ce matériel pour travailler."];

export function FormulaireDemande({ existante }: { existante?: DetailDemandeAchat }) {
  const router = useRouter();
  const { profil } = useAchats();
  const [categories, setCategories] = useState<CategorieArticle[] | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>(() =>
    existante
      ? existante.lignes.map((l) => ({ cle: ++compteurLigne, categorieId: l.categorie.id, designation: l.designation, quantite: String(l.quantite), specifications: l.specifications ?? "" }))
      : [ligneVide()],
  );
  const [justification, setJustification] = useState(existante?.justification ?? "");
  const [urgence, setUrgence] = useState<Urgence>(existante?.urgence ?? "NORMALE");
  const [dateSouhaitee, setDateSouhaitee] = useState(existante?.dateSouhaitee?.slice(0, 10) ?? "");
  const [envoi, setEnvoi] = useState<"brouillon" | "envoyer" | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);
  // Brouillon déjà créé lors d'un envoi qui a échoué : on le réutilise, sans doublon
  const [idCree, setIdCree] = useState<string | null>(existante?.id ?? null);

  useEffect(() => {
    let actif = true;
    achatsApi
      .categories()
      .then((c) => {
        if (!actif) return;
        setCategories(c);
        setLignes((ls) => ls.map((l) => (l.categorieId ? l : { ...l, categorieId: c[0]?.id ?? "" })));
      })
      .catch((e) => toast.depuisErreur(e, "Impossible de charger les catégories."));
    return () => {
      actif = false;
    };
  }, []);

  const rhRequise = useMemo(() => lignes.some((l) => categories?.find((c) => c.id === l.categorieId)?.validationRhRequise), [lignes, categories]);

  if (!categories || !profil) return <Chargement forme="dossier" />;

  const maj = (cle: number, champ: Partial<Ligne>) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...champ } : l)));
  const responsable = profil.superieur?.nom ?? null;

  function verifier(): string[] {
    const e: string[] = [];
    lignes.forEach((l, i) => {
      const n = lignes.length > 1 ? `Article ${i + 1} : ` : "";
      if (l.designation.trim().length < 2) e.push(`${n}indiquez le matériel dont vous avez besoin.`);
      const q = Number(l.quantite);
      if (!Number.isInteger(q) || q < 1 || q > 999) e.push(`${n}la quantité doit être entre 1 et 999.`);
    });
    if (justification.trim().length < 10) e.push("Expliquez en une phrase pourquoi vous en avez besoin.");
    if (dateSouhaitee && dateSouhaitee < aujourdhuiIso()) e.push("La date souhaitée ne peut pas être déjà passée.");
    return e;
  }

  async function enregistrer(): Promise<string | null> {
    const saisie = {
      // Chaque salarié fait sa propre demande : on garde seulement le bénéficiaire d'une ancienne demande corrigée
      beneficiaireId: existante && existante.beneficiaireId !== existante.demandeurId ? existante.beneficiaireId : undefined,
      justification: justification.trim(),
      urgence,
      dateSouhaitee: dateSouhaitee || null,
      lignes: lignes.map((l) => ({ categorieId: l.categorieId, designation: l.designation.trim(), quantite: Number(l.quantite), specifications: l.specifications.trim() || undefined })),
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
      toast.succes("Brouillon enregistré. Vous seul le voyez, vous pourrez l'envoyer plus tard.");
      router.push(`/achats/demandes/${id}`);
    } catch (err) {
      toast.depuisErreur(err, "Le brouillon n'a pas été enregistré.");
    } finally {
      setEnvoi(null);
    }
  }

  async function envoyer() {
    const e = verifier();
    if (!responsable) e.push("Votre responsable n'est pas renseigné dans l'annuaire : la demande ne peut pas partir. Prévenez les ressources humaines.");
    setErreurs(e);
    if (e.length) return;
    const ok = await confirmer({
      titre: `Envoyer votre demande à ${responsable} ?`,
      points: [
        `${responsable} est prévenu et confirme votre besoin.`,
        "Le service Achats cherche ensuite le prix, puis la Finance valide le budget.",
        "Vous suivez chaque étape depuis l'accueil, et vous êtes prévenu à chaque changement.",
      ],
      libelleConfirmer: "Envoyer ma demande",
      action: async () => {
        setEnvoi("envoyer");
        try {
          const id = await enregistrer();
          if (!id) return;
          const r = await achatsApi.soumettre(id);
          toast.succes(`Demande ${r.numero} envoyée à ${responsable}.`);
          router.push(`/achats/demandes/${id}`);
        } finally {
          setEnvoi(null);
        }
      },
    });
    if (!ok) setEnvoi(null);
  }

  const correction = existante?.statut === "RETOURNEE";
  const peuDeCategories = categories.length <= 6;
  const resume = lignes
    .filter((l) => l.designation.trim())
    .map((l) => `${Number(l.quantite) > 1 ? `${l.quantite} × ` : ""}${l.designation.trim()}`)
    .join(", ");

  const ensuite = [
    `${responsable ?? "Votre responsable"} confirme que vous en avez besoin.`,
    ...(rhRequise ? ["Les ressources humaines vérifient que ce matériel correspond à votre poste."] : []),
    "Le service Achats cherche le meilleur prix chez les fournisseurs.",
    "La Finance valide le budget.",
    "Le service Achats commande le matériel et vous le remet.",
  ];

  const boutons = (
    <>
      <Bouton type="submit" chargement={envoi === "envoyer"} disabled={!!envoi} className="w-full h-11">
        {correction ? "Renvoyer ma demande" : "Envoyer ma demande"}
      </Bouton>
      <Bouton type="button" variante="secondaire" chargement={envoi === "brouillon"} disabled={!!envoi} onClick={() => void brouillon()} className="w-full h-11">
        Finir plus tard (brouillon)
      </Bouton>
    </>
  );

  return (
    <form
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] items-start"
      onSubmit={(e) => {
        e.preventDefault();
        void envoyer();
      }}
    >
      <div className="flex flex-col gap-5 min-w-0">
        {correction && existante?.motifEnCours && (
          <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 p-4 text-sm text-amber-900">
            <p className="font-bold">{existante.motifEnCours.par ?? "Le valideur"} vous demande de corriger votre demande :</p>
            <p className="mt-1 whitespace-pre-line">« {existante.motifEnCours.motif} »</p>
          </div>
        )}

        {/* 1. Quoi */}
        <Etape numero={1} titre="De quel matériel avez-vous besoin ?">
          <div className="flex flex-col gap-4">
            {lignes.map((l, i) => (
              <fieldset key={l.cle} className={lignes.length > 1 ? "border border-slate-200 p-4" : ""}>
                <legend className="sr-only">Article {i + 1}</legend>
                {lignes.length > 1 && (
                  <div className="-mt-1 mb-3 flex items-center justify-between">
                    <span className="text-[12px] font-bold text-slate-500">Article {i + 1}</span>
                    <button type="button" onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} className="text-[12px] font-bold text-slate-500 hover:text-red-700">
                      Retirer
                    </button>
                  </div>
                )}
                <div className="flex flex-col gap-4">
                  {peuDeCategories ? (
                    <div role="radiogroup" aria-label="Type de matériel" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {categories.map((c) => {
                        const choisi = l.categorieId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="radio"
                            aria-checked={choisi}
                            onClick={() => maj(l.cle, { categorieId: c.id })}
                            className={`h-14 px-3 flex items-center gap-3 border text-left text-[13px] font-bold transition-colors ${
                              choisi ? "border-[#F0822A] bg-orange-50/60 text-slate-900 shadow-[inset_0_0_0_1px_#F0822A]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                            }`}
                          >
                            <span className={choisi ? "text-[#F0822A]" : "text-slate-400"}>
                              <IconeCategorie code={c.code} className="w-5 h-5" />
                            </span>
                            <span className="truncate">{c.libelle}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-bold text-slate-800">Type de matériel</span>
                      <select className={CLASSE_CHAMP} value={l.categorieId} onChange={(e) => maj(l.cle, { categorieId: e.target.value })}>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.libelle}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_9rem] gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-bold text-slate-800">Le matériel</span>
                      <input className={CLASSE_CHAMP} value={l.designation} maxLength={200} placeholder="Ex. un ordinateur portable" onChange={(e) => maj(l.cle, { designation: e.target.value })} />
                    </label>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-bold text-slate-800">Combien ?</span>
                      <div className="flex h-10 border border-slate-300 bg-white focus-within:border-[#F0822A] focus-within:ring-2 focus-within:ring-orange-100">
                        <button type="button" aria-label="Un de moins" onClick={() => maj(l.cle, { quantite: String(Math.max(1, (Number(l.quantite) || 1) - 1)) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                          −
                        </button>
                        <input
                          aria-label="Quantité"
                          inputMode="numeric"
                          value={l.quantite}
                          onChange={(e) => maj(l.cle, { quantite: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                          className="w-full min-w-0 text-center text-sm font-bold text-slate-900 focus:outline-none border-x border-slate-200"
                        />
                        <button type="button" aria-label="Un de plus" onClick={() => maj(l.cle, { quantite: String(Math.min(999, (Number(l.quantite) || 0) + 1)) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[13px] font-bold text-slate-800">
                      Des précisions ? <span className="font-normal text-slate-500">(facultatif)</span>
                    </span>
                    <textarea
                      className={`${CLASSE_CHAMP} min-h-16`}
                      value={l.specifications}
                      maxLength={1000}
                      placeholder="Ex. écran 14 pouces, 16 Go de mémoire, compatible avec mon poste actuel…"
                      onChange={(e) => maj(l.cle, { specifications: e.target.value })}
                    />
                  </label>
                </div>
              </fieldset>
            ))}
            {lignes.length < 20 && (
              <button
                type="button"
                onClick={() => setLignes((ls) => [...ls, ligneVide(categories[0]?.id)])}
                className="self-start text-[13px] font-bold text-[#C25E00] hover:underline"
              >
                + J&apos;ai besoin d&apos;autre chose aussi
              </button>
            )}
          </div>
        </Etape>

        {/* 2. Pourquoi */}
        <Etape numero={2} titre="Pourquoi en avez-vous besoin ?" aide={`Quelques mots suffisent : c'est ce que lira ${responsable ?? "votre responsable"}.`}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {RAISONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setJustification((j) => (j.includes(r) ? j : `${r}${j ? ` ${j}` : ""}`))}
                  className="px-3 py-1.5 border border-slate-200 bg-white text-[12px] font-semibold text-slate-600 hover:border-[#F0822A] hover:text-[#C25E00] transition-colors"
                >
                  {r}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Pourquoi en avez-vous besoin ?"
              className={`${CLASSE_CHAMP} min-h-28`}
              value={justification}
              maxLength={2000}
              placeholder="Ex. Mon ordinateur ne démarre plus correctement et je perds du temps chez les clients."
              onChange={(e) => setJustification(e.target.value)}
            />
          </div>
        </Etape>

        {/* 3. Quand */}
        <Etape numero={3} titre="Pour quand ?">
          <div className="flex flex-col gap-5">
            <div role="radiogroup" aria-label="Urgence" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {URGENCES.map((u) => {
                const choisi = urgence === u.code;
                const rouge = u.code === "HAUTE" || u.code === "CRITIQUE";
                return (
                  <label
                    key={u.code}
                    className={`border p-3 cursor-pointer transition-colors ${
                      choisi ? (rouge ? "border-red-500 bg-red-50/60 shadow-[inset_0_0_0_1px_#ef4444]" : "border-[#F0822A] bg-orange-50/60 shadow-[inset_0_0_0_1px_#F0822A]") : "border-slate-200 bg-white hover:border-slate-400"
                    }`}
                  >
                    <input type="radio" name="urgence" className="sr-only" checked={choisi} onChange={() => setUrgence(u.code)} />
                    <span className={`block text-[13px] font-bold ${choisi ? "text-slate-900" : "text-slate-700"}`}>{u.libelle}</span>
                    <span className="block text-[12px] text-slate-500 mt-0.5">{u.aide}</span>
                  </label>
                );
              })}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold text-slate-800">
                Une date à respecter ? <span className="font-normal text-slate-500">(facultatif)</span>
              </span>
              <input type="date" className={`${CLASSE_CHAMP} max-w-[14rem]`} min={aujourdhuiIso()} value={dateSouhaitee} onChange={(e) => setDateSouhaitee(e.target.value)} />
            </label>
          </div>
        </Etape>

        {erreurs.length > 0 && (
          <div role="alert" className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 p-4 flex gap-3 text-sm text-red-800">
            <IconeAttention className="shrink-0 text-red-600" />
            <ul className="flex flex-col gap-1">
              {erreurs.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Mobile : actions en bas */}
        <div className="lg:hidden flex flex-col gap-2 sticky bottom-0 -mx-4 px-4 py-3 bg-white/95 backdrop-blur border-t border-slate-200">{boutons}</div>
      </div>

      {/* Ce qui va se passer, en phrases simples */}
      <aside className="hidden lg:block lg:sticky lg:top-20">
        <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A]">
          <div className="px-5 py-4 border-b border-slate-100">
            <p className="text-[12px] text-slate-500">Vous demandez</p>
            <p className={`mt-0.5 text-[15px] font-bold ${resume ? "text-slate-900" : "text-slate-400"}`}>{resume || "Indiquez le matériel"}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[13px] font-bold text-slate-900 mb-3">Après l&apos;envoi</p>
            <ol className="flex flex-col gap-3">
              {ensuite.map((phrase, i) => (
                <li key={phrase} className="flex gap-3 text-[13px] leading-snug text-slate-600">
                  <span className="w-5 h-5 shrink-0 flex items-center justify-center bg-slate-100 text-[11px] font-black text-slate-700">{i + 1}</span>
                  <span>{phrase}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-[12px] text-slate-500">Vous êtes prévenu à chaque étape. Si quelque chose manque, la demande vous revient avec une explication.</p>
          </div>
          <div className="px-5 pb-5 flex flex-col gap-2">{boutons}</div>
        </section>
      </aside>
    </form>
  );
}

/** Une question du formulaire, numérotée */
function Etape({ numero, titre, aide, children }: { numero: number; titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200">
      <div className="px-5 pt-5 pb-1 flex items-start gap-3">
        <span className="w-7 h-7 shrink-0 flex items-center justify-center bg-[#F0822A] text-white text-[13px] font-black">{numero}</span>
        <div>
          <h2 className="text-[17px] font-bold text-slate-900 leading-7">{titre}</h2>
          {aide && <p className="text-[12px] text-slate-500">{aide}</p>}
        </div>
      </div>
      <div className="p-5 sm:pl-15">{children}</div>
    </section>
  );
}
