"use client";

import React, { useCallback, useEffect, useState } from "react";
import { caisseApi, type Caisse, type MouvementCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Carte, Chargement, TitrePage } from "@/features/caisse/components/Elements";
import { dateFr, fcfa } from "@/features/caisse/utils";

const champ = "border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#F0822A]";

export default function CaissesPage() {
  const { aRole } = useCaisse();
  const [caisses, setCaisses] = useState<Caisse[] | null>(null);
  const [choisie, setChoisie] = useState("");
  const [mouvements, setMouvements] = useState<MouvementCaisse[]>([]);
  const [montant, setMontant] = useState("");
  const [libelle, setLibelle] = useState("");
  const [nouvelle, setNouvelle] = useState({ libelle: "", plafond: "" });
  const [occupe, setOccupe] = useState(false);
  const peutAlimenter = aRole("TRESORIER", "DFC");
  const peutCreer = aRole("ADMIN_CAISSE", "DFC");

  const charger = useCallback(async () => {
    try {
      const c = await caisseApi.caisses();
      setCaisses(c);
      setChoisie((x) => x || c[0]?.id || "");
    } catch (e) {
      toast.depuisErreur(e, "Les caisses n'ont pas pu être chargées.");
      setCaisses([]);
    }
  }, []);

  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {
    if (choisie) caisseApi.mouvements(choisie).then(setMouvements).catch((e) => toast.depuisErreur(e, "Les mouvements n'ont pas pu être chargés."));
  }, [choisie]);

  if (!caisses) return <Chargement />;
  const caisse = caisses.find((c) => c.id === choisie);

  const approvisionner = async () => {
    setOccupe(true);
    try {
      await caisseApi.approvisionner(choisie, montant.replace(/\s/g, ""), libelle);
      toast.succes("Approvisionnement enregistré.");
      setMontant(""); setLibelle("");
      await charger();
      setMouvements(await caisseApi.mouvements(choisie));
    } catch (e) { toast.depuisErreur(e, "L'approvisionnement n'a pas pu être enregistré."); } finally { setOccupe(false); }
  };

  const creer = async () => {
    setOccupe(true);
    try {
      const c = await caisseApi.creerCaisse(nouvelle.libelle, nouvelle.plafond.replace(/\s/g, ""));
      toast.succes(`Caisse « ${c.libelle} » créée.`);
      setNouvelle({ libelle: "", plafond: "" });
      setChoisie(c.id);
      await charger();
    } catch (e) { toast.depuisErreur(e, "La caisse n'a pas pu être créée."); } finally { setOccupe(false); }
  };

  return (
    <div>
      <TitrePage titre="Caisses & mouvements" sousTitre="Soldes, approvisionnements et décaissements. Chaque sortie est débitée après contrôle du solde disponible." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {caisses.map((c) => (
          <button key={c.id} onClick={() => setChoisie(c.id)} className={`text-left bg-white border p-4 ${c.id === choisie ? "border-[#F0822A]" : "border-slate-200"}`}>
            <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500">{c.libelle}{!c.actif && " (inactive)"}</p>
            <p className="text-2xl font-black mt-1">{fcfa(c.solde)}</p>
            {c.plafond != null && <p className="text-xs text-slate-500 mt-1">Plafond : {fcfa(c.plafond)}</p>}
          </button>
        ))}
        {caisses.length === 0 && <p className="text-sm text-slate-500">Aucune caisse n’est encore créée.</p>}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Carte titre={caisse ? `Mouvements · ${caisse.libelle}` : "Mouvements"} className="lg:col-span-2">
          {mouvements.length === 0 ? <p className="text-sm text-slate-500">Aucun mouvement.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Libellé</th><th className="py-2 pr-3 text-right">Entrée</th><th className="py-2 pr-3 text-right">Sortie</th><th className="py-2 text-right">Solde</th>
                </tr></thead>
                <tbody>
                  {mouvements.map((m) => (
                    <tr key={m.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{dateFr(m.createdAt, true)}</td>
                      <td className="py-2 pr-3">{m.libelle}<span className="block text-xs text-slate-500">{m.effectueParNom ?? ""}{m.beneficiaire ? ` → ${m.beneficiaire}` : ""}</span></td>
                      <td className="py-2 pr-3 text-right text-emerald-700 font-bold whitespace-nowrap">{m.sens === "ENTREE" ? fcfa(m.montant) : ""}</td>
                      <td className="py-2 pr-3 text-right text-red-700 font-bold whitespace-nowrap">{m.sens === "SORTIE" ? fcfa(m.montant) : ""}</td>
                      <td className="py-2 text-right whitespace-nowrap">{fcfa(m.soldeApres)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Carte>
        <div className="flex flex-col gap-4">
          {peutAlimenter && caisse && (
            <Carte titre="Approvisionner">
              <div className="flex flex-col gap-2">
                <input className={champ} inputMode="numeric" placeholder="Montant (FCFA)" value={montant} onChange={(e) => setMontant(e.target.value.replace(/[^\d\s]/g, ""))} />
                <input className={champ} placeholder="Libellé (ex. retrait banque)" value={libelle} onChange={(e) => setLibelle(e.target.value)} />
                <Bouton disabled={occupe || !montant} onClick={approvisionner}>Enregistrer l’entrée</Bouton>
              </div>
            </Carte>
          )}
          {peutCreer && (
            <Carte titre="Nouvelle caisse">
              <div className="flex flex-col gap-2">
                <input className={champ} placeholder="Libellé (ex. Caisse siège)" value={nouvelle.libelle} onChange={(e) => setNouvelle({ ...nouvelle, libelle: e.target.value })} />
                <input className={champ} inputMode="numeric" placeholder="Plafond en FCFA (facultatif)" value={nouvelle.plafond} onChange={(e) => setNouvelle({ ...nouvelle, plafond: e.target.value.replace(/[^\d\s]/g, "") })} />
                <Bouton disabled={occupe || nouvelle.libelle.trim().length < 2} onClick={creer}>Créer la caisse</Bouton>
              </div>
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}
