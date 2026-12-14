"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { caisseApi, type Caisse, type DetailDemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { confirmer } from "@/lib/ui/confirmer";
import { signalerMajCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Carte, Chargement, Parcours, gestesPaiement } from "@/features/caisse/components/Elements";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { PieceCaisse } from "@/features/caisse/components/PieceCaisse";
import { LIBELLE_ROLE, LIBELLE_TYPE, dateFr, fcfa, phraseStatut } from "@/features/caisse/utils";

const champ = "w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#F0822A]";

export default function DetailDemandeCaissePage() {
  const { id } = useParams<{ id: string }>();
  const { profil } = useCaisse();
  const router = useRouter();
  // La même fiche sert dans chaque rubrique (/caisse/a-faire/[id], /caisse/historique/[id]…) :
  // le menu reste sur la rubrique de travail. /caisse/demandes = les demandes de la personne connectée.
  const chemin = usePathname() ?? "";
  const rubrique = chemin.slice(0, chemin.lastIndexOf("/")) || "/caisse/demandes";
  // Toujours la rubrique, jamais l'historique du navigateur : après un changement
  // de compte, « précédent » ramènerait sur les pages de la personne d'avant.
  const retour = () => router.push(rubrique);
  const boutonRetour = (
    <button
      type="button"
      onClick={retour}
      className="inline-flex items-center gap-2 mb-4 px-3 py-2 -ml-3 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A]"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
      Retour
    </button>
  );
  const [d, setD] = useState<DetailDemandeCaisse | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [motifRefus, setMotifRefus] = useState("");
  const [refusOuvert, setRefusOuvert] = useState(false);
  const [caisses, setCaisses] = useState<Caisse[]>([]);
  const [caisseId, setCaisseId] = useState("");
  const [beneficiaire, setBeneficiaire] = useState("");
  const [compte, setCompte] = useState("");
  const [edition, setEdition] = useState<{ montant: string; motif: string; beneficiaire: string } | null>(null);
  const [voirPiece, setVoirPiece] = useState(false);

  const charger = useCallback(async () => {
    try {
      setD(await caisseApi.detail(id));
    } catch (e) {
      setIntrouvable(true);
      toast.depuisErreur(e, "La demande n'a pas pu être chargée.");
    }
  }, [id]);

  useEffect(() => {
    charger();
  }, [charger]);

  // « Mes demandes » est l'espace personnel : le dossier de quelqu'un d'autre
  // (lien d'une notification, par exemple) s'ouvre dans « À faire ».
  // Et l'inverse : ma propre demande ne s'ouvre pas dans « À faire ».
  const aMoi = !!d && !!profil && d.demandeurId === profil.id;
  const pasAMoi = !!d && !!profil && d.demandeurId !== profil.id;
  useEffect(() => {
    if (pasAMoi && rubrique === "/caisse/demandes") router.replace(`/caisse/a-faire/${id}`);
    else if (aMoi && rubrique === "/caisse/a-faire") router.replace(`/caisse/demandes/${id}`);
  }, [aMoi, pasAMoi, rubrique, id, router]);

  useEffect(() => {
    if (d?.actions.includes("decaisser") && caisses.length === 0) {
      caisseApi.caisses().then((c) => {
        const actives = c.filter((x) => x.actif);
        setCaisses(actives);
        setCaisseId(actives[0]?.id ?? "");
      }).catch(() => undefined);
      setBeneficiaire(d.beneficiaire || d.demandeurNom || "");
    }
  }, [d, caisses.length]);

  const agir = async (fn: () => Promise<DetailDemandeCaisse | unknown>, succes: string, echec: string) => {
    setOccupe(true);
    try {
      const r = await fn();
      if (r && typeof r === "object" && "actions" in (r as object)) setD(r as DetailDemandeCaisse);
      else await charger();
      toast.succes(succes);
      signalerMajCaisse();
      return true;
    } catch (e) {
      toast.depuisErreur(e, echec);
      return false;
    } finally {
      setOccupe(false);
    }
  };

  if (introuvable)
    return (
      <div>
        {boutonRetour}
        <p className="text-sm text-slate-600">Cette demande est introuvable ou ne vous est pas accessible.</p>
      </div>
    );
  if (!d) return <Chargement forme="dossier" />;

  const a = (x: string) => d.actions.includes(x);
  const justificatifs = d.fichiers.filter((f) => f.nature === "JUSTIFICATIF");
  const bon = d.fichiers.find((f) => f.nature === "BON");
  const pieceArchivee = d.fichiers.find((f) => f.nature === "PIECE");
  const dernierRefus = [...d.validations].reverse().find((v) => v.decision === "NON");
  const gestes = gestesPaiement(d);
  const iGeste = gestes.findIndex((g) => g.statut === d.statut);
  const gesteAval = ["editerPiece", "decaisser", "archiverBon", "comptabiliser"].some(a);
  // Qui doit agir maintenant, et quoi faire : dit à tous ceux qui n'ont pas la main
  const prochaine: { qui: string; quoi: string } | null = d.statut.startsWith("EN_VALIDATION")
    ? { qui: d.etape?.role === "SUPERIEUR" ? "Le supérieur hiérarchique" : LIBELLE_ROLE[d.etape?.role ?? ""] ?? "Le valideur", quoi: "valide ou refuse la demande" }
    : iGeste >= 0
      ? { qui: gestes[iGeste]!.qui === "Comptable" ? "Le comptable" : "Le caissier", quoi: gestes[iGeste]!.geste.charAt(0).toLowerCase() + gestes[iGeste]!.geste.slice(1) }
      : null;
  const sansAction = !d.actions.some((x) => x !== "imprimerPiece");

  return (
    <div>
      {boutonRetour}
      <div className="bg-white border border-slate-200 p-5 mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C25E00]">{LIBELLE_TYPE[d.type]} · {d.reference}</p>
            <h1 className="text-xl font-black tracking-tight mt-1">{d.motif}</h1>
            <p className="text-sm text-slate-500 mt-1">Demandé par {d.demandeurNom ?? "—"} le {dateFr(d.createdAt)}</p>
          </div>
          <p className="text-2xl font-black whitespace-nowrap">{fcfa(d.montant)}</p>
        </div>
        <p className="mt-4 text-base font-semibold text-slate-800">{phraseStatut(d, profil?.id)}</p>
        <div className="mt-4"><Parcours d={d} /></div>
      </div>

      {d.statut === "RETOURNEE" && dernierRefus && (
        <div className="mb-4 border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-bold">Refusée par {dernierRefus.valideurNom ?? "—"} ({LIBELLE_ROLE[dernierRefus.role] ?? dernierRefus.role})</p>
          <p className="mt-1">Motif : {dernierRefus.motif}</p>
          <p className="mt-1 text-xs">Corrigez ce qui est demandé (bouton « Corriger »), puis cliquez sur « Renvoyer ma demande ».</p>
        </div>
      )}

      {sansAction && prochaine && (
        <div className="mb-4 bg-white border border-slate-200 border-l-4 border-l-[#F0822A] px-5 py-4 flex flex-wrap items-center gap-x-6 gap-y-1">
          <p className="text-[13px] font-semibold text-slate-500">Prochaine étape</p>
          <p className="text-sm text-slate-900 flex-1 min-w-60">
            <span className="font-bold">{prochaine.qui}</span> {prochaine.quoi}. Le dossier l&apos;attend dans son espace « À faire ».
          </p>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* ── Actions permises (calculées par l'API) ── */}
          {d.actions.some((x) => x !== "imprimerPiece") && (
            <Carte titre="À vous de jouer" className="border-2 border-[#F0822A]">
              <div className="flex flex-col gap-3">
                {/* Paiement : les 4 gestes, dans l'ordre, et celui à faire maintenant */}
                {gesteAval && iGeste >= 0 && (
                  <ol className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 border border-slate-200 mb-1">
                    {gestes.map((g, i) => (
                      <li key={g.statut} className={`px-3 py-2.5 ${i === iGeste ? "bg-orange-50" : "bg-white"}`}>
                        <span className={`inline-flex w-5 h-5 items-center justify-center text-[10px] font-black ${i < iGeste ? "bg-slate-900 text-white" : i === iGeste ? "bg-[#F0822A] text-white" : "bg-slate-100 text-slate-500"}`}>
                          {i < iGeste ? "✓" : i + 1}
                        </span>
                        <span className={`mt-1.5 block text-[12px] font-bold ${i <= iGeste ? "text-slate-900" : "text-slate-400"}`}>{g.label}</span>
                        <span className="block text-[11px] text-slate-500">{g.qui}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {a("decider") && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm">
                      On attend votre validation ({LIBELLE_ROLE[d.etape?.role ?? ""]}). Vérifiez le montant et les justificatifs.{" "}
                      {d.circuit?.regleRefus === "RETOUR_DEMANDEUR"
                        ? "Un refus renvoie la demande au demandeur."
                        : "Un refus renvoie la demande à l'étape de validation précédente."}
                    </p>
                    {refusOuvert ? (
                      <div className="flex flex-col gap-2">
                        <textarea className={`${champ} min-h-20`} placeholder="Motif du refus (obligatoire)" value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)} />
                        <div className="flex gap-2">
                          <Bouton variante="danger" disabled={occupe || motifRefus.trim().length < 5}
                            onClick={async () => { if (await agir(() => caisseApi.decider(d.id, "NON", motifRefus.trim()), "Refus enregistré.", "Le refus n'a pas pu être enregistré.")) { setRefusOuvert(false); setMotifRefus(""); } }}>
                            Confirmer le refus
                          </Bouton>
                          <Bouton variante="secondaire" onClick={() => setRefusOuvert(false)}>Annuler</Bouton>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Bouton disabled={occupe} onClick={() => agir(() => caisseApi.decider(d.id, "OK"), "Demande validée.", "La validation n'a pas pu être enregistrée.")}>Valider</Bouton>
                        <Bouton variante="danger" disabled={occupe} onClick={() => setRefusOuvert(true)}>Refuser</Bouton>
                      </div>
                    )}
                  </div>
                )}

                {a("editerPiece") && (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm flex-1">Tout le monde a validé. <span className="font-bold">Éditez la pièce de caisse</span> : elle reçoit un numéro unique et s’imprime. Ensuite viendra la remise de l’argent.</p>
                    <Bouton disabled={occupe} onClick={async () => { if (await agir(() => caisseApi.editerPiece(d.id), "Pièce de caisse éditée.", "La pièce n'a pas pu être éditée.")) setVoirPiece(true); }}>Éditer la pièce</Bouton>
                  </div>
                )}

                {a("decaisser") && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm">Remettez <span className="font-bold">{fcfa(d.montant)}</span> au bénéficiaire et faites-lui signer le bon (en bas de la pièce imprimée). Cliquez ensuite pour enregistrer la sortie d’argent.</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select className={champ} value={caisseId} onChange={(e) => setCaisseId(e.target.value)}>
                        {caisses.length === 0 && <option value="">Aucune caisse active</option>}
                        {caisses.map((c) => <option key={c.id} value={c.id}>{c.libelle} · solde {fcfa(c.solde)}</option>)}
                      </select>
                      <input className={champ} placeholder="Bénéficiaire qui reçoit les fonds" value={beneficiaire} onChange={(e) => setBeneficiaire(e.target.value)} />
                    </div>
                    {(() => {
                      const c = caisses.find((x) => x.id === caisseId);
                      return c && c.solde < d.montant ? (
                        <p className="text-xs font-semibold text-red-700">
                          Solde insuffisant ({fcfa(c.solde)}) : il manque {fcfa(d.montant - c.solde)}. La Trésorerie ou la DFC doit d’abord approvisionner la caisse (Gestion de la caisse).
                        </p>
                      ) : null;
                    })()}
                    {caisses.length === 0 && (
                      <p className="text-xs font-semibold text-red-700">Aucune caisse active : la DFC doit d’abord en créer une (Gestion de la caisse), puis la Trésorerie l’approvisionner.</p>
                    )}
                    <div>
                      <Bouton disabled={occupe || !caisseId} onClick={() => agir(() => caisseApi.decaisser(d.id, { caisseId, beneficiaire }), "Décaissement enregistré.", "Le décaissement n'a pas pu être enregistré.")}>J’ai remis l’argent</Bouton>
                    </div>
                  </div>
                )}

                {a("archiverBon") && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm">Scannez ou photographiez le <span className="font-bold">bon signé par le bénéficiaire</span> et joignez-le au dossier. Ensuite, le comptable comptabilise.</p>
                    <label className="inline-block w-fit px-4 py-2 text-sm font-bold bg-[#F0822A] text-white cursor-pointer hover:bg-[#d96f1c]">
                      {occupe ? "Envoi…" : "Joindre le bon signé (PDF, JPG, PNG)"}
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" disabled={occupe}
                        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) agir(() => caisseApi.archiverBon(d.id, f), "Bon archivé.", "Le bon n'a pas pu être archivé."); }} />
                    </label>
                  </div>
                )}

                {a("comptabiliser") && (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm">Enregistrez {d.type === "AVANCE" ? "la sortie de caisse" : "la sortie de caisse et les justificatifs"} en comptabilité. Le dossier sera clos.</p>
                    <div className="flex flex-wrap gap-2">
                      <input className={`${champ} max-w-xs`} placeholder="Compte (facultatif)" value={compte} onChange={(e) => setCompte(e.target.value)} />
                      <Bouton disabled={occupe} onClick={() => agir(() => caisseApi.comptabiliser(d.id, compte.trim() || undefined), "Mouvement comptabilisé : dossier clos.", "La comptabilisation n'a pas pu être enregistrée.")}>Comptabiliser</Bouton>
                    </div>
                  </div>
                )}

                {(a("soumettre") || a("annuler") || a("modifier")) && (
                  <div className="flex flex-wrap gap-2">
                    {a("soumettre") && <Bouton disabled={occupe} onClick={() => agir(() => caisseApi.soumettre(d.id), d.statut === "RETOURNEE" ? "Demande renvoyée." : "Demande envoyée.", "La demande n'a pas pu être soumise.")}>{d.statut === "RETOURNEE" ? "Renvoyer ma demande" : "Envoyer ma demande"}</Bouton>}
                    {a("modifier") && !edition && <Bouton variante="secondaire" onClick={() => setEdition({ montant: String(d.montant), motif: d.motif, beneficiaire: d.beneficiaire ?? "" })}>Corriger</Bouton>}
                    {a("annuler") && <Bouton variante="danger" disabled={occupe} onClick={async () => { const ok = await confirmer({ titre: "Annuler cette demande ?", message: `Demande ${d.reference}.`, points: ["La demande sort du circuit de validation.", "Une demande annulée ne peut pas être réactivée."], libelleConfirmer: "Annuler la demande", libelleAnnuler: "Garder la demande", ton: "danger" }); if (ok) agir(() => caisseApi.annuler(d.id), "Demande annulée.", "La demande n'a pas pu être annulée."); }}>Annuler la demande</Bouton>}
                  </div>
                )}

                {edition && (
                  <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input className={champ} inputMode="numeric" value={edition.montant} onChange={(e) => setEdition({ ...edition, montant: e.target.value.replace(/[^\d\s]/g, "") })} />
                      <input className={champ} placeholder="Bénéficiaire" value={edition.beneficiaire} onChange={(e) => setEdition({ ...edition, beneficiaire: e.target.value })} />
                    </div>
                    <textarea className={`${champ} min-h-20`} value={edition.motif} onChange={(e) => setEdition({ ...edition, motif: e.target.value })} />
                    <div className="flex gap-2">
                      <Bouton disabled={occupe} onClick={async () => { if (await agir(() => caisseApi.modifier(d.id, { montant: edition.montant.replace(/\s/g, ""), motif: edition.motif, beneficiaire: edition.beneficiaire }), "Modifications enregistrées.", "Les modifications n'ont pas pu être enregistrées.")) setEdition(null); }}>Enregistrer</Bouton>
                      <Bouton variante="secondaire" onClick={() => setEdition(null)}>Fermer</Bouton>
                    </div>
                  </div>
                )}
              </div>
            </Carte>
          )}

          <Carte titre="Détail">
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-xs text-slate-500">Montant</dt><dd className="text-lg font-black">{fcfa(d.montant)}</dd></div>
              <div><dt className="text-xs text-slate-500">Bénéficiaire</dt><dd>{d.beneficiaire || d.demandeurNom || "—"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Motif</dt><dd className="whitespace-pre-wrap">{d.motif}</dd></div>
              <div><dt className="text-xs text-slate-500">Supérieur hiérarchique</dt><dd>{d.superieurNom ?? "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">Soumise le</dt><dd>{dateFr(d.soumiseLe, true)}</dd></div>
              {d.piece && <div><dt className="text-xs text-slate-500">Pièce de caisse</dt><dd className="font-mono font-bold">{d.piece.numero}</dd></div>}
              {d.mouvement && <div><dt className="text-xs text-slate-500">Décaissement</dt><dd>{dateFr(d.mouvement.createdAt, true)} · {d.mouvement.caisse.libelle} · par {d.mouvement.effectueParNom ?? "—"}</dd></div>}
              {d.ecriture && <div><dt className="text-xs text-slate-500">Écriture comptable</dt><dd>{d.ecriture.reference}{d.ecriture.compte ? ` · compte ${d.ecriture.compte}` : ""} · {dateFr(d.ecriture.createdAt)}</dd></div>}
            </dl>
          </Carte>

          <Carte titre="Documents">
            <div className="flex flex-col gap-3 text-sm">
              <div>
                <p className="text-xs font-bold text-slate-600 mb-1">Justificatifs</p>
                {justificatifs.length === 0 && <p className="text-slate-500">Aucun justificatif.</p>}
                <ul className="flex flex-col gap-1">
                  {justificatifs.map((f) => (
                    <li key={f.id} className="flex items-center justify-between border border-slate-200 px-3 py-1.5">
                      <a href={caisseApi.urlFichier(f.id)} target="_blank" rel="noreferrer" className="text-[#C25E00] font-semibold hover:underline truncate">{f.nomFichier}</a>
                      {a("joindre") && (
                        <button className="text-xs text-red-600 font-bold" disabled={occupe} onClick={() => agir(() => caisseApi.retirerJustificatif(d.id, f.id), "Justificatif retiré.", "Le justificatif n'a pas pu être retiré.")}>Retirer</button>
                      )}
                    </li>
                  ))}
                </ul>
                {a("joindre") && (
                  <label className="inline-block mt-2 text-xs font-bold text-[#C25E00] cursor-pointer hover:underline">
                    + Ajouter un justificatif
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) agir(() => caisseApi.joindre(d.id, f), "Justificatif ajouté.", "Le justificatif n'a pas pu être ajouté."); }} />
                  </label>
                )}
              </div>
              {pieceArchivee && (
                <div>
                  <p className="text-xs font-bold text-slate-600 mb-1">Pièce de caisse archivée (PDF)</p>
                  <a href={caisseApi.urlFichier(pieceArchivee.id)} target="_blank" rel="noreferrer" className="text-[#C25E00] font-semibold hover:underline">{pieceArchivee.nomFichier}</a>
                </div>
              )}
              {bon && (
                <div>
                  <p className="text-xs font-bold text-slate-600 mb-1">Bon de caisse signé</p>
                  <a href={caisseApi.urlFichier(bon.id)} target="_blank" rel="noreferrer" className="text-[#C25E00] font-semibold hover:underline">{bon.nomFichier}</a>
                </div>
              )}
              {d.piece && (
                <div>
                  <button className="text-xs font-bold text-[#C25E00] hover:underline" onClick={() => setVoirPiece((v) => !v)}>
                    {voirPiece ? "Masquer la pièce de caisse" : `Afficher la pièce de caisse ${d.piece.numero}`}
                  </button>
                </div>
              )}
            </div>
          </Carte>

          {voirPiece && d.piece && <PieceCaisse d={d} />}
        </div>

        <div className="flex flex-col gap-4">
          <Carte titre="Décisions">
            {d.validations.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune décision pour l’instant.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {d.validations.map((v) => (
                  <li key={v.id} className="border-l-4 pl-3 py-1" style={{ borderColor: v.decision === "OK" ? "#059669" : "#dc2626" }}>
                    <p className="font-bold">{v.decision === "OK" ? "Validée" : "Refusée"} · {LIBELLE_ROLE[v.role] ?? v.role}</p>
                    <p className="text-xs text-slate-500">{v.valideurNom ?? "—"} · {dateFr(v.createdAt, true)}</p>
                    {v.motif && <p className="text-xs mt-0.5">« {v.motif} »</p>}
                  </li>
                ))}
              </ul>
            )}
          </Carte>
          <Carte titre="Historique complet">
            <ul className="flex flex-col gap-1.5 text-xs">
              {d.journal.map((j) => (
                <li key={j.id}>
                  <span className="text-slate-500">{dateFr(j.createdAt, true)}</span> · <span className="font-semibold">{j.action.replace(/_/g, " ").toLowerCase()}</span> · {j.acteurNom ?? "—"}
                </li>
              ))}
            </ul>
          </Carte>
        </div>
      </div>
    </div>
  );
}
