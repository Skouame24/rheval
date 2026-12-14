// ============================================================
// app/achats/finance/page.tsx — Finance : budgets à valider, lignes budgétaires
// ============================================================

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { achatsApi, type LigneBudgetaire } from "@/lib/api/achats.api";
import { messageErreur, toast } from "@/lib/ui/toast";
import { Bouton, Chargement, EtatVide } from "@/features/caisse/components/Elements";
import { IconeAttention, IconeValidation } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { CLASSE_CHAMP, Carte, Champ, EnTete, ListeDemandes, Onglets } from "@/features/achats/components/Elements";
import { fcfa, formaterSaisieMontant } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

interface Saisie {
  id?: string;
  code: string;
  libelle: string;
  departement: string;
  dotation: string;
  actif: boolean;
}

function Lignes({ modifiable }: { modifiable: boolean }) {
  const anActuel = new Date().getFullYear();
  const [exercice, setExercice] = useState(anActuel);
  const [lignes, setLignes] = useState<LigneBudgetaire[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(async (an: number) => {
    try {
      setLignes(await achatsApi.lignesBudgetaires(an));
      setErreur(null);
    } catch (e) {
      setErreur(messageErreur(e, "Impossible de charger les lignes budgétaires."));
    }
  }, []);

  useEffect(() => {
    let actif = true;
    achatsApi
      .lignesBudgetaires(exercice)
      .then((l) => actif && setLignes(l))
      .catch((e) => actif && setErreur(messageErreur(e, "Impossible de charger les lignes budgétaires.")));
    return () => {
      actif = false;
    };
  }, [exercice]);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    if (!saisie) return;
    setEnvoi(true);
    try {
      await achatsApi.enregistrerLigne({ ...saisie, exercice, dotation: saisie.dotation.replace(/\s/g, "") });
      toast.succes(saisie.id ? "Ligne budgétaire modifiée." : "Ligne budgétaire créée.");
      setSaisie(null);
      await charger(exercice);
    } catch (err) {
      toast.depuisErreur(err, "La ligne n'a pas été enregistrée.");
    } finally {
      setEnvoi(false);
    }
  }

  const totalDotation = lignes?.reduce((s, l) => s + l.dotation, 0) ?? 0;
  const totalConsomme = lignes?.reduce((s, l) => s + l.consomme, 0) ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-bold">
          Exercice
          <select className={`${CLASSE_CHAMP} w-28`} value={exercice} onChange={(e) => setExercice(Number(e.target.value))}>
            {[anActuel - 1, anActuel, anActuel + 1].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        {modifiable && !saisie && <Bouton onClick={() => setSaisie({ code: "", libelle: "", departement: "", dotation: "", actif: true })}>+ Nouvelle ligne</Bouton>}
      </div>

      {saisie && (
        <Carte titre={saisie.id ? `Modifier ${saisie.code}` : `Nouvelle ligne ${exercice}`}>
          <form onSubmit={enregistrer} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Champ libelle="Code" requis aide="Ex. INFO-2026">
              <input className={CLASSE_CHAMP} value={saisie.code} disabled={!!saisie.id} onChange={(e) => setSaisie({ ...saisie, code: e.target.value.toUpperCase() })} />
            </Champ>
            <Champ libelle="Libellé" requis>
              <input className={CLASSE_CHAMP} value={saisie.libelle} onChange={(e) => setSaisie({ ...saisie, libelle: e.target.value })} />
            </Champ>
            <Champ libelle="Service" aide="Facultatif : sert à proposer la ligne aux demandes de ce service.">
              <input className={CLASSE_CHAMP} value={saisie.departement} onChange={(e) => setSaisie({ ...saisie, departement: e.target.value })} />
            </Champ>
            <Champ libelle="Dotation (FCFA)" requis>
              <input className={CLASSE_CHAMP} inputMode="numeric" value={saisie.dotation} onChange={(e) => setSaisie({ ...saisie, dotation: formaterSaisieMontant(e.target.value) })} />
            </Champ>
            <label className="flex gap-2 items-center text-sm sm:col-span-2">
              <input type="checkbox" className="accent-[#F0822A]" checked={saisie.actif} onChange={(e) => setSaisie({ ...saisie, actif: e.target.checked })} />
              Ligne active (proposée pour les engagements)
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <Bouton type="submit" chargement={envoi}>
                Enregistrer la ligne
              </Bouton>
              <Bouton type="button" variante="secondaire" onClick={() => setSaisie(null)}>
                Annuler
              </Bouton>
            </div>
          </form>
        </Carte>
      )}

      {erreur ? (
        <p className="text-sm text-red-700">{erreur}</p>
      ) : !lignes ? (
        <Chargement forme="tableau" />
      ) : lignes.length === 0 ? (
        <EtatVide icone={<IconeValidation taille={26} />} titre={`Aucune ligne budgétaire pour ${exercice}`} texte="Créez les lignes de l'exercice pour pouvoir engager les dépenses." />
      ) : (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50">
                <th className="py-2.5 px-3 font-bold">Ligne</th>
                <th className="py-2.5 px-3 font-bold">Service</th>
                <th className="py-2.5 px-3 font-bold text-right">Dotation</th>
                <th className="py-2.5 px-3 font-bold text-right">Engagé</th>
                <th className="py-2.5 px-3 font-bold text-right">Disponible</th>
                <th className="py-2.5 px-3 font-bold w-40">Consommation</th>
                {modifiable && <th className="py-2.5 px-3" />}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => {
                const pct = l.dotation > 0 ? Math.min(100, Math.round((l.consomme / l.dotation) * 100)) : 0;
                return (
                  <tr key={l.id} className={`border-b border-slate-100 ${l.actif ? "" : "text-slate-400"}`}>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-xs font-bold">{l.code}</span>
                      <span className="block">{l.libelle}</span>
                      {!l.actif && <span className="text-[11px]">Inactive</span>}
                    </td>
                    <td className="py-2.5 px-3">{l.departement ?? "—"}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">{fcfa(l.dotation)}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">{fcfa(l.consomme)}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap font-bold">{fcfa(l.disponible)}</td>
                    <td className="py-2.5 px-3">
                      <div className="h-2 bg-slate-100" title={`${pct} %`}>
                        <div className={`h-2 ${pct >= 90 ? "bg-red-500" : "bg-[#F0822A]"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[11px] text-slate-500">{pct} %</span>
                    </td>
                    {modifiable && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          className="text-xs font-bold text-[#C25E00] hover:underline"
                          onClick={() => setSaisie({ id: l.id, code: l.code, libelle: l.libelle, departement: l.departement ?? "", dotation: formaterSaisieMontant(String(l.dotation)), actif: l.actif })}
                        >
                          Modifier
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="font-bold bg-slate-50">
                <td className="py-2.5 px-3" colSpan={2}>
                  Total {exercice}
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">{fcfa(totalDotation)}</td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">{fcfa(totalConsomme)}</td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">{fcfa(totalDotation - totalConsomme)}</td>
                <td colSpan={modifiable ? 2 : 1} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

export default function FinanceAchats() {
  const { profil, aRole } = useAchats();
  const autorise = aRole("FINANCE", "AUDITEUR", "ADMIN_ACHATS");
  const { demandes, erreur } = useDemandes("finance", autorise);
  const [onglet, setOnglet] = useState<"a-valider" | "budget">("a-valider");

  if (!autorise) return <p className="text-sm text-slate-600">Cet écran est réservé à la Finance.</p>;

  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Finance" sousTitre="Valider le budget sur le prix réel et suivre la consommation des lignes budgétaires." />
      <Onglets
        onglets={[
          { cle: "a-valider", libelle: "Budgets à valider", nombre: demandes?.length },
          { cle: "budget", libelle: "Lignes budgétaires" },
        ]}
        actif={onglet}
        onChange={setOnglet}
      />
      {onglet === "budget" ? (
        <Lignes modifiable={aRole("FINANCE", "ADMIN_ACHATS")} />
      ) : erreur ? (
        <div className="bg-white border border-red-200 p-4 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          {erreur}
        </div>
      ) : !demandes ? (
        <Chargement />
      ) : demandes.length === 0 ? (
        <EtatVide icone={<IconeValidation taille={26} />} titre="Aucun budget à valider" texte="Les demandes chiffrées par le service Achats arrivent ici." />
      ) : (
        <section className="bg-white border border-slate-200">
          <ListeDemandes demandes={demandes} moi={profil?.id} montrerDemandeur rubrique="/achats/finance" />
        </section>
      )}
    </div>
  );
}
