"use client";

// ============================================================
// Mes demandes : les dossiers en cours, pensés pour en avoir
// beaucoup. Recherche, filtres (état, type), tri, vue liste ou
// cartes, affichage progressif. Les filtres sont dans l'URL :
// retour arrière et lien partagé retrouvent la même vue.
// Les dossiers terminés sont dans l'Historique.
// ============================================================

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { caisseApi, type DemandeCaisse, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { CarteDossier, Chargement, EtatVide, Parcours } from "@/features/caisse/components/Elements";
import { IconeBillets, IconeDossiers, IconeFacture, IconeHistorique, IconeRecherche, IconeRemboursement } from "@/features/caisse/components/Icones";
import { LIBELLE_TYPE, STATUTS_CLOS, dateFr, fcfa, phraseStatut } from "@/features/caisse/utils";

// ── Les axes de filtre ──
type Etat = "tous" | "completer" | "validation" | "accordee";
type Tri = "priorite" | "recentes" | "anciennes" | "montant-desc" | "montant-asc";
type Vue = "liste" | "cartes";

const etatDe = (statut: string): Exclude<Etat, "tous"> =>
  statut === "BROUILLON" || statut === "RETOURNEE" ? "completer" : statut.startsWith("EN_VALIDATION") ? "validation" : "accordee";

const ETATS: { cle: Etat; libelle: string; pastille?: string }[] = [
  { cle: "tous", libelle: "Toutes" },
  { cle: "completer", libelle: "À compléter par vous", pastille: "bg-red-600" },
  { cle: "validation", libelle: "En validation", pastille: "bg-amber-500" },
  { cle: "accordee", libelle: "Accordées, en paiement", pastille: "bg-emerald-600" },
];
const TYPES: { cle: "tous" | TypeCaisse; libelle: string }[] = [
  { cle: "tous", libelle: "Tous les types" },
  { cle: "DEPENSE", libelle: "Factures" },
  { cle: "AVANCE", libelle: "Avances" },
  { cle: "REMBOURSEMENT", libelle: "Remboursements" },
];
const TRIS: { cle: Tri; libelle: string }[] = [
  { cle: "priorite", libelle: "À traiter d’abord" },
  { cle: "recentes", libelle: "Plus récentes" },
  { cle: "anciennes", libelle: "Plus anciennes" },
  { cle: "montant-desc", libelle: "Montant décroissant" },
  { cle: "montant-asc", libelle: "Montant croissant" },
];
const PAR_PAGE = 20;
const CLE_VUE = "caisse.mes-demandes.vue";

// Ce qui demande une action passe devant : renvoyée, argent prêt, brouillon, puis le reste
const RANG: Record<string, number> = { RETOURNEE: 0, PIECE_EDITEE: 1, BROUILLON: 2 };
const rang = (d: DemandeCaisse) => RANG[d.statut] ?? 3;
const date = (d: DemandeCaisse) => new Date(d.soumiseLe ?? d.createdAt).getTime();

/** Où en est la demande, en quelques mots (colonne de la vue liste) */
function etatCourt(d: DemandeCaisse): string {
  switch (d.statut) {
    case "BROUILLON": return "Brouillon, pas encore envoyé";
    case "RETOURNEE": return "Renvoyée : à corriger";
    case "EN_VALIDATION_SUPERIEUR": return d.superieurNom ? `Chez ${d.superieurNom}` : "Chez votre responsable";
    case "EN_VALIDATION_TRESORERIE": return "À la Trésorerie";
    case "EN_VALIDATION_DFC": return "À la DFC";
    case "EN_VALIDATION_DG": return "À la Direction générale";
    case "APPROUVEE": return "Accordée, pièce en préparation";
    case "PIECE_EDITEE": return "Argent prêt à la caisse";
    case "FONDS_DECAISSES": return "Argent remis, bon à archiver";
    case "BON_ARCHIVE": return "En comptabilisation";
    default: return phraseStatut(d);
  }
}

/** L'action attendue du demandeur sur un dossier, quand il y en a une */
function appel(d: DemandeCaisse): { texte: string; bouton: string; urgent: boolean } | null {
  if (d.statut === "RETOURNEE") return { texte: "Le motif du refus est indiqué dans le dossier.", bouton: "Corriger et renvoyer", urgent: true };
  if (d.statut === "BROUILLON") return { texte: "Terminez-le et envoyez-le pour lancer la validation.", bouton: "Reprendre le brouillon", urgent: false };
  if (d.statut === "PIECE_EDITEE")
    return d.beneficiaire
      ? { texte: `La caisse peut remettre l’argent à ${d.beneficiaire}, contre signature du bon.`, bouton: "Voir la pièce", urgent: false }
      : { texte: "Votre argent est prêt : passez à la caisse pour le retirer et signer le bon.", bouton: "Voir la pièce", urgent: true };
  return null;
}

export default function MesDemandesCaissePage() {
  return (
    <React.Suspense fallback={<Chargement />}>
      <MesDemandesCaisse />
    </React.Suspense>
  );
}

function MesDemandesCaisse() {
  const { profil } = useCaisse();
  const router = useRouter();
  const chemin = usePathname();
  const params = useSearchParams();

  // Filtres lus dans l'URL
  const etat = (ETATS.some((e) => e.cle === params.get("etat")) ? params.get("etat") : "tous") as Etat;
  const type = (TYPES.some((t) => t.cle === params.get("type")) ? params.get("type") : "tous") as "tous" | TypeCaisse;
  const tri = (TRIS.some((t) => t.cle === params.get("tri")) ? params.get("tri") : "priorite") as Tri;
  const q = params.get("q") ?? "";
  const changer = (cle: string, valeur: string, defaut: string) => {
    const p = new URLSearchParams(params.toString());
    if (valeur === defaut || valeur === "") p.delete(cle);
    else p.set(cle, valeur);
    const chaine = p.toString();
    router.replace(`${chemin}${chaine ? `?${chaine}` : ""}`, { scroll: false });
  };

  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  const [saisie, setSaisie] = useState(q);
  // Choix d'affichage retenu d'une visite à l'autre (la liste n'est rendue qu'après chargement, côté navigateur)
  const [vue, setVue] = useState<Vue | null>(() => (typeof window === "undefined" ? null : (localStorage.getItem(CLE_VUE) as Vue | null)));
  const [limite, setLimite] = useState(PAR_PAGE);

  useEffect(() => {
    caisseApi.lister("mes").then(setListe).catch((e) => toast.depuisErreur(e, "Vos demandes n’ont pas pu être chargées."));
  }, []);

  // La recherche s'applique après une courte pause de frappe
  useEffect(() => {
    const t = window.setTimeout(() => { if (saisie !== q) changer("q", saisie.trim(), ""); }, 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saisie]);

  // Retour à la première page quand les filtres changent
  const signature = `${etat}|${type}|${tri}|${q}`;
  const [signatureVue, setSignatureVue] = useState(signature);
  if (signature !== signatureVue) {
    setSignatureVue(signature);
    setLimite(PAR_PAGE);
  }

  const enCours = useMemo(() => (liste ?? []).filter((d) => !STATUTS_CLOS.includes(d.statut)), [liste]);
  const nbClos = (liste ?? []).length - enCours.length;

  // Vue par défaut : cartes s'il y a peu de dossiers, liste au-delà ; le choix de la personne est retenu
  const vueEffective: Vue = vue ?? (enCours.length > 6 ? "liste" : "cartes");
  const choisirVue = (v: Vue) => { setVue(v); localStorage.setItem(CLE_VUE, v); };

  const filtrees = useMemo(() => {
    const recherche = q.trim().toLowerCase();
    const r = enCours.filter(
      (d) =>
        (etat === "tous" || etatDe(d.statut) === etat) &&
        (type === "tous" || d.type === type) &&
        (!recherche || [d.motif, d.reference, d.beneficiaire ?? "", d.piece?.numero ?? ""].some((v) => v.toLowerCase().includes(recherche))),
    );
    const comparer: Record<Tri, (a: DemandeCaisse, b: DemandeCaisse) => number> = {
      priorite: (a, b) => rang(a) - rang(b) || date(b) - date(a),
      recentes: (a, b) => date(b) - date(a),
      anciennes: (a, b) => date(a) - date(b),
      "montant-desc": (a, b) => b.montant - a.montant,
      "montant-asc": (a, b) => a.montant - b.montant,
    };
    return r.sort(comparer[tri]);
  }, [enCours, etat, type, tri, q]);

  // Compteurs : chaque axe compte en tenant compte des autres filtres, pour ne jamais proposer un choix vide sans le dire
  const compterEtat = (e: Etat) => enCours.filter((d) => (e === "tous" || etatDe(d.statut) === e) && (type === "tous" || d.type === type)).length;
  const compterType = (t: "tous" | TypeCaisse) => enCours.filter((d) => (t === "tous" || d.type === t) && (etat === "tous" || etatDe(d.statut) === etat)).length;
  const total = filtrees.filter((d) => d.statut !== "BROUILLON").reduce((s, d) => s + d.montant, 0);
  const filtreActif = etat !== "tous" || type !== "tous" || q !== "";
  const effacer = () => { setSaisie(""); router.replace(chemin, { scroll: false }); };
  const affichees = filtrees.slice(0, limite);

  return (
    <div className="max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Mes demandes</h1>
          <p className="text-sm text-slate-500 mt-1">Vos demandes en cours, de l’envoi jusqu’au paiement. Une fois réglée et comptabilisée, une demande passe dans l’historique.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/caisse/historique" className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50">
            <IconeHistorique taille={16} /> Historique{nbClos > 0 ? ` (${nbClos})` : ""}
          </Link>
          <Link href="/caisse/nouvelle" className="inline-flex items-center px-4 py-2.5 text-sm font-bold text-white bg-[#F0822A] hover:bg-[#D96F1D]">
            Nouvelle demande
          </Link>
        </div>
      </header>

      {!liste ? (
        <Chargement />
      ) : enCours.length === 0 ? (
        <EtatVide
          icone={<IconeDossiers taille={26} />}
          titre="Aucune demande en cours"
          texte={nbClos > 0 ? "Toutes vos demandes sont terminées. Vous les retrouvez dans l’historique." : "Vos demandes apparaîtront ici avec leur avancement : qui doit valider, quand l’argent est prêt."}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/caisse/nouvelle" className="px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#D96F1D]">Faire une demande</Link>
              {nbClos > 0 && <Link href="/caisse/historique" className="px-4 py-2 text-sm font-semibold border border-slate-300 bg-white hover:bg-slate-50">Voir l’historique ({nbClos})</Link>}
            </div>
          }
        />
      ) : (
        <>
          {/* État : onglets avec compteurs */}
          <div role="tablist" aria-label="État des demandes" className="flex overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-slate-200 mb-4">
            {ETATS.map((e) => {
              const actif = etat === e.cle;
              const n = compterEtat(e.cle);
              return (
                <button
                  key={e.cle}
                  type="button"
                  role="tab"
                  aria-selected={actif}
                  onClick={() => changer("etat", e.cle, "tous")}
                  className={`shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:bg-slate-100 ${
                    actif ? "shadow-[inset_0_-2px_0_#F0822A] text-slate-900" : "text-slate-500 hover:text-slate-800 hover:shadow-[inset_0_-2px_0_#CBD5E1]"
                  }`}
                >
                  {e.pastille && <span className={`w-2 h-2 ${e.pastille}`} aria-hidden />}
                  {e.libelle}
                  <span className={`tabular-nums text-xs px-1.5 py-0.5 ${e.cle === "completer" && n > 0 ? "bg-red-600 text-white" : actif ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}`}>{n}</span>
                </button>
              );
            })}
            {/* Réglées et comptabilisées (ou annulées) : elles quittent cette page pour l'historique */}
            <Link
              href="/caisse/historique"
              title="Les demandes réglées et comptabilisées, ou annulées, passent dans l'historique"
              className="shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-500 hover:text-slate-800 hover:shadow-[inset_0_-2px_0_#CBD5E1] focus:outline-none focus-visible:bg-slate-100"
            >
              <span className="w-2 h-2 bg-slate-400" aria-hidden />
              Terminées
              <span className="tabular-nums text-xs px-1.5 py-0.5 bg-slate-100 text-slate-600">{nbClos}</span>
              <span aria-hidden className="text-slate-400">→</span>
            </Link>
          </div>

          {/* Recherche, type, tri, vue */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <label className="flex-1 min-w-56 flex items-center gap-2 bg-white border border-slate-300 focus-within:border-[#F0822A] px-3">
              <IconeRecherche taille={16} className="text-slate-400 shrink-0" />
              <span className="sr-only">Rechercher</span>
              <input
                type="search"
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                placeholder="Motif, référence, bénéficiaire…"
                className="flex-1 min-w-0 py-2 text-sm bg-transparent focus:outline-none"
              />
            </label>
            <Selection libelle="Type" valeur={type} options={TYPES.map((t) => ({ cle: t.cle, libelle: `${t.libelle} (${compterType(t.cle)})` }))} onChange={(v) => changer("type", v, "tous")} />
            <Selection libelle="Trier" valeur={tri} options={TRIS} onChange={(v) => changer("tri", v, "priorite")} />
            <div role="radiogroup" aria-label="Affichage" className="flex border border-slate-300 bg-white">
              {(["liste", "cartes"] as Vue[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={vueEffective === v}
                  onClick={() => choisirVue(v)}
                  className={`px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F0822A] ${vueEffective === v ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {v === "liste" ? "Liste" : "Cartes"}
                </button>
              ))}
            </div>
          </div>

          {/* Résumé de la sélection */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-sm text-slate-500" aria-live="polite">
            <span>
              <span className="font-semibold text-slate-800 tabular-nums">{filtrees.length}</span> demande{filtrees.length > 1 ? "s" : ""}
              {filtrees.length > 0 && <> · <span className="tabular-nums">{fcfa(total)}</span> en cours</>}
            </span>
            {filtreActif && <button type="button" onClick={effacer} className="font-bold text-[#C25E00] hover:underline">Effacer les filtres</button>}
          </div>

          {filtrees.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 p-8 text-center">
              <p className="font-bold text-slate-800">Aucune demande ne correspond</p>
              <p className="text-sm text-slate-500 mt-1">Modifiez la recherche ou les filtres.</p>
              <button type="button" onClick={effacer} className="mt-3 text-sm font-bold text-[#C25E00] hover:underline">Effacer les filtres</button>
            </div>
          ) : vueEffective === "liste" ? (
            <ListeDemandes demandes={affichees} moi={profil?.id} />
          ) : (
            <div className="flex flex-col gap-3">
              {affichees.map((d) => {
                const a = appel(d);
                return (
                  <CarteDossier
                    key={d.id}
                    d={d}
                    moi={profil?.id}
                    pied={
                      a && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className={`text-sm ${a.urgent ? "text-slate-900 font-semibold" : "text-slate-600"}`}>{a.texte}</p>
                          <Link href={`/caisse/demandes/${d.id}`} className={`shrink-0 px-4 py-2 text-sm font-bold ${a.urgent ? "bg-[#F0822A] text-white hover:bg-[#D96F1D]" : "bg-white border border-slate-300 text-slate-800 hover:bg-slate-50"}`}>
                            {a.bouton}
                          </Link>
                        </div>
                      )
                    }
                  />
                );
              })}
            </div>
          )}

          {filtrees.length > limite && (
            <div className="mt-4 flex flex-col items-center gap-1">
              <button type="button" onClick={() => setLimite((l) => l + PAR_PAGE)} className="px-5 py-2.5 text-sm font-semibold bg-white border border-slate-300 hover:bg-slate-50">
                Afficher {Math.min(PAR_PAGE, filtrees.length - limite)} de plus
              </button>
              <span className="text-xs text-slate-500 tabular-nums">{limite} sur {filtrees.length}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Selection<T extends string>({ libelle, valeur, options, onChange }: { libelle: string; valeur: T; options: { cle: T; libelle: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-2 bg-white border border-slate-300 focus-within:border-[#F0822A] pl-3 text-sm">
      <span className="text-slate-500">{libelle}</span>
      <select value={valeur} onChange={(e) => onChange(e.target.value as T)} className="py-2 pr-2 bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer">
        {options.map((o) => <option key={o.cle} value={o.cle}>{o.libelle}</option>)}
      </select>
    </label>
  );
}

function IconeType({ type }: { type: TypeCaisse }) {
  return type === "AVANCE" ? <IconeBillets /> : type === "REMBOURSEMENT" ? <IconeRemboursement /> : <IconeFacture />;
}

/* ── Vue liste : une ligne par demande, lisible même à cinquante ── */
function ListeDemandes({ demandes, moi }: { demandes: DemandeCaisse[]; moi?: string }) {
  return (
    <div className="bg-white border border-slate-200">
      <div className="hidden md:grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_8rem_7rem_10rem] gap-4 px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-500">
        <span>Demande</span>
        <span>Où en est-elle</span>
        <span className="text-right">Montant</span>
        <span>Envoyée le</span>
        <span className="sr-only">Action</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {demandes.map((d) => {
          const a = appel(d);
          const urgent = d.statut === "RETOURNEE";
          return (
            <li key={d.id} className={`relative grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_8rem_7rem_10rem] gap-x-4 gap-y-2 px-4 py-3 items-center hover:bg-[#FFF6EE] transition-colors ${urgent ? "shadow-[inset_3px_0_0_#DC2626]" : ""}`}>
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 shrink-0 flex items-center justify-center bg-orange-50 text-[#F0822A]"><IconeType type={d.type} /></span>
                <div className="min-w-0">
                  {/* le lien couvre toute la ligne ; le bouton d'action reste cliquable au-dessus */}
                  <Link href={`/caisse/demandes/${d.id}`} className="block text-sm font-bold text-slate-900 truncate after:absolute after:inset-0 focus:outline-none focus-visible:underline">
                    {d.motif}
                  </Link>
                  <p className="text-xs text-slate-500 truncate">{LIBELLE_TYPE[d.type]} · {d.reference}{d.beneficiaire ? ` · ${d.beneficiaire}` : ""}</p>
                </div>
              </div>
              <div className="min-w-0">
                <p className={`text-xs mb-1.5 truncate ${urgent ? "text-red-700 font-semibold" : "text-slate-700"}`} title={phraseStatut(d, moi)}>{etatCourt(d)}</p>
                <Parcours d={d} compact sansLibelle />
              </div>
              <p className="md:text-right text-sm font-extrabold tabular-nums whitespace-nowrap">{fcfa(d.montant)}</p>
              <p className="text-xs text-slate-500 tabular-nums">{d.soumiseLe ? dateFr(d.soumiseLe) : "Non envoyée"}</p>
              <div className="md:text-right">
                {a && (
                  <Link
                    href={`/caisse/demandes/${d.id}`}
                    className={`relative z-10 inline-block px-3 py-1.5 text-xs font-bold whitespace-nowrap ${a.urgent ? "bg-[#F0822A] text-white hover:bg-[#D96F1D]" : "bg-white border border-slate-300 text-slate-800 hover:bg-slate-50"}`}
                  >
                    {a.bouton}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
