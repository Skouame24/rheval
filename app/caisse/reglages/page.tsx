"use client";

import React, { useCallback, useEffect, useState } from "react";
import { caisseApi, type CircuitParametre, type EtapeCircuit, type Habilitation, type RoleEtape } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Carte, Chargement, TitrePage } from "@/features/caisse/components/Elements";
import { LIBELLE_ROLE, LIBELLE_TYPE, fcfa } from "@/features/caisse/utils";

const champ = "border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#F0822A]";
const ROLES = ["TRESORIER", "DFC", "DG", "CAISSIER", "COMPTABLE", "ADMIN_CAISSE", "AUDITEUR"];
const ETAPES: RoleEtape[] = ["SUPERIEUR", "TRESORIER", "DFC", "DG"];

function EditeurCircuit({ c, modifiable, apres }: { c: CircuitParametre; modifiable: boolean; apres: () => void }) {
  const [regle, setRegle] = useState(c.regleRefus);
  const [aval, setAval] = useState(c.roleAval);
  const [justif, setJustif] = useState(!!c.justificatifsObligatoires);
  const [etapes, setEtapes] = useState<EtapeCircuit[]>([...c.etapes].sort((a, b) => a.ordre - b.ordre));
  const [occupe, setOccupe] = useState(false);

  const basculer = (role: RoleEtape) => {
    setEtapes((liste) => {
      const existe = liste.some((e) => e.role === role);
      const roles = existe ? liste.filter((e) => e.role !== role) : [...liste, { ordre: 0, role, seuilMin: null }];
      // ordre fixe : Supérieur, Trésorerie, DFC, DG
      return ETAPES.flatMap((r, i) => roles.filter((e) => e.role === r).map((e) => ({ ...e, ordre: i + 1 })));
    });
  };
  const seuil = (role: RoleEtape, v: string) =>
    setEtapes((l) => l.map((e) => (e.role === role ? { ...e, seuilMin: v.trim() === "" ? null : Number(v.replace(/\s/g, "")) } : e)));

  const enregistrer = async () => {
    setOccupe(true);
    try {
      await caisseApi.modifierCircuit(c.typeDemande, { regleRefus: regle, roleAval: aval, etapes, justificatifsObligatoires: justif });
      toast.succes(`Circuit « ${LIBELLE_TYPE[c.typeDemande]} » enregistré. Les demandes déjà soumises gardent leur circuit.`);
      apres();
    } catch (e) {
      toast.depuisErreur(e, "Le circuit n'a pas pu être enregistré.");
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Carte titre={`${LIBELLE_TYPE[c.typeDemande]} · version ${c.version}`}>
      <div className="flex flex-col gap-3 text-sm">
        <div>
          <p className="text-xs font-bold text-slate-600 mb-1">Étapes de validation</p>
          {ETAPES.map((r) => {
            const e = etapes.find((x) => x.role === r);
            return (
              <div key={r} className="flex flex-wrap items-center gap-2 py-1">
                <label className="flex items-center gap-2 w-56">
                  <input type="checkbox" disabled={!modifiable} checked={!!e} onChange={() => basculer(r)} />
                  {LIBELLE_ROLE[r]}
                </label>
                {e && (
                  <input className={`${champ} w-56 py-1`} disabled={!modifiable} inputMode="numeric" placeholder="Toujours (aucun seuil)"
                    value={e.seuilMin ?? ""} onChange={(ev) => seuil(r, ev.target.value.replace(/[^\d\s]/g, ""))} />
                )}
                {e?.seuilMin ? <span className="text-xs text-slate-500">seulement au-delà de {fcfa(e.seuilMin)}</span> : null}
              </div>
            );
          })}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-slate-600">Effet d’un refus</span>
          <select className={champ} disabled={!modifiable} value={regle} onChange={(e) => setRegle(e.target.value as typeof regle)}>
            <option value="RETOUR_DEMANDEUR">Retour au demandeur</option>
            <option value="RETOUR_ETAPE_PRECEDENTE">Retour à l’étape de validation précédente</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-slate-600">Édition, remise des fonds et scan du bon par</span>
          <select className={champ} disabled={!modifiable} value={aval} onChange={(e) => setAval(e.target.value as typeof aval)}>
            <option value="CAISSIER">Caissier</option>
            <option value="COMPTABLE">Comptable</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" disabled={!modifiable} checked={justif} onChange={(e) => setJustif(e.target.checked)} />
          Justificatifs obligatoires à la soumission
        </label>
        {modifiable && <div><Bouton disabled={occupe || etapes.length === 0} onClick={enregistrer}>Enregistrer le circuit</Bouton></div>}
      </div>
    </Carte>
  );
}

export default function ParametresCaisse() {
  const { aRole } = useCaisse();
  const admin = aRole("ADMIN_CAISSE");
  const [habilitations, setHabilitations] = useState<Habilitation[] | null>(null);
  const [circuits, setCircuits] = useState<CircuitParametre[]>([]);
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState<Array<{ id_microsoft: string; nom: string; email: string; poste: string | null }>>([]);
  const [personne, setPersonne] = useState<{ id: string; nom: string } | null>(null);
  const [role, setRole] = useState("TRESORIER");
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    try {
      const [h, c] = await Promise.all([caisseApi.habilitations(), caisseApi.circuits()]);
      setHabilitations(h);
      setCircuits(c);
    } catch (e) {
      toast.depuisErreur(e, "Les paramètres n'ont pas pu être chargés.");
      setHabilitations([]);
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    if (!admin || q.trim().length < 2 || personne?.nom === q) { setResultats([]); return; }
    const t = setTimeout(() => caisseApi.annuaire(q).then(setResultats).catch(() => setResultats([])), 250);
    return () => clearTimeout(t);
  }, [q, admin, personne]);

  if (!habilitations) return <Chargement forme="tableau" />;

  const attribuer = async () => {
    if (!personne) return;
    setOccupe(true);
    try {
      await caisseApi.ajouterHabilitation(personne.id, role);
      toast.succes(`${personne.nom} : rôle ${LIBELLE_ROLE[role]} attribué.`);
      setPersonne(null); setQ("");
      await charger();
      signalerMajCaisse();
    } catch (e) { toast.depuisErreur(e, "Le rôle n'a pas pu être attribué."); } finally { setOccupe(false); }
  };

  const retirer = async (h: Habilitation) => {
    const ok = await confirmer({
      titre: `Retirer le rôle ${LIBELLE_ROLE[h.role]} ?`,
      message: `${h.userNom ?? "Cette personne"} ne pourra plus agir avec ce rôle sur les dossiers de caisse.`,
      libelleConfirmer: "Retirer le rôle",
      ton: "danger",
    });
    if (!ok) return;
    try {
      await caisseApi.retirerHabilitation(h.id);
      toast.succes("Rôle retiré.");
      await charger();
      signalerMajCaisse();
    } catch (e) { toast.depuisErreur(e, "Le rôle n'a pas pu être retiré."); }
  };

  return (
    <div>
      <TitrePage titre="Paramètres & rôles" sousTitre="Qui valide, décaisse et comptabilise ; circuits de validation. Le supérieur hiérarchique vient de l'annuaire, la Direction Générale est aussi reconnue automatiquement." />
      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Carte titre="Rôles financiers">
          {admin && (
            <div className="flex flex-col gap-2 mb-4 relative">
              <input className={champ} placeholder="Rechercher une personne (nom ou e-mail)" value={q} onChange={(e) => { setQ(e.target.value); setPersonne(null); }} />
              {resultats.length > 0 && (
                <ul className="absolute top-10 left-0 right-0 z-10 bg-white border border-slate-300 max-h-60 overflow-y-auto">
                  {resultats.map((r) => (
                    <li key={r.id_microsoft}>
                      <button className="w-full text-left px-3 py-2 text-sm hover:bg-orange-50" onClick={() => { setPersonne({ id: r.id_microsoft, nom: r.nom }); setQ(r.nom); setResultats([]); }}>
                        <span className="font-semibold">{r.nom}</span> <span className="text-xs text-slate-500">{r.poste ?? r.email}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <select className={`${champ} flex-1`} value={role} onChange={(e) => setRole(e.target.value)}>
                  {ROLES.map((r) => <option key={r} value={r}>{LIBELLE_ROLE[r]}</option>)}
                </select>
                <Bouton disabled={!personne || occupe} onClick={attribuer}>Attribuer</Bouton>
              </div>
            </div>
          )}
          {habilitations.length === 0 ? <p className="text-sm text-slate-500">Aucun rôle attribué : personne ne peut encore valider à la Trésorerie, à la DFC, décaisser ni comptabiliser.</p> : (
            <ul className="flex flex-col divide-y divide-slate-100 text-sm">
              {habilitations.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2">
                  <span><span className="font-semibold">{h.userNom ?? h.userId}</span> · {LIBELLE_ROLE[h.role] ?? h.role}</span>
                  {admin && <button className="text-xs text-red-600 font-bold" onClick={() => retirer(h)}>Retirer</button>}
                </li>
              ))}
            </ul>
          )}
        </Carte>
        <Carte titre="Points en attente de la DFC">
          <ul className="list-disc pl-5 text-sm text-slate-600 flex flex-col gap-1">
            <li>Dépense : refus du supérieur → retour au demandeur (hypothèse appliquée).</li>
            <li>Avance : régularisation (justificatifs, reliquat) non activée tant que la règle n’est pas fixée.</li>
            <li>Seuils de passage au DG : aucun par défaut, réglable ci-dessous.</li>
            <li>Plafonds par demande / personne : non appliqués.</li>
            <li>Signature du bon : manuscrite, puis scan.</li>
          </ul>
        </Carte>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        {circuits.map((c) => <EditeurCircuit key={`${c.id}-${c.version}`} c={c} modifiable={admin} apres={charger} />)}
      </div>
    </div>
  );
}
