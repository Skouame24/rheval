// ============================================================
// features/achats/components/FormulaireDemande.tsx
// Exprimer un besoin : articles, quantités, justification. Jamais de prix :
// c'est le service Achats qui le saisit, sur devis.
// Sert à la création, à la modification d'un brouillon et à la correction
// d'une demande renvoyée.
// ============================================================

"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { achatsApi, type CategorieArticle, type DetailDemandeAchat, type PersonneAnnuaire, type Urgence } from "@/lib/api/achats.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { Bouton, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { URGENCES, aujourdhuiIso } from "../libelles";
import { CLASSE_CHAMP, Champ, IconeCategorie } from "./Elements";

interface Ligne {
  cle: number;
  categorieId: string;
  designation: string;
  quantite: string;
  specifications: string;
}

let compteurLigne = 0;
const ligneVide = (categorieId = ""): Ligne => ({ cle: ++compteurLigne, categorieId, designation: "", quantite: "1", specifications: "" });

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
  const [pourAutrui, setPourAutrui] = useState(!!existante && existante.beneficiaireId !== existante.demandeurId);
  const [beneficiaire, setBeneficiaire] = useState<{ id: string; nom: string } | null>(
    existante && existante.beneficiaireId !== existante.demandeurId ? { id: existante.beneficiaireId, nom: existante.beneficiaireNom ?? "" } : null,
  );
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<PersonneAnnuaire[]>([]);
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

  useEffect(() => {
    if (!pourAutrui || recherche.trim().length < 2) return;
    let actif = true;
    const t = setTimeout(() => {
      achatsApi
        .annuaire(recherche)
        .then((r) => actif && setResultats(r.filter((p) => p.id_microsoft !== profil?.id)))
        .catch(() => actif && setResultats([]));
    }, 250);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [recherche, pourAutrui, profil?.id]);

  const rhRequise = useMemo(() => lignes.some((l) => categories?.find((c) => c.id === l.categorieId)?.validationRhRequise), [lignes, categories]);

  if (!categories || !profil) return <Chargement forme="dossier" />;

  const maj = (cle: number, champ: Partial<Ligne>) => setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...champ } : l)));

  function verifier(): string[] {
    const e: string[] = [];
    lignes.forEach((l, i) => {
      if (l.designation.trim().length < 2) e.push(`Article ${i + 1} : précisez ce dont vous avez besoin.`);
      const q = Number(l.quantite);
      if (!Number.isInteger(q) || q < 1 || q > 999) e.push(`Article ${i + 1} : quantité entre 1 et 999.`);
    });
    if (justification.trim().length < 10) e.push("Justification : expliquez à quoi servira ce matériel (10 caractères au moins).");
    if (pourAutrui && !beneficiaire) e.push("Choisissez la personne pour qui vous faites la demande.");
    if (dateSouhaitee && dateSouhaitee < aujourdhuiIso()) e.push("La date souhaitée ne peut pas être passée.");
    return e;
  }

  async function enregistrer(): Promise<string | null> {
    const saisie = {
      beneficiaireId: pourAutrui && beneficiaire ? beneficiaire.id : undefined,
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
      toast.succes("Brouillon enregistré. Il n'est visible que par vous.");
      router.push(`/achats/demandes/${id}`);
    } catch (err) {
      toast.depuisErreur(err, "Le brouillon n'a pas été enregistré.");
    } finally {
      setEnvoi(null);
    }
  }

  async function envoyer() {
    const e = verifier();
    if (!profil?.superieur) e.push("Aucun N+1 n'est renseigné pour vous : la demande ne peut pas être envoyée. Prévenez les ressources humaines.");
    setErreurs(e);
    if (e.length) return;
    const n1 = profil?.superieur?.nom ?? "votre N+1";
    const ok = await confirmer({
      titre: `Envoyer la demande à ${n1} ?`,
      points: [
        `${n1} reçoit une notification et valide le besoin.`,
        rhRequise ? "Les ressources humaines la vérifient ensuite." : "Pas de vérification RH pour ce matériel.",
        "Le service Achats chiffre ensuite, puis la Finance valide le budget.",
        "Vous ne pourrez plus la modifier, sauf si elle vous est renvoyée.",
      ],
      libelleConfirmer: `Envoyer à ${n1}`,
      action: async () => {
        setEnvoi("envoyer");
        try {
          const id = await enregistrer();
          if (!id) return;
          const r = await achatsApi.soumettre(id);
          toast.succes(`Demande ${r.numero} envoyée à ${n1}.`);
          router.push(`/achats/demandes/${id}`);
        } finally {
          setEnvoi(null);
        }
      },
    });
    if (!ok) setEnvoi(null);
  }

  const correction = existante?.statut === "RETOURNEE";
  const n1 = profil.superieur?.nom ?? "Votre N+1";
  const nbArticles = lignes.reduce((t, l) => t + (Number(l.quantite) || 0), 0);
  const parcours = [n1, ...(rhRequise ? ["Ressources humaines"] : []), "Service Achats (prix)", "Finance (budget)", "Service Achats (commande)"];
  const libelleEnvoyer = `${correction ? "Renvoyer" : "Envoyer"} à ${profil.superieur?.nom ?? "mon N+1"}`;
  const peuDeCategories = categories.length <= 6;

  const boutons = (
    <>
      <Bouton type="submit" chargement={envoi === "envoyer"} disabled={!!envoi} className="w-full h-11">
        {libelleEnvoyer}
      </Bouton>
      <Bouton type="button" variante="secondaire" chargement={envoi === "brouillon"} disabled={!!envoi} onClick={() => void brouillon()} className="w-full h-11">
        Enregistrer le brouillon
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
            <p className="font-bold">Renvoyée par {existante.motifEnCours.par ?? "le valideur"} : à corriger</p>
            <p className="mt-1 whitespace-pre-line">« {existante.motifEnCours.motif} »</p>
          </div>
        )}

        <Etape numero={1} titre="Le matériel" aide="Pas de prix à saisir : le service Achats consulte les fournisseurs et l'indique avec le devis.">
          <div className="flex flex-col gap-4">
            {lignes.map((l, i) => (
              <fieldset key={l.cle} className="border border-slate-200 bg-slate-50/50">
                <legend className="sr-only">Article {i + 1}</legend>
                <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-200 bg-white">
                  <span className="text-[12px] font-bold text-slate-500">Article {i + 1}</span>
                  {lignes.length > 1 && (
                    <button type="button" onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} className="text-[12px] font-bold text-slate-500 hover:text-red-700">
                      Retirer
                    </button>
                  )}
                </div>
                <div className="p-4 flex flex-col gap-4">
                  {peuDeCategories ? (
                    <div role="radiogroup" aria-label="Catégorie" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {categories.map((c) => {
                        const choisi = l.categorieId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="radio"
                            aria-checked={choisi}
                            onClick={() => maj(l.cle, { categorieId: c.id })}
                            className={`h-12 px-3 flex items-center gap-2.5 border text-left text-[13px] font-bold transition-colors ${
                              choisi ? "border-[#F0822A] bg-white text-slate-900 shadow-[inset_0_0_0_1px_#F0822A]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                            }`}
                          >
                            <span className={choisi ? "text-[#F0822A]" : "text-slate-400"}>
                              <IconeCategorie code={c.code} className="w-[18px] h-[18px]" />
                            </span>
                            <span className="truncate">{c.libelle}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <Champ libelle="Catégorie" requis>
                      <select className={CLASSE_CHAMP} value={l.categorieId} onChange={(e) => maj(l.cle, { categorieId: e.target.value })}>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.libelle}
                          </option>
                        ))}
                      </select>
                    </Champ>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_9rem] gap-4">
                    <Champ libelle="Article" requis>
                      <input className={CLASSE_CHAMP} value={l.designation} maxLength={200} placeholder="Ex. ordinateur portable 14 pouces" onChange={(e) => maj(l.cle, { designation: e.target.value })} />
                    </Champ>
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-bold text-slate-800">
                        Quantité<span className="text-[#C25E00]"> *</span>
                      </span>
                      <div className="flex h-10 border border-slate-300 bg-white focus-within:border-[#F0822A] focus-within:ring-2 focus-within:ring-orange-100">
                        <button type="button" aria-label="Retirer un" onClick={() => maj(l.cle, { quantite: String(Math.max(1, (Number(l.quantite) || 1) - 1)) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                          −
                        </button>
                        <input
                          aria-label="Quantité"
                          inputMode="numeric"
                          value={l.quantite}
                          onChange={(e) => maj(l.cle, { quantite: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                          className="w-full min-w-0 text-center text-sm font-bold text-slate-900 focus:outline-none border-x border-slate-200"
                        />
                        <button type="button" aria-label="Ajouter un" onClick={() => maj(l.cle, { quantite: String(Math.min(999, (Number(l.quantite) || 0) + 1)) })} className="w-10 text-lg font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                  <Champ libelle="Précisions" aide="Facultatif : ce qui aide le service Achats (taille d'écran, mémoire, modèle actuel…).">
                    <textarea className={`${CLASSE_CHAMP} min-h-16`} value={l.specifications} maxLength={1000} onChange={(e) => maj(l.cle, { specifications: e.target.value })} />
                  </Champ>
                </div>
              </fieldset>
            ))}
            {lignes.length < 20 && (
              <button
                type="button"
                onClick={() => setLignes((ls) => [...ls, ligneVide(categories[0]?.id)])}
                className="h-11 border border-dashed border-slate-300 text-[13px] font-bold text-slate-600 hover:border-[#F0822A] hover:text-[#C25E00] hover:bg-orange-50/40 transition-colors"
              >
                + Ajouter un autre article
              </button>
            )}
          </div>
        </Etape>

        <Etape numero={2} titre="Pourquoi et pour quand">
          <div className="flex flex-col gap-5">
            <Champ libelle="Justification" requis aide="À quoi servira ce matériel : poste, panne, arrivée d'un collaborateur…">
              <textarea className={`${CLASSE_CHAMP} min-h-28`} value={justification} maxLength={2000} onChange={(e) => setJustification(e.target.value)} />
            </Champ>
            <fieldset>
              <legend className="text-[13px] font-bold text-slate-800 mb-1.5">Urgence</legend>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {URGENCES.map((u, i) => {
                  const choisi = urgence === u.code;
                  return (
                    <label
                      key={u.code}
                      className={`relative border p-3 pt-4 cursor-pointer bg-white transition-colors ${choisi ? "border-[#F0822A] shadow-[inset_0_0_0_1px_#F0822A]" : "border-slate-200 hover:border-slate-400"}`}
                    >
                      <input type="radio" name="urgence" className="sr-only" checked={choisi} onChange={() => setUrgence(u.code)} />
                      <span aria-hidden className="absolute top-0 left-0 right-0 flex gap-0.5 p-0">
                        {[0, 1, 2, 3].map((n) => (
                          <span key={n} className={`h-1 flex-1 ${n <= i ? (i === 3 ? "bg-red-600" : i === 2 ? "bg-red-400" : "bg-[#F0822A]") : "bg-slate-100"}`} />
                        ))}
                      </span>
                      <span className={`block text-[13px] font-bold ${choisi ? "text-slate-900" : "text-slate-700"}`}>{u.libelle}</span>
                      <span className="block text-[12px] text-slate-500 mt-0.5">{u.aide}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <Champ libelle="Date souhaitée" aide="Facultatif.">
              <input type="date" className={`${CLASSE_CHAMP} max-w-[14rem]`} min={aujourdhuiIso()} value={dateSouhaitee} onChange={(e) => setDateSouhaitee(e.target.value)} />
            </Champ>
          </div>
        </Etape>

        <Etape numero={3} titre="Pour qui">
          <div className="grid sm:grid-cols-2 gap-2">
            {[
              { val: false, titre: "Pour moi", aide: "Le matériel vous sera remis." },
              { val: true, titre: "Pour un collaborateur", aide: "Arrivée, remplacement…" },
            ].map((o) => {
              const choisi = pourAutrui === o.val;
              return (
                <label key={o.titre} className={`border p-3 cursor-pointer bg-white transition-colors ${choisi ? "border-[#F0822A] shadow-[inset_0_0_0_1px_#F0822A]" : "border-slate-200 hover:border-slate-400"}`}>
                  <input type="radio" name="pour" className="sr-only" checked={choisi} onChange={() => setPourAutrui(o.val)} />
                  <span className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                    <span className={`w-3.5 h-3.5 border-2 ${choisi ? "border-[#F0822A] bg-[#F0822A] shadow-[inset_0_0_0_2px_white]" : "border-slate-300"}`} aria-hidden />
                    {o.titre}
                  </span>
                  <span className="block text-[12px] text-slate-500 mt-0.5 pl-5.5">{o.aide}</span>
                </label>
              );
            })}
          </div>
          {pourAutrui && (
            <div className="mt-4 flex flex-col gap-2 max-w-md">
              {beneficiaire ? (
                <div className="flex items-center justify-between border border-slate-200 bg-white px-3 h-11">
                  <span className="text-[13px] font-bold">{beneficiaire.nom}</span>
                  <button type="button" className="text-[12px] font-bold text-[#C25E00] hover:underline" onClick={() => setBeneficiaire(null)}>
                    Changer
                  </button>
                </div>
              ) : (
                <>
                  <input className={CLASSE_CHAMP} placeholder="Nom ou adresse e-mail" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher un collaborateur" />
                  {recherche.trim().length >= 2 && (
                    <ul className="border border-slate-200 bg-white divide-y divide-slate-100 max-h-56 overflow-y-auto text-sm">
                      {resultats.length === 0 && <li className="px-3 py-2 text-slate-500">Personne trouvée.</li>}
                      {resultats.map((p) => (
                        <li key={p.id_microsoft}>
                          <button
                            type="button"
                            className="w-full text-left px-3 py-2 hover:bg-orange-50"
                            onClick={() => {
                              setBeneficiaire({ id: p.id_microsoft, nom: p.nom });
                              setRecherche("");
                            }}
                          >
                            <span className="font-bold">{p.nom}</span>
                            <span className="text-xs text-slate-500 block">{[p.poste, p.departement].filter(Boolean).join(", ") || p.email}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <p className="text-[12px] text-slate-500">C&apos;est votre N+1 qui valide, et c&apos;est cette personne qui recevra le matériel.</p>
            </div>
          )}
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

      {/* Récapitulatif : ce qui va se passer */}
      <aside className="hidden lg:block lg:sticky lg:top-20">
        <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A]">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-[15px] font-bold text-slate-900">Votre demande</h2>
            <p className="text-[12px] text-slate-500 mt-0.5">
              {nbArticles} article{nbArticles > 1 ? "s" : ""}
              {lignes.some((l) => l.designation.trim()) ? ` : ${lignes.map((l) => l.designation.trim()).filter(Boolean).join(", ")}` : ""}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] font-bold text-slate-700 mb-3">Elle passera par</p>
            <ol className="flex flex-col">
              {parcours.map((qui, i) => (
                <li key={`${qui}-${i}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`w-2.5 h-2.5 mt-1 shrink-0 ${i === 0 ? "bg-[#F0822A]" : "bg-white border-2 border-slate-300"}`} />
                    {i < parcours.length - 1 && <span aria-hidden className="w-px flex-1 min-h-3 bg-slate-200" />}
                  </div>
                  <p className={`pb-2.5 text-[13px] leading-5 ${i === 0 ? "font-bold text-slate-900" : "text-slate-600"}`}>{qui}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="px-5 pb-5 flex flex-col gap-2">{boutons}</div>
        </section>
      </aside>
    </form>
  );
}

/** Une étape numérotée du formulaire */
function Etape({ numero, titre, aide, children }: { numero: number; titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200">
      <div className="px-5 py-4 flex items-start gap-3 border-b border-slate-100">
        <span className="w-7 h-7 shrink-0 flex items-center justify-center bg-slate-900 text-white text-[12px] font-black">{numero}</span>
        <div>
          <h2 className="text-[15px] font-bold text-slate-900 leading-7">{titre}</h2>
          {aide && <p className="text-[12px] text-slate-500">{aide}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
