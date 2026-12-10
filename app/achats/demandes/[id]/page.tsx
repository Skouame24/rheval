// ============================================================
// app/achats/demandes/[id]/page.tsx — une demande d'achat
// Suivi, motif de retour, articles, prix et budget (selon les droits),
// commande, réception, remise, pièces, historique ; actions à droite.
// ============================================================

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { achatsApi, type DetailDemandeAchat } from "@/lib/api/achats.api";
import { messageErreur } from "@/lib/ui/toast";
import { Carte, Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { BadgeStatut, BadgeUrgence, Suivi, phraseDemande } from "@/features/achats/components/Elements";
import { ActionsDemande } from "@/features/achats/components/Actions";
import { LIBELLE_ACTION, LIBELLE_ROLE, LIBELLE_URGENCE, dateFr, fcfa } from "@/features/achats/libelles";

const TYPE_PIECE: Record<string, string> = { DEVIS: "Devis", BON_COMMANDE: "Bon de commande", BON_LIVRAISON: "Bon de livraison", PV_REMISE: "PV de remise", AUTRE: "Document" };
const CONFORMITE: Record<string, string> = { CONFORME: "Conforme", NON_CONFORME: "Non conforme", PARTIELLE: "Partielle" };

function Ligne({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4 py-2 border-b border-slate-100 last:border-0 text-sm">
      <dt className="sm:w-44 shrink-0 text-slate-500">{libelle}</dt>
      <dd className="text-slate-900 font-medium min-w-0">{children}</dd>
    </div>
  );
}

export default function DetailDemandeAchatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { profil } = useAchats();
  const [d, setD] = useState<DetailDemandeAchat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      setD(await achatsApi.detail(id));
      setErreur(null);
    } catch (e) {
      setErreur(messageErreur(e, "Impossible d'ouvrir la demande."));
    }
  }, [id]);

  useEffect(() => {
    let actif = true;
    achatsApi
      .detail(id)
      .then((r) => actif && setD(r))
      .catch((e) => actif && setErreur(messageErreur(e, "Impossible d'ouvrir la demande.")));
    return () => {
      actif = false;
    };
  }, [id]);

  const retour = () => (window.history.length > 1 ? router.back() : router.push("/achats/demandes"));
  const boutonRetour = (
    <button type="button" onClick={retour} className="inline-flex items-center gap-2 mb-4 px-3 py-2 -ml-3 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A]">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      Retour
    </button>
  );

  if (erreur)
    return (
      <div>
        {boutonRetour}
        <div className="bg-white border border-red-200 p-6 flex gap-3 text-sm text-red-800">
          <IconeAttention className="shrink-0 text-red-600" />
          <p>{erreur}</p>
        </div>
      </div>
    );
  if (!d) return <Chargement forme="dossier" />;

  const pour = d.beneficiaireId !== d.demandeurId ? d.beneficiaireNom : null;
  const aActions = d.actions.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        {boutonRetour}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-mono font-bold text-[#C25E00]">{d.numero ?? "Brouillon"}</p>
            <h1 className="text-xl font-black tracking-tight text-slate-900 mt-1">{d.objet || "Demande sans article"}</h1>
            <p className="text-sm text-slate-500 mt-1">
              {d.demandeurNom}
              {pour ? `, pour ${pour}` : ""}
              {d.departement ? ` · ${d.departement}` : ""}
              {d.soumiseLe ? ` · envoyée le ${dateFr(d.soumiseLe)}` : ""}
            </p>
          </div>
          <div className="flex gap-1.5">
            <BadgeUrgence urgence={d.urgence} />
            <BadgeStatut statut={d.statut} />
          </div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 p-5">
        <p className="text-sm text-slate-700 mb-4">{phraseDemande(d, profil?.id)}</p>
        <Suivi etapes={d.suivi} statut={d.statut} />
      </section>

      {d.motifEnCours && d.statut !== "EN_CHIFFRAGE" && (
        <div className={`border p-4 text-sm ${d.motifEnCours.decision === "REJET" ? "bg-red-50 border-red-300 text-red-900" : "bg-amber-50 border-amber-300 text-amber-900"}`}>
          <p className="font-bold">
            {d.motifEnCours.decision === "REJET" ? "Rejetée" : "Renvoyée pour correction"} par {d.motifEnCours.par ?? "le valideur"} ({LIBELLE_ROLE[d.motifEnCours.role] ?? d.motifEnCours.role}), le {dateFr(d.motifEnCours.date)}
          </p>
          <p className="mt-1 whitespace-pre-line">« {d.motifEnCours.motif} »</p>
        </div>
      )}

      <div className={`grid gap-5 ${aActions ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
        <div className="flex flex-col gap-5 min-w-0 order-2 lg:order-1">
          <Carte titre="Le besoin">
            <ul className="flex flex-col divide-y divide-slate-100 -my-2">
              {d.lignes.map((l) => (
                <li key={l.id} className="py-3 flex gap-3">
                  <span className="w-10 h-10 shrink-0 flex items-center justify-center bg-orange-50 border border-orange-100 text-sm font-black text-[#C25E00]">×{l.quantite}</span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">{l.designation}</p>
                    <p className="text-xs text-slate-500">{l.categorie.libelle}</p>
                    {l.specifications && <p className="text-sm text-slate-600 mt-1 whitespace-pre-line">{l.specifications}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-4 pt-2 border-t border-slate-200">
              <Ligne libelle="Justification">
                <span className="whitespace-pre-line">{d.justification}</span>
              </Ligne>
              <Ligne libelle="Urgence">{LIBELLE_URGENCE[d.urgence]}</Ligne>
              {d.dateSouhaitee && <Ligne libelle="Souhaitée pour le">{dateFr(d.dateSouhaitee)}</Ligne>}
              <Ligne libelle="Validation RH">{d.rhRequise ? "Requise pour ce matériel" : "Non requise pour ce matériel"}</Ligne>
            </dl>
          </Carte>

          {(d.chiffrage || d.engagement) && (
            <Carte titre="Prix et budget">
              <dl>
                {d.chiffrage && (
                  <>
                    <Ligne libelle="Montant retenu">
                      <span className="text-lg font-black">{fcfa(d.chiffrage.montantTtc)}</span> TTC
                    </Ligne>
                    <Ligne libelle="Fournisseur">{d.chiffrage.fournisseurRetenu}</Ligne>
                    <Ligne libelle="Chiffré par">
                      {d.chiffrage.acheteurNom ?? "—"}, le {dateFr(d.chiffrage.createdAt)}
                    </Ligne>
                    {d.chiffrage.alternativeProposee && <Ligne libelle="Alternative">Article différent proposé par le service Achats</Ligne>}
                    {d.chiffrage.commentaire && (
                      <Ligne libelle="Commentaire">
                        <span className="whitespace-pre-line">{d.chiffrage.commentaire}</span>
                      </Ligne>
                    )}
                  </>
                )}
                {d.engagement && (
                  <Ligne libelle="Budget engagé">
                    {fcfa(d.engagement.montant)} sur {d.engagement.ligne.code} — {d.engagement.ligne.libelle} ({d.engagement.ligne.exercice}), par {d.engagement.financeNom ?? "la Finance"} le {dateFr(d.engagement.createdAt)}
                  </Ligne>
                )}
              </dl>
              {d.chiffragesPrecedents.length > 0 && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-bold text-slate-600">Chiffrages précédents ({d.chiffragesPrecedents.length})</summary>
                  <ul className="mt-2 flex flex-col gap-1 text-slate-600">
                    {d.chiffragesPrecedents.map((c) => (
                      <li key={c.id}>
                        {fcfa(c.montantTtc)} chez {c.fournisseurRetenu} — {c.acheteurNom ?? "—"}, {dateFr(c.createdAt)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Carte>
          )}

          {(d.bonCommande || d.receptions.length > 0 || d.remise) && (
            <Carte titre="Commande et livraison">
              <dl>
                {d.bonCommande && (
                  <Ligne libelle="Bon de commande">
                    <span className="font-mono">{d.bonCommande.numero}</span> — {fcfa(d.bonCommande.montant)} chez {d.bonCommande.fournisseur}, émis par {d.bonCommande.emisParNom ?? "—"} le {dateFr(d.bonCommande.createdAt)}
                  </Ligne>
                )}
                {d.receptions.map((r) => (
                  <Ligne key={r.id} libelle={`Réception du ${dateFr(r.dateReception)}`}>
                    <span className={r.conformite === "CONFORME" ? "text-emerald-700 font-bold" : "text-red-700 font-bold"}>{CONFORMITE[r.conformite]}</span>
                    {r.commentaire ? ` — ${r.commentaire}` : ""} ({r.receptionneParNom ?? "—"})
                  </Ligne>
                ))}
                {d.remise && (
                  <Ligne libelle="Remise">
                    Le {dateFr(d.remise.dateRemise)} à {d.remise.beneficiaireNom ?? "—"}, par {d.remise.remisParNom ?? "—"}
                  </Ligne>
                )}
              </dl>
            </Carte>
          )}

          {d.pieces.length > 0 && (
            <Carte titre="Documents">
              <ul className="flex flex-col gap-2 text-sm">
                {d.pieces.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 px-3 py-2">
                    <span className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-500 mr-2">{TYPE_PIECE[p.type] ?? p.type}</span>
                      <a href={achatsApi.urlFichier(p.id)} target="_blank" rel="noopener noreferrer" className="font-bold text-[#C25E00] hover:underline break-all">
                        {p.nomFichier}
                      </a>
                    </span>
                    <span className="text-xs text-slate-500">
                      {Math.max(1, Math.round(p.tailleOctets / 1024))} Ko · {p.deposeParNom ?? "—"} · {dateFr(p.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          {d.historique.length > 0 && (
            <Carte titre="Historique">
              <ol className="flex flex-col gap-3 text-sm">
                {[...d.historique].reverse().map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span className="mt-1.5 w-2 h-2 shrink-0 bg-[#F0822A]" aria-hidden />
                    <div className="min-w-0">
                      <p>
                        <span className="font-bold text-slate-900">{LIBELLE_ACTION[h.action] ?? h.action}</span>
                        <span className="text-slate-500"> — {h.acteurNom ?? "—"}, {dateFr(h.date, true)}</span>
                      </p>
                      {h.motif && <p className="text-slate-600 italic whitespace-pre-line">« {h.motif} »</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </Carte>
          )}
        </div>

        {aActions && (
          <aside className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-20">
              <ActionsDemande d={d} rafraichir={charger} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
