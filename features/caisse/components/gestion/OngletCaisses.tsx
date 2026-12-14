// ============================================================
// features/caisse/components/gestion/OngletCaisses.tsx
// Solde et mouvements : ce que la Trésorerie doit voir d'un coup d'œil.
//   - combien il y a dans la caisse, et jusqu'où elle peut monter (plafond) ;
//   - ce qui est déjà accordé et va sortir (pièces à éditer, à décaisser) ;
//   - les entrées et sorties récentes, jour par jour.
// ============================================================

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { caisseApi, type Caisse, type DemandeCaisse, type MouvementCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention, IconeCaisse } from "@/features/caisse/components/Icones";
import { LIBELLE_TYPE, fcfa } from "@/features/caisse/utils";

const CHAMP = "h-10 w-full border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:border-[#F0822A] focus:ring-2 focus:ring-orange-100";
const JOUR = 86_400_000;
/** Accordées, pas encore sorties de la caisse */
const A_SORTIR = ["APPROUVEE", "PIECE_EDITEE"];
const LIBELLES_APPRO = ["Retrait banque", "Complément de caisse", "Retour d'avance non utilisée"];

const nombre = (s: string) => s.replace(/\D/g, "");
const groupe = (s: string) => (s ? Number(s).toLocaleString("fr-FR").replace(/ | /g, " ") : "");

