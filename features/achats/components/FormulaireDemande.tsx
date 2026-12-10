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
import { Bouton, Carte, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { URGENCES, aujourdhuiIso } from "../libelles";
import { CLASSE_CHAMP, Champ } from "./Elements";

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

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void envoyer();
      }}
    >
      {correction && existante?.motifEnCours && (
        <div className="bg-amber-50 border border-amber-300 p-4 text-sm text-amber-900">
          <p className="font-bold">Renvoyée par {existante.motifEnCours.par ?? "le valideur"} : à corriger</p>
          <p className="mt-1 whitespace-pre-line">« {existante.motifEnCours.motif} »</p>
        </div>
      )}

      <Carte titre="Ce dont vous avez besoin">
        <div className="flex flex-col gap-4">
          {lignes.map((l, i) => (
            <fieldset key={l.cle} className="border border-slate-200 p-4 flex flex-col gap-3">
              <legend className="px-1 text-xs font-bold text-slate-500">Article {i + 1}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr_6rem] gap-3">
                <Champ libelle="Catégorie" requis>
                  <select className={CLASSE_CHAMP} value={l.categorieId} onChange={(e) => maj(l.cle, { categorieId: e.target.value })}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.libelle}
                      </option>
                    ))}
                  </select>
                </Champ>
                <Champ libelle="Article" requis>
                  <input className={CLASSE_CHAMP} value={l.designation} maxLength={200} placeholder="Ex. ordinateur portable" onChange={(e) => maj(l.cle, { designation: e.target.value })} />
                </Champ>
                <Champ libelle="Quantité" requis>
                  <input className={CLASSE_CHAMP} inputMode="numeric" value={l.quantite} onChange={(e) => maj(l.cle, { quantite: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
                </Champ>
              </div>
              <Champ libelle="Précisions" aide="Facultatif : caractéristiques utiles au service Achats (taille d'écran, mémoire, modèle actuel…).">
                <textarea className={`${CLASSE_CHAMP} min-h-16`} value={l.specifications} maxLength={1000} onChange={(e) => maj(l.cle, { specifications: e.target.value })} />
              </Champ>
              {lignes.length > 1 && (
                <button type="button" onClick={() => setLignes((ls) => ls.filter((x) => x.cle !== l.cle))} className="self-start text-xs font-bold text-red-700 hover:underline">
                  Retirer cet article
                </button>
              )}
            </fieldset>
          ))}
          {lignes.length < 20 && (
            <button
              type="button"
              onClick={() => setLignes((ls) => [...ls, ligneVide(categories[0]?.id)])}
              className="self-start px-3 py-2 text-sm font-bold border border-dashed border-[#F0822A] text-[#C25E00] hover:bg-orange-50"
            >
              + Ajouter un article
            </button>
          )}
          <p className="text-xs text-slate-500">Pas de prix à saisir : le service Achats consulte les fournisseurs et l&apos;indique avec le devis.</p>
        </div>
      </Carte>

      <Carte titre="Pourquoi et pour quand">
        <div className="flex flex-col gap-4">
          <Champ libelle="Justification" requis aide="Pourquoi ce matériel est nécessaire : poste, panne, arrivée d'un collaborateur…">
            <textarea className={`${CLASSE_CHAMP} min-h-28`} value={justification} maxLength={2000} onChange={(e) => setJustification(e.target.value)} />
          </Champ>
          <fieldset>
            <legend className="text-sm font-bold text-slate-800 mb-1.5">Urgence</legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {URGENCES.map((u) => (
                <label
                  key={u.code}
                  className={`border p-3 cursor-pointer text-sm ${urgence === u.code ? "border-[#F0822A] bg-orange-50" : "border-slate-200 hover:border-slate-400"}`}
                >
                  <input type="radio" name="urgence" className="sr-only" checked={urgence === u.code} onChange={() => setUrgence(u.code)} />
                  <span className="font-bold block">{u.libelle}</span>
                  <span className="text-xs text-slate-500">{u.aide}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Champ libelle="Date souhaitée" aide="Facultatif.">
            <input type="date" className={`${CLASSE_CHAMP} max-w-xs`} min={aujourdhuiIso()} value={dateSouhaitee} onChange={(e) => setDateSouhaitee(e.target.value)} />
          </Champ>
        </div>
      </Carte>

      <Carte titre="Pour qui">
        <div className="flex flex-col gap-3 text-sm">
          <label className="flex gap-2 items-center">
            <input type="radio" checked={!pourAutrui} onChange={() => setPourAutrui(false)} className="accent-[#F0822A]" />
            Pour moi
          </label>
          <label className="flex gap-2 items-center">
            <input type="radio" checked={pourAutrui} onChange={() => setPourAutrui(true)} className="accent-[#F0822A]" />
            Pour un collaborateur (arrivée, remplacement…)
          </label>
          {pourAutrui && (
            <div className="pl-6 flex flex-col gap-2 max-w-md">
              {beneficiaire ? (
                <div className="flex items-center justify-between border border-slate-200 px-3 py-2">
                  <span className="font-bold">{beneficiaire.nom}</span>
                  <button type="button" className="text-xs font-bold text-[#C25E00] hover:underline" onClick={() => setBeneficiaire(null)}>
                    Changer
                  </button>
                </div>
              ) : (
                <>
                  <input className={CLASSE_CHAMP} placeholder="Nom ou adresse e-mail" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
                  {recherche.trim().length >= 2 && (
                    <ul className="border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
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
              <p className="text-xs text-slate-500">C&apos;est votre N+1 qui valide, et c&apos;est cette personne qui recevra le matériel.</p>
            </div>
          )}
        </div>
      </Carte>

      {erreurs.length > 0 && (
        <div role="alert" className="bg-red-50 border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          <ul className="flex flex-col gap-1">
            {erreurs.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-3 justify-end sticky bottom-0 bg-[#F4F5F7] py-3 border-t border-slate-200 md:static md:border-0 md:py-0">
        <Bouton type="button" variante="secondaire" chargement={envoi === "brouillon"} disabled={!!envoi} onClick={() => void brouillon()}>
          Enregistrer le brouillon
        </Bouton>
        <Bouton type="submit" chargement={envoi === "envoyer"} disabled={!!envoi}>
          {correction ? "Renvoyer" : "Envoyer"} à {profil.superieur?.nom ?? "mon N+1"}
        </Bouton>
      </div>
    </form>
  );
}
