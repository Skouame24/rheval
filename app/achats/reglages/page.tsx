// ============================================================
// app/achats/reglages/page.tsx — administration de l'application
// Rôles nominatifs, catégories, circuit et paramètres, journal d'audit.
// ============================================================

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { achatsApi, type EntreeJournalAchats, type Habilitation, type PersonneAnnuaire, type ReglagesAchats, type RoleAchats } from "@/lib/api/achats.api";
import { messageErreur, toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { Bouton, Chargement } from "@/features/caisse/components/Elements";
import { useAchats } from "@/features/achats/AchatsContext";
import { CLASSE_CHAMP, Carte, Champ, EnTete, Onglets } from "@/features/achats/components/Elements";
import { LIBELLE_ACTION, LIBELLE_ROLE, dateFr, fcfa } from "@/features/achats/libelles";

const ROLES_ATTRIBUABLES: RoleAchats[] = ["ACHATS", "FINANCE", "RH", "ADMIN_ACHATS", "AUDITEUR"];
const LIBELLE_ETAPE: Record<string, string> = { N1: "N+1 du demandeur", RH: "Ressources humaines", ACHATS: "Service Achats (chiffrage)", FINANCE: "Finance (budget)", DG: "Direction générale" };

function Roles({ modifiable }: { modifiable: boolean }) {
  const [liste, setListe] = useState<Habilitation[] | null>(null);
  const [role, setRole] = useState<RoleAchats>("ACHATS");
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState<PersonneAnnuaire[]>([]);

  const charger = useCallback(async () => {
    try {
      setListe(await achatsApi.habilitations());
    } catch (e) {
      toast.depuisErreur(e, "Impossible de charger les rôles.");
    }
  }, []);

  useEffect(() => {
    let actif = true;
    achatsApi
      .habilitations()
      .then((l) => actif && setListe(l))
      .catch((e) => toast.depuisErreur(e, "Impossible de charger les rôles."));
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    let actif = true;
    const t = setTimeout(() => {
      achatsApi
        .annuaire(q)
        .then((r) => actif && setResultats(r))
        .catch(() => actif && setResultats([]));
    }, 250);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [q]);

  async function ajouter(p: PersonneAnnuaire) {
    try {
      await achatsApi.ajouterHabilitation(p.id_microsoft, role);
      toast.succes(`${p.nom} : rôle ${LIBELLE_ROLE[role]} attribué.`);
      setQ("");
      setResultats([]);
      await charger();
    } catch (e) {
      toast.depuisErreur(e, "Le rôle n'a pas été attribué.");
    }
  }

  const retirer = (h: Habilitation) =>
    confirmer({
      titre: `Retirer le rôle ${LIBELLE_ROLE[h.role]} à ${h.userNom ?? "cette personne"} ?`,
      message: "La personne ne verra plus les demandes liées à ce rôle. Le retrait est tracé dans le journal.",
      ton: "danger",
      libelleConfirmer: "Retirer le rôle",
      action: async () => {
        await achatsApi.retirerHabilitation(h.id);
        toast.succes("Rôle retiré.");
        await charger();
      },
    });

  if (!liste) return <Chargement forme="tableau" />;
  return (
    <div className="flex flex-col gap-5">
      {modifiable && (
        <Carte titre="Attribuer un rôle">
          <div className="grid grid-cols-1 sm:grid-cols-[14rem_1fr] gap-4">
            <Champ libelle="Rôle">
              <select className={CLASSE_CHAMP} value={role} onChange={(e) => setRole(e.target.value as RoleAchats)}>
                {ROLES_ATTRIBUABLES.map((r) => (
                  <option key={r} value={r}>
                    {LIBELLE_ROLE[r]}
                  </option>
                ))}
              </select>
            </Champ>
            <Champ libelle="Personne" aide="Le N+1 et la Direction générale sont lus dans l'annuaire : pas de rôle à attribuer.">
              <input className={CLASSE_CHAMP} placeholder="Nom ou adresse e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
            </Champ>
          </div>
          {q.trim().length >= 2 && (
            <ul className="mt-3 border border-slate-200 divide-y divide-slate-100 max-h-64 overflow-y-auto text-sm">
              {resultats.length === 0 && <li className="px-3 py-2 text-slate-500">Personne trouvée.</li>}
              {resultats.map((p) => (
                <li key={p.id_microsoft} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>
                    <span className="font-bold">{p.nom}</span>
                    <span className="text-xs text-slate-500 block">{[p.poste, p.departement].filter(Boolean).join(", ") || p.email}</span>
                  </span>
                  <Bouton variante="secondaire" onClick={() => void ajouter(p)}>
                    Attribuer
                  </Bouton>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {ROLES_ATTRIBUABLES.map((r) => {
          const porteurs = liste.filter((h) => h.role === r);
          return (
            <Carte key={r} titre={LIBELLE_ROLE[r]}>
              {porteurs.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {r === "RH" ? "Personne en plus : les profils RH et DRH du portail ont ce rôle d'office." : "Personne n'a ce rôle."}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-slate-100 -my-2 text-sm">
                  {porteurs.map((h) => (
                    <li key={h.id} className="flex items-center justify-between py-2">
                      <span>
                        <span className="font-bold">{h.userNom ?? h.userId}</span>
                        <span className="text-xs text-slate-500 block">depuis le {dateFr(h.createdAt)}</span>
                      </span>
                      {modifiable && (
                        <button type="button" className="text-xs font-bold text-red-700 hover:underline" onClick={() => void retirer(h)}>
                          Retirer
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Carte>
          );
        })}
      </div>
    </div>
  );
}

function Parametrage({ modifiable }: { modifiable: boolean }) {
  const [r, setR] = useState<ReglagesAchats | null>(null);
  const [nouvelle, setNouvelle] = useState({ code: "", libelle: "", validationRhRequise: true });

  const charger = useCallback(async () => {
    try {
      setR(await achatsApi.reglages());
    } catch (e) {
      toast.depuisErreur(e, "Impossible de charger les réglages.");
    }
  }, []);

  useEffect(() => {
    let actif = true;
    achatsApi
      .reglages()
      .then((x) => actif && setR(x))
      .catch((e) => toast.depuisErreur(e, "Impossible de charger les réglages."));
    return () => {
      actif = false;
    };
  }, []);

  async function basculer(id: string, champ: "validationRhRequise" | "actif", valeur: boolean) {
    try {
      await achatsApi.modifierCategorie(id, { [champ]: valeur });
      toast.succes("Catégorie mise à jour.");
      await charger();
    } catch (e) {
      toast.depuisErreur(e, "La catégorie n'a pas été modifiée.");
    }
  }

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await achatsApi.creerCategorie(nouvelle);
      toast.succes(`Catégorie ${nouvelle.libelle} créée.`);
      setNouvelle({ code: "", libelle: "", validationRhRequise: true });
      await charger();
    } catch (err) {
      toast.depuisErreur(err, "La catégorie n'a pas été créée.");
    }
  }

  if (!r) return <Chargement forme="tableau" />;
  return (
    <div className="flex flex-col gap-5">
      <Carte titre="Catégories de matériel">
        <p className="text-sm text-slate-600 mb-3">La validation RH n&apos;est demandée que si au moins un article de la demande appartient à une catégorie qui l&apos;exige.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3 font-bold">Catégorie</th>
                <th className="py-2 pr-3 font-bold">Validation RH</th>
                <th className="py-2 font-bold">Proposée aux demandeurs</th>
              </tr>
            </thead>
            <tbody>
              {r.categories.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3">
                    <span className="font-bold">{c.libelle}</span> <span className="font-mono text-xs text-slate-400">{c.code}</span>
                  </td>
                  <td className="py-2 pr-3">
                    <input type="checkbox" className="accent-[#F0822A]" disabled={!modifiable} checked={c.validationRhRequise} onChange={(e) => void basculer(c.id, "validationRhRequise", e.target.checked)} aria-label={`Validation RH pour ${c.libelle}`} />
                  </td>
                  <td className="py-2">
                    <input type="checkbox" className="accent-[#F0822A]" disabled={!modifiable} checked={c.actif} onChange={(e) => void basculer(c.id, "actif", e.target.checked)} aria-label={`${c.libelle} proposée`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {modifiable && (
          <form onSubmit={creer} className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-[10rem_1fr_auto_auto] gap-3 items-end">
            <Champ libelle="Code">
              <input className={CLASSE_CHAMP} value={nouvelle.code} onChange={(e) => setNouvelle({ ...nouvelle, code: e.target.value.toUpperCase() })} placeholder="IMPRIMANTE" />
            </Champ>
            <Champ libelle="Libellé">
              <input className={CLASSE_CHAMP} value={nouvelle.libelle} onChange={(e) => setNouvelle({ ...nouvelle, libelle: e.target.value })} placeholder="Imprimantes" />
            </Champ>
            <label className="flex gap-2 items-center text-sm pb-2">
              <input type="checkbox" className="accent-[#F0822A]" checked={nouvelle.validationRhRequise} onChange={(e) => setNouvelle({ ...nouvelle, validationRhRequise: e.target.checked })} />
              Validation RH
            </label>
            <Bouton type="submit">Ajouter</Bouton>
          </form>
        )}
      </Carte>

      {r.circuit && (
        <Carte titre={`Circuit de validation (version ${r.circuit.version})`}>
          <ol className="flex flex-col gap-2 text-sm">
            {r.circuit.etapes.map((e, i) => (
              <li key={e.id} className="flex gap-3">
                <span className="w-6 h-6 shrink-0 flex items-center justify-center text-[11px] font-black bg-orange-50 text-[#C25E00] border border-orange-200">{i + 1}</span>
                <span>
                  <span className="font-bold">{LIBELLE_ETAPE[e.role] ?? e.role}</span>
                  <span className="text-slate-500">
                    {e.conditionRh ? " — seulement si une catégorie l'exige" : ""}
                    {e.role === "DG" ? (e.seuilMin != null ? ` — à partir de ${fcfa(e.seuilMin)}` : " — désactivée (aucun seuil fixé)") : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-500 mt-3">Le circuit est figé sur chaque demande au moment de son envoi : une modification ne change pas les demandes en cours.</p>
        </Carte>
      )}

      <Carte titre="Paramètres">
        <dl className="text-sm">
          {r.parametres.map((p) => (
            <div key={p.cle} className="flex flex-col sm:flex-row sm:gap-4 py-2 border-b border-slate-100 last:border-0">
              <dt className="sm:w-1/2 text-slate-600">{p.description || p.cle}</dt>
              <dd className="font-bold">{String(p.valeur)}</dd>
            </div>
          ))}
        </dl>
      </Carte>
    </div>
  );
}

function Journal() {
  const [entrees, setEntrees] = useState<EntreeJournalAchats[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    let actif = true;
    achatsApi
      .journal()
      .then((j) => actif && setEntrees(j))
      .catch((e) => actif && setErreur(messageErreur(e, "Impossible de charger le journal.")));
    return () => {
      actif = false;
    };
  }, []);
  if (erreur) return <p className="text-sm text-red-700">{erreur}</p>;
  if (!entrees) return <Chargement forme="tableau" />;
  return (
    <div className="bg-white border border-slate-200 overflow-x-auto">
      <p className="px-4 py-3 text-xs text-slate-500 border-b border-slate-200">Journal non modifiable : chaque action est enregistrée et ne peut être ni corrigée ni supprimée. 300 dernières entrées.</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50">
            <th className="py-2.5 px-3 font-bold">Date</th>
            <th className="py-2.5 px-3 font-bold">Personne</th>
            <th className="py-2.5 px-3 font-bold">Action</th>
            <th className="py-2.5 px-3 font-bold">Objet</th>
          </tr>
        </thead>
        <tbody>
          {entrees.map((e) => (
            <tr key={e.id} className="border-b border-slate-100">
              <td className="py-2 px-3 whitespace-nowrap text-slate-500">{dateFr(e.createdAt, true)}</td>
              <td className="py-2 px-3">{e.acteurNom ?? "—"}</td>
              <td className="py-2 px-3">{LIBELLE_ACTION[e.action] ?? e.action}</td>
              <td className="py-2 px-3 font-mono text-xs text-slate-500">{e.objet}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ReglagesAchatsPage() {
  const { aRole } = useAchats();
  const admin = aRole("ADMIN_ACHATS");
  const [onglet, setOnglet] = useState<"roles" | "parametrage" | "journal">("roles");
  if (!admin && !aRole("AUDITEUR")) return <p className="text-sm text-slate-600">Cet écran est réservé à l&apos;administration de l&apos;application.</p>;
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Réglages" sousTitre={admin ? "Qui fait quoi, catégories de matériel, circuit et journal." : "Consultation (lecture seule)."} />
      <Onglets
        onglets={[
          { cle: "roles", libelle: "Rôles" },
          { cle: "parametrage", libelle: "Catégories et circuit" },
          { cle: "journal", libelle: "Journal d'audit" },
        ]}
        actif={onglet}
        onChange={setOnglet}
      />
      {onglet === "roles" ? <Roles modifiable={admin} /> : onglet === "parametrage" ? <Parametrage modifiable={admin} /> : <Journal />}
    </div>
  );
}