function jourDe(iso: string): string {
  const d = new Date(iso);
  const aujourd = new Date();
  const hier = new Date(Date.now() - JOUR);
  if (d.toDateString() === aujourd.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === hier.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

function Panneau({ titre, aside, children, className = "" }: { titre: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-slate-200 ${className}`}>
      <header className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold text-slate-900">{titre}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function OngletCaisses({ demandes }: { demandes: DemandeCaisse[] | null }) {
  const { aRole } = useCaisse();
  const [caisses, setCaisses] = useState<Caisse[] | null>(null);
  const [choisie, setChoisie] = useState("");
  const [mouvements, setMouvements] = useState<MouvementCaisse[] | null>(null);
  const [filtre, setFiltre] = useState<"tous" | "ENTREE" | "SORTIE">("tous");
  const [montant, setMontant] = useState("");
  const [libelle, setLibelle] = useState("");
  const [nouvelle, setNouvelle] = useState({ libelle: "", plafond: "" });
  const [occupe, setOccupe] = useState(false);
  // Repère fixe pour « les 30 derniers jours » (pas d'horloge lue pendant le rendu)
  const [maintenant] = useState(() => Date.now());
  const peutAlimenter = aRole("TRESORIER", "DFC");
  const peutCreer = aRole("ADMIN_CAISSE", "DFC");

  const charger = useCallback(async () => {
    try {
      const c = await caisseApi.caisses();
      setCaisses(c);
      setChoisie((x) => x || c.find((k) => k.actif)?.id || c[0]?.id || "");
    } catch (e) {
      toast.depuisErreur(e, "Les caisses n'ont pas pu être chargées.");
      setCaisses([]);
    }
  }, []);

  // Premier chargement (les rechargements après une action passent par charger)
  useEffect(() => {
    let actif = true;
    caisseApi
      .caisses()
      .then((c) => {
        if (!actif) return;
        setCaisses(c);
        setChoisie((x) => x || c.find((k) => k.actif)?.id || c[0]?.id || "");
      })
      .catch((e) => {
        if (!actif) return;
        setCaisses([]);
        toast.depuisErreur(e, "Les caisses n'ont pas pu être chargées.");
      });
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    if (!choisie) return;
    let actif = true;
    caisseApi
      .mouvements(choisie)
      .then((m) => actif && setMouvements(m))
      .catch((e) => {
        if (!actif) return;
        setMouvements([]);
        toast.depuisErreur(e, "Les mouvements n'ont pas pu être chargés.");
      });
    return () => {
      actif = false;
    };
  }, [choisie]);

  const caisse = caisses?.find((c) => c.id === choisie);

  const chiffres = useMemo(() => {
    const depuis = maintenant - 30 * JOUR;
    const recents = (mouvements ?? []).filter((m) => new Date(m.createdAt).getTime() >= depuis);
    const entrees = recents.filter((m) => m.sens === "ENTREE").reduce((t, m) => t + m.montant, 0);
    const sorties = recents.filter((m) => m.sens === "SORTIE").reduce((t, m) => t + m.montant, 0);
    const aSortir = (demandes ?? []).filter((d) => A_SORTIR.includes(d.statut));
    return { entrees, sorties, aSortir, totalASortir: aSortir.reduce((t, d) => t + d.montant, 0) };
  }, [mouvements, demandes, maintenant]);

  const parJour = useMemo(() => {
    const m = new Map<string, MouvementCaisse[]>();
    for (const x of (mouvements ?? []).filter((x) => filtre === "tous" || x.sens === filtre)) {
      const cle = jourDe(x.createdAt);
      m.set(cle, [...(m.get(cle) ?? []), x]);
    }
    return [...m.entries()];
  }, [mouvements, filtre]);

  if (!caisses) return <Chargement nombre={2} />;

  const approvisionner = async () => {
    setOccupe(true);
    try {
      await caisseApi.approvisionner(choisie, montant, libelle);
      toast.succes(`${groupe(montant)} FCFA ajoutés à la caisse.`);
      setMontant("");
      setLibelle("");
      await charger();
      setMouvements(await caisseApi.mouvements(choisie));
    } catch (e) {
      toast.depuisErreur(e, "L'approvisionnement n'a pas pu être enregistré.");
    } finally {
      setOccupe(false);
    }
  };

  const creer = async () => {
    setOccupe(true);
    try {
      const c = await caisseApi.creerCaisse(nouvelle.libelle.trim(), nouvelle.plafond);
      toast.succes(`Caisse « ${c.libelle} » créée.`);
      setNouvelle({ libelle: "", plafond: "" });
      setChoisie(c.id);
      await charger();
    } catch (e) {
      toast.depuisErreur(e, "La caisse n'a pas pu être créée.");
    } finally {
      setOccupe(false);
    }
  };

  const formulaireCreation = (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-slate-800">Nom de la caisse</span>
        <input className={CHAMP} placeholder="Caisse du siège" value={nouvelle.libelle} onChange={(e) => setNouvelle({ ...nouvelle, libelle: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-slate-800">Plafond <span className="font-normal text-slate-500">(facultatif)</span></span>
        <span className="relative">
          <input className={`${CHAMP} pr-16 font-mono`} inputMode="numeric" placeholder="0" value={groupe(nouvelle.plafond)} onChange={(e) => setNouvelle({ ...nouvelle, plafond: nombre(e.target.value) })} />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">FCFA</span>
        </span>
        <span className="text-xs text-slate-500">Au-delà, un approvisionnement est refusé.</span>
      </label>
      <Bouton chargement={occupe} disabled={nouvelle.libelle.trim().length < 2} onClick={creer}>
        Créer la caisse
      </Bouton>
    </div>
  );

  /* ── Aucune caisse : dire qui la crée et ce qui se passe ensuite ── */
  if (caisses.length === 0) {
    return (
      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-5">
        <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A] p-8">
          <div className="w-12 h-12 flex items-center justify-center bg-orange-50 text-[#F0822A] border border-orange-100">
            <IconeCaisse taille={22} />
          </div>
          <h2 className="mt-5 text-lg font-bold text-slate-900">Aucune caisse pour l&apos;instant</h2>
          <p className="mt-1 text-sm text-slate-600 max-w-xl">
            Les fonds remis aux salariés sortent d&apos;une caisse. Tant qu&apos;elle n&apos;existe pas, aucune avance ni dépense approuvée ne peut être décaissée.
          </p>
          <ol className="mt-6 grid sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200">
            {[
              ["Créer la caisse", "La DFC ou l'administrateur lui donne un nom et, si besoin, un plafond."],
              ["L'approvisionner", "La Trésorerie enregistre l'argent déposé, par exemple un retrait banque."],
              ["Décaisser", "Le caissier remet les fonds des dossiers approuvés ; chaque sortie est tracée."],
            ].map(([t, x], i) => (
              <li key={t} className="bg-white p-4">
                <span className="w-6 h-6 flex items-center justify-center bg-slate-900 text-white text-[11px] font-black">{i + 1}</span>
                <p className="mt-3 text-[13px] font-bold text-slate-900">{t}</p>
                <p className="mt-1 text-xs text-slate-500">{x}</p>
              </li>
            ))}
          </ol>
          {chiffres.aSortir.length > 0 && (
            <p className="mt-6 flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-200 px-4 py-3">
              <IconeAttention taille={16} className="mt-0.5 shrink-0" />
              {chiffres.aSortir.length} dossier{chiffres.aSortir.length > 1 ? "s" : ""} approuvé{chiffres.aSortir.length > 1 ? "s" : ""} attend{chiffres.aSortir.length > 1 ? "ent" : ""} déjà des fonds ({fcfa(chiffres.totalASortir)}).
            </p>
          )}
        </section>
        {peutCreer ? (
          <Panneau titre="Créer la caisse">
            <div className="p-5">{formulaireCreation}</div>
          </Panneau>
        ) : (
          <section className="bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600 self-start">
            <p className="font-bold text-slate-900">Qui peut la créer ?</p>
            <p className="mt-1">La DFC ou l&apos;administrateur de la caisse. Dès qu&apos;elle existe, vous pourrez l&apos;approvisionner depuis cette page.</p>
          </section>
        )}
      </div>
    );
  }

  const taux = caisse?.plafond ? Math.min(100, Math.round((caisse.solde / caisse.plafond) * 100)) : null;
  const insuffisant = !!caisse && chiffres.totalASortir > caisse.solde;

  return (
    <div className="flex flex-col gap-5">
      {/* Choix de la caisse, s'il y en a plusieurs */}
      {caisses.length > 1 && (
        <div role="tablist" aria-label="Caisses" className="flex flex-wrap gap-2">
          {caisses.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === choisie}
              onClick={() => {
                setMouvements(null);
                setChoisie(c.id);
              }}
              className={`h-9 px-3 inline-flex items-center gap-2 border text-[13px] font-bold transition-colors ${
                c.id === choisie ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              {c.libelle}
              <span className={`font-mono text-[11px] ${c.id === choisie ? "text-orange-200" : "text-slate-500"}`}>{fcfa(c.solde)}</span>
              {!c.actif && <span className="text-[10px] font-bold text-red-600">inactive</span>}
            </button>
          ))}
        </div>
      )}

      {/* Le solde, et ce qu'il doit couvrir */}
      {caisse && (
        <section className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A]">
          <div className="p-6 grid lg:grid-cols-[minmax(0,1fr)_auto] gap-6 items-end">
            <div>
              <p className="text-[13px] font-semibold text-slate-500">
                {caisse.libelle}
                {!caisse.actif && <span className="ml-2 text-red-600 font-bold">inactive</span>}
              </p>
              <p className="mt-1 text-4xl sm:text-5xl font-black tracking-tight text-slate-900 font-mono tabular-nums motion-safe:animate-[achats-monte_420ms_cubic-bezier(.2,.7,.3,1)_both]">
                {Number(caisse.solde).toLocaleString("fr-FR").replace(/ | /g, " ")}
                <span className="ml-2 text-lg font-bold text-slate-400 font-sans">FCFA</span>
              </p>
              {taux != null ? (
                <div className="mt-4 max-w-md">
                  <div className="h-2 bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full origin-left motion-safe:animate-[achats-remplit_700ms_ease-out_both] ${taux >= 90 ? "bg-red-500" : "bg-[#F0822A]"}`}
                      style={{ width: `${taux}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {taux} % du plafond de {fcfa(caisse.plafond)}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">Sans plafond.</p>
              )}
            </div>
            <dl className="grid grid-cols-3 gap-px bg-slate-200 border border-slate-200 min-w-0 lg:min-w-[30rem]">
              <div className="bg-white px-4 py-3">
                <dt className="text-[11px] font-semibold text-slate-500">Entrées, 30 jours</dt>
                <dd className="mt-1 text-[15px] font-bold font-mono tabular-nums text-emerald-700">+{fcfa(chiffres.entrees)}</dd>
              </div>
              <div className="bg-white px-4 py-3">
                <dt className="text-[11px] font-semibold text-slate-500">Sorties, 30 jours</dt>
                <dd className="mt-1 text-[15px] font-bold font-mono tabular-nums text-slate-900">−{fcfa(chiffres.sorties)}</dd>
              </div>
              <div className={`px-4 py-3 ${insuffisant ? "bg-red-50" : "bg-white"}`}>
                <dt className="text-[11px] font-semibold text-slate-500">Accordé, à sortir</dt>
                <dd className={`mt-1 text-[15px] font-bold font-mono tabular-nums ${insuffisant ? "text-red-700" : "text-slate-900"}`}>{fcfa(chiffres.totalASortir)}</dd>
              </div>
            </dl>
          </div>
          {insuffisant && (
            <p className="px-6 py-3 border-t border-red-100 bg-red-50 flex items-center gap-2 text-[13px] font-semibold text-red-800">
              <IconeAttention taille={16} className="shrink-0" />
              Le solde ne couvre pas les dossiers déjà accordés : il manque {fcfa(chiffres.totalASortir - caisse.solde)}.
            </p>
          )}
        </section>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 items-start">
        {/* Mouvements, jour par jour */}
        <Panneau
          titre="Mouvements"
          aside={
            <div className="flex border border-slate-200 text-[12px] font-bold">
              {(
                [
                  ["tous", "Tous"],
                  ["ENTREE", "Entrées"],
                  ["SORTIE", "Sorties"],
                ] as const
              ).map(([cle, lib]) => (
                <button
                  key={cle}
                  type="button"
                  onClick={() => setFiltre(cle)}
                  className={`px-3 py-1.5 transition-colors ${filtre === cle ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {lib}
                </button>
              ))}
            </div>
          }
        >
          {mouvements === null ? (
            <div className="p-5">
              <Chargement forme="tableau" />
            </div>
          ) : parJour.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-bold text-slate-800">{filtre === "tous" ? "Aucun mouvement pour l'instant" : filtre === "ENTREE" ? "Aucune entrée" : "Aucune sortie"}</p>
              <p className="mt-1 text-[13px] text-slate-500">
                {peutAlimenter ? "Commencez par approvisionner la caisse : l'entrée apparaîtra ici." : "Chaque approvisionnement et chaque décaissement apparaîtra ici."}
              </p>
            </div>
          ) : (
            parJour.map(([jour, liste]) => (
              <div key={jour}>
                <p className="px-5 py-2 bg-slate-50 border-y border-slate-100 text-[12px] font-bold text-slate-600 first-letter:uppercase">{jour}</p>
                <ul className="divide-y divide-slate-100">
                  {liste.map((m, i) => {
                    const entree = m.sens === "ENTREE";
                    return (
                      <li
                        key={m.id}
                        style={{ animationDelay: `${i * 40}ms` }}
                        className="px-5 py-3 flex items-center gap-4 motion-safe:animate-[achats-monte_320ms_cubic-bezier(.2,.7,.3,1)_both]"
                      >
                        <span
                          aria-hidden
                          className={`w-8 h-8 shrink-0 flex items-center justify-center text-sm font-black ${entree ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}
                        >
                          {entree ? "+" : "−"}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-bold text-slate-900 truncate">{m.libelle}</span>
                          <span className="block text-xs text-slate-500 truncate">
                            {new Date(m.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                            {m.effectueParNom ? ` · ${m.effectueParNom}` : ""}
                            {m.beneficiaire ? ` · remis à ${m.beneficiaire}` : ""}
                          </span>
                        </span>
                        <span className="text-right shrink-0">
                          <span className={`block text-[14px] font-bold font-mono tabular-nums ${entree ? "text-emerald-700" : "text-slate-900"}`}>
                            {entree ? "+" : "−"}
                            {fcfa(m.montant)}
                          </span>
                          <span className="block text-[11px] text-slate-500 font-mono tabular-nums">solde {fcfa(m.soldeApres)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </Panneau>

        <div className="flex flex-col gap-5">
          {/* Approvisionner */}
          {peutAlimenter && caisse && (
            <Panneau titre="Approvisionner la caisse">
              <div className="p-5 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-bold text-slate-800">Montant déposé</span>
                  <span className="relative">
                    <input
                      className={`${CHAMP} h-12 pr-16 text-lg font-bold font-mono tabular-nums`}
                      inputMode="numeric"
                      placeholder="0"
                      value={groupe(montant)}
                      onChange={(e) => setMontant(nombre(e.target.value))}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">FCFA</span>
                  </span>
                  {montant && caisse.plafond != null && caisse.solde + Number(montant) > caisse.plafond && (
                    <span className="text-xs font-semibold text-red-700">Dépasse le plafond de {fcfa(caisse.solde + Number(montant) - caisse.plafond)}.</span>
                  )}
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-bold text-slate-800">Origine des fonds</span>
                  <input className={CHAMP} placeholder="Retrait banque" value={libelle} onChange={(e) => setLibelle(e.target.value)} />
                  <span className="flex flex-wrap gap-1.5">
                    {LIBELLES_APPRO.map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLibelle(l)}
                        className={`px-2 py-1 border text-[11px] font-semibold transition-colors ${libelle === l ? "border-[#F0822A] bg-orange-50 text-[#C25E00]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}
                      >
                        {l}
                      </button>
                    ))}
                  </span>
                </label>
                <Bouton chargement={occupe} disabled={!montant || Number(montant) <= 0 || !caisse.actif} onClick={approvisionner}>
                  Enregistrer l&apos;entrée
                </Bouton>
                {montant && <p className="text-xs text-slate-500 text-center">Nouveau solde : {fcfa(caisse.solde + Number(montant))}</p>}
              </div>
            </Panneau>
          )}

          {!peutAlimenter && caisse && (
            <section className="bg-slate-50 border border-slate-200 p-5 text-sm text-slate-600">
              <p className="font-bold text-slate-900">Mettre de l&apos;argent dans la caisse</p>
              <p className="mt-1">C&apos;est la Trésorerie ou la DFC qui l&apos;approvisionne, depuis cette page. Si le solde manque, prévenez-les.</p>
            </section>
          )}

          {/* Ce qui va sortir */}
          <Panneau titre="Accordé, à sortir" aside={<span className="font-mono text-[11px] px-1.5 py-0.5 bg-slate-100 text-slate-600">{chiffres.aSortir.length}</span>}>
            {chiffres.aSortir.length === 0 ? (
              <p className="px-5 py-6 text-[13px] text-slate-500">Aucun dossier approuvé en attente de fonds.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {chiffres.aSortir.slice(0, 6).map((d) => (
                  <li key={d.id}>
                    <Link href={`/caisse/gestion/${d.id}`} className="group px-5 py-3 flex items-center justify-between gap-3 hover:bg-orange-50/40 transition-colors">
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold text-slate-900 truncate group-hover:text-[#C25E00]">{d.demandeurNom ?? "—"}</span>
                        <span className="block text-xs text-slate-500 truncate">
                          {LIBELLE_TYPE[d.type]} · {d.statut === "APPROUVEE" ? "pièce à éditer" : "à décaisser"}
                        </span>
                      </span>
                      <span className="text-[13px] font-bold font-mono tabular-nums text-slate-900 shrink-0">{fcfa(d.montant)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panneau>

          {peutCreer && (
            <details className="group bg-white border border-slate-200">
              <summary className="px-5 py-3.5 cursor-pointer list-none flex items-center justify-between text-[14px] font-bold text-slate-900 hover:bg-slate-50">
                Ouvrir une autre caisse
                <span className="text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none" aria-hidden>
                  +
                </span>
              </summary>
              <div className="px-5 pb-5 pt-1">{formulaireCreation}</div>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
