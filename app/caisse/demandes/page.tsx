"use client";

// ============================================================
// Mes demandes : uniquement ce qui est en cours, rangé selon
// ce que la personne doit faire. Les dossiers terminés sont
// dans l'Historique.
// ============================================================

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { CarteDossier, Chargement, EtatVide } from "@/features/caisse/components/Elements";
import { IconeDossiers, IconeHistorique } from "@/features/caisse/components/Icones";
import { STATUTS_CLOS, fcfa } from "@/features/caisse/utils";

type Groupe = "completer" | "validation" | "accordee";

const GROUPE_DE = (statut: string): Groupe =>
  statut === "BROUILLON" || statut === "RETOURNEE" ? "completer" : statut.startsWith("EN_VALIDATION") ? "validation" : "accordee";

const GROUPES: { cle: Groupe; titre: string; texte: string; accent: string }[] = [
  { cle: "completer", titre: "À compléter par vous", texte: "Ces demandes attendent une action de votre part avant de repartir.", accent: "bg-red-600" },
  { cle: "validation", titre: "En cours de validation", texte: "Rien à faire : vous êtes prévenu à chaque étape.", accent: "bg-amber-500" },
  { cle: "accordee", titre: "Accordées", texte: "L’argent est prêt ou déjà remis ; le dossier se clôture à la caisse et en comptabilité.", accent: "bg-emerald-600" },
];

const FILTRES: { cle: "TOUS" | TypeCaisse; libelle: string }[] = [
  { cle: "TOUS", libelle: "Toutes" },
  { cle: "DEPENSE", libelle: "Factures" },
  { cle: "AVANCE", libelle: "Avances" },
  { cle: "REMBOURSEMENT", libelle: "Remboursements" },
];

/** Ce que la personne doit faire, quand il y a quelque chose à faire */
function appel(d: DemandeCaisse): { texte: string; bouton: string; urgent: boolean } | null {
  if (d.statut === "RETOURNEE") return { texte: "Le motif du refus est indiqué dans le dossier.", bouton: "Corriger et renvoyer", urgent: true };
  if (d.statut === "BROUILLON") return { texte: "Terminez-le et envoyez-le pour lancer la validation.", bouton: "Reprendre le brouillon", urgent: false };
  if (d.statut === "PIECE_EDITEE")
    return d.beneficiaire
      ? { texte: `La caisse peut remettre l’argent à ${d.beneficiaire}, contre signature du bon.`, bouton: "Voir la pièce", urgent: false }
      : { texte: "Votre argent est prêt : passez à la caisse pour le retirer et signer le bon.", bouton: "Voir la pièce", urgent: true };
  return null;
}

export default function MesDemandesCaisse() {
  const { profil } = useCaisse();
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]["cle"]>("TOUS");

  useEffect(() => {
    caisseApi.lister("mes").then(setListe).catch((e) => toast.depuisErreur(e, "Vos demandes n’ont pas pu être chargées."));
  }, []);

  const enCours = useMemo(() => (liste ?? []).filter((d) => !STATUTS_CLOS.includes(d.statut)), [liste]);
  const nbClos = (liste ?? []).length - enCours.length;
  const visibles = filtre === "TOUS" ? enCours : enCours.filter((d) => d.type === filtre);
  const parGroupe = (g: Groupe) => visibles.filter((d) => GROUPE_DE(d.statut) === g);
  const compte = (g: Groupe) => enCours.filter((d) => GROUPE_DE(d.statut) === g).length;
  const total = enCours.filter((d) => d.statut !== "BROUILLON").reduce((s, d) => s + d.montant, 0);

  return (
    <div className="max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Mes demandes</h1>
          <p className="text-sm text-slate-500 mt-1">Vos demandes en cours, de l’envoi jusqu’à la remise de l’argent.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/caisse/historique" className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50">
            <IconeHistorique taille={16} /> Historique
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
          {/* Où en sont mes demandes, d'un coup d'œil */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 mb-6">
            {GROUPES.map((g) => (
              <a key={g.cle} href={`#${g.cle}`} className="bg-white px-4 py-3 hover:bg-slate-50 transition-colors">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className={`w-2 h-2 ${g.accent}`} aria-hidden />
                  {g.titre}
                </span>
                <span className={`block text-2xl font-extrabold tabular-nums mt-1 ${g.cle === "completer" && compte(g.cle) > 0 ? "text-red-700" : "text-slate-900"}`}>{compte(g.cle)}</span>
              </a>
            ))}
            <div className="bg-white px-4 py-3">
              <span className="text-xs font-semibold text-slate-500">Montant en cours</span>
              <span className="block text-2xl font-extrabold tabular-nums mt-1 text-slate-900 whitespace-nowrap">{fcfa(total)}</span>
            </div>
          </div>

          {/* Filtre par type */}
          <div role="tablist" aria-label="Type de demande" className="flex flex-wrap gap-2 mb-6">
            {FILTRES.map((f) => {
              const n = f.cle === "TOUS" ? enCours.length : enCours.filter((d) => d.type === f.cle).length;
              const actif = filtre === f.cle;
              return (
                <button
                  key={f.cle}
                  type="button"
                  role="tab"
                  aria-selected={actif}
                  onClick={() => setFiltre(f.cle)}
                  className={`px-3 py-1.5 text-sm font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A] ${
                    actif ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-300 text-slate-700 hover:border-slate-500"
                  }`}
                >
                  {f.libelle} <span className={`tabular-nums ${actif ? "text-white/70" : "text-slate-400"}`}>{n}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-8">
            {GROUPES.map((g) => {
              const dossiers = parGroupe(g.cle);
              if (dossiers.length === 0) return null;
              return (
                <section key={g.cle} id={g.cle} className="scroll-mt-4">
                  <div className="flex items-baseline gap-3 mb-3">
                    <span className={`w-1 self-stretch ${g.accent}`} aria-hidden />
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {g.titre} <span className="text-slate-400 font-semibold tabular-nums">{dossiers.length}</span>
                      </h2>
                      <p className="text-sm text-slate-500">{g.texte}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    {dossiers.map((d) => {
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
                                <Link
                                  href={`/caisse/demandes/${d.id}`}
                                  className={`shrink-0 px-4 py-2 text-sm font-bold ${a.urgent ? "bg-[#F0822A] text-white hover:bg-[#D96F1D]" : "bg-white border border-slate-300 text-slate-800 hover:bg-slate-50"}`}
                                >
                                  {a.bouton}
                                </Link>
                              </div>
                            )
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
            {visibles.length === 0 && <p className="text-sm text-slate-500 bg-white border border-dashed border-slate-300 p-6 text-center">Aucune demande en cours de ce type.</p>}
          </div>

          {nbClos > 0 && (
            <Link href="/caisse/historique" className="mt-8 flex items-center justify-between gap-3 bg-white border border-slate-200 px-5 py-4 hover:border-[#F0822A] transition-colors">
              <span className="flex items-center gap-3">
                <span className="w-9 h-9 flex items-center justify-center bg-slate-100 text-slate-600"><IconeHistorique /></span>
                <span>
                  <span className="block text-sm font-bold text-slate-900">Demandes terminées</span>
                  <span className="block text-xs text-slate-500">{nbClos} dossier{nbClos > 1 ? "s" : ""} réglé{nbClos > 1 ? "s" : ""} ou annulé{nbClos > 1 ? "s" : ""}, dans l’historique</span>
                </span>
              </span>
              <span className="text-sm font-bold text-[#C25E00]">Ouvrir</span>
            </Link>
          )}
        </>
      )}
    </div>
  );
}
