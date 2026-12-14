// ============================================================
// app/achats/demandes/[id]/page.tsx — une demande d'achat
// Suivi, motif de retour, articles, prix et budget (selon les droits),
// commande, réception, remise, pièces, historique ; actions à droite.
// La même fiche sert dans chaque rubrique (/achats/a-traiter/[id],
// /achats/service/[id]…) : le menu reste sur la rubrique de travail.
// Sous /achats/demandes, seulement les demandes de la personne connectée.
// ============================================================

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { achatsApi, type DetailDemandeAchat } from "@/lib/api/achats.api";
import { messageErreur } from "@/lib/ui/toast";
import { Chargement } from "@/features/caisse/components/Elements";
import { IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { BadgeStatut, BadgeUrgence, Carte, IconeCategorie, Suivi, phraseDemande } from "@/features/achats/components/Elements";
import { ActionsDemande } from "@/features/achats/components/Actions";
import { LIBELLE_ACTION, LIBELLE_ROLE, LIBELLE_URGENCE, dateFr, depuis, fcfa } from "@/features/achats/libelles";

const TYPE_PIECE: Record<string, string> = { DEVIS: "Devis", BON_COMMANDE: "Bon de commande", BON_LIVRAISON: "Bon de livraison", PV_REMISE: "PV de remise", AUTRE: "Document" };
const CONFORMITE: Record<string, string> = { CONFORME: "Conforme", NON_CONFORME: "Non conforme", PARTIELLE: "Partielle" };

export default function DetailDemandeAchatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const chemin = usePathname() ?? "";
  const rubrique = chemin.slice(0, chemin.lastIndexOf("/")) || "/achats/demandes";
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

  // « Mes demandes » est l'espace personnel : la demande de quelqu'un d'autre
  // (lien d'une notification, par exemple) s'ouvre dans « À traiter ».
  // Et l'inverse : ma propre demande ne s'ouvre pas dans un espace de validation.
  const aMoi = !!d && !!profil && d.demandeurId === profil.id;
  const pasAMoi = !!d && !!profil && d.demandeurId !== profil.id;
  useEffect(() => {
    if (pasAMoi && rubrique === "/achats/demandes") router.replace(`/achats/a-traiter/${id}`);
    else if (aMoi && ["/achats/a-traiter", "/achats/service", "/achats/finance", "/achats/traitees"].includes(rubrique)) router.replace(`/achats/demandes/${id}`);
  }, [aMoi, pasAMoi, rubrique, id, router]);

  // Toujours la rubrique, jamais l'historique du navigateur : après un changement
  // de compte, « précédent » ramènerait sur les pages de la personne d'avant.
  const retour = () => router.push(rubrique);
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
  const enCours = d.suivi.find((e) => e.etat === "EN_COURS");
  const faits: Array<{ libelle: string; valeur: React.ReactNode }> = [
    { libelle: "Demandée par", valeur: d.demandeurNom ?? "—" },
    pour ? { libelle: "Pour", valeur: pour } : { libelle: "Service", valeur: d.departement ?? "—" },
    { libelle: "Urgence", valeur: LIBELLE_URGENCE[d.urgence] },
    { libelle: "Souhaitée pour le", valeur: d.dateSouhaitee ? dateFr(d.dateSouhaitee) : "Pas de date" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div>
        {boutonRetour}
        {/* En-tête et suivi : un seul bloc, la frise est le cœur de la page */}
        <header className="bg-white border border-slate-200 border-t-4 border-t-[#F0822A]">
          <div className="p-5 sm:px-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                <span className="font-mono font-bold text-slate-700">{d.numero ?? "Brouillon"}</span>
                {d.soumiseLe && <span>Envoyée le {dateFr(d.soumiseLe)}</span>}
                {d.departement && <span>{d.departement}</span>}
              </p>
              <h1 className="mt-1.5 text-[22px] sm:text-[26px] leading-tight font-black tracking-tight text-slate-900">{d.objet || "Demande sans article"}</h1>
              <p className={`mt-1.5 text-[13px] ${d.statut === "RETOURNEE" || d.statut === "REJETEE" ? "text-red-700 font-semibold" : "text-slate-600"}`}>{phraseDemande(d, profil?.id)}</p>
            </div>
            <div className="flex gap-1.5">
              <BadgeUrgence urgence={d.urgence} />
              <BadgeStatut statut={d.statut} />
            </div>
          </div>
          {d.statut !== "BROUILLON" && (
            <div className="px-5 sm:px-6 pt-5 pb-6 border-t border-slate-100 bg-gradient-to-b from-slate-50/80 to-white">
              <Suivi etapes={d.suivi} statut={d.statut} />
              {enCours && !["REJETEE", "ANNULEE", "EXPIREE", "RETOURNEE"].includes(d.statut) && (
                <p className="mt-5 text-[12px] text-slate-500 md:text-center">
                  Étape en cours : <strong className="text-slate-800">{enCours.libelle}</strong>
                  {enCours.acteurNom ? ` (${enCours.acteurNom})` : ""}, {depuis(d.updatedAt)}.
                </p>
              )}
            </div>
          )}
          <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-100 divide-x divide-slate-100">
            {faits.map((f, i) => (
              <div key={f.libelle} className={`px-5 sm:px-6 py-3.5 ${i >= 2 ? "border-t border-slate-100 lg:border-t-0" : ""}`}>
                <dt className="text-[11px] text-slate-500">{f.libelle}</dt>
                <dd className="mt-0.5 text-[13px] font-bold text-slate-900 truncate">{f.valeur}</dd>
              </div>
            ))}
          </dl>
        </header>
      </div>

      {d.motifEnCours && d.statut !== "EN_CHIFFRAGE" && (
        <div className={`border border-l-4 p-4 text-sm ${d.motifEnCours.decision === "REJET" ? "bg-red-50 border-red-200 border-l-red-600 text-red-900" : "bg-amber-50 border-amber-200 border-l-amber-500 text-amber-900"}`}>
          <p className="font-bold">
            {d.motifEnCours.decision === "REJET" ? "Rejetée" : "Renvoyée pour correction"} par {d.motifEnCours.par ?? "le valideur"} ({LIBELLE_ROLE[d.motifEnCours.role] ?? d.motifEnCours.role}), le {dateFr(d.motifEnCours.date)}
          </p>
          <p className="mt-1 whitespace-pre-line">« {d.motifEnCours.motif} »</p>
        </div>
      )}

      <div className={`grid gap-5 items-start ${aActions ? "lg:grid-cols-[minmax(0,1fr)_23rem]" : ""}`}>
        <div className="flex flex-col gap-5 min-w-0 order-2 lg:order-1">
          <Carte titre="Le besoin" aside={<span className="text-[12px] text-slate-500">{d.rhRequise ? "Validation RH requise" : "Sans validation RH"}</span>} corps="">
            <ul className="divide-y divide-slate-100">
              {d.lignes.map((l) => (
                <li key={l.id} className="px-5 py-4 flex gap-4">
                  <span className="w-11 h-11 shrink-0 flex items-center justify-center bg-orange-50 text-[#C25E00]">
                    <IconeCategorie code={l.categorie.code} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-slate-900">{l.designation}</p>
                    <p className="text-[12px] text-slate-500">{l.categorie.libelle}</p>
                    {l.specifications && <p className="text-[13px] text-slate-600 mt-1.5 whitespace-pre-line">{l.specifications}</p>}
                  </div>
                  <span className="self-start px-2.5 py-1 bg-slate-900 text-white text-[12px] font-black">×{l.quantite}</span>
                </li>
              ))}
            </ul>
            <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/60">
              <p className="text-[11px] text-slate-500">Pourquoi</p>
              <p className="mt-1 text-[14px] text-slate-800 leading-relaxed whitespace-pre-line">{d.justification}</p>
            </div>
          </Carte>

          {(d.chiffrage || d.engagement) && (
            <Carte titre="Prix et budget">
              {d.chiffrage && (
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Montant retenu</p>
                    <p className="text-[28px] leading-none font-black tracking-tight text-slate-900 mt-1">
                      {fcfa(d.chiffrage.montantTtc)} <span className="text-[13px] font-bold text-slate-500">TTC</span>
                    </p>
                  </div>
                  <div className="text-right text-[13px]">
                    <p className="font-bold text-slate-900">{d.chiffrage.fournisseurRetenu}</p>
                    <p className="text-[12px] text-slate-500">
                      Chiffré par {d.chiffrage.acheteurNom ?? "le service Achats"}, le {dateFr(d.chiffrage.createdAt)}
                    </p>
                  </div>
                </div>
              )}
              {(d.chiffrage?.alternativeProposee || d.chiffrage?.commentaire) && (
                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 text-[13px] text-slate-700">
                  {d.chiffrage?.alternativeProposee && <p className="font-bold text-slate-900">Le service Achats propose un article différent.</p>}
                  {d.chiffrage?.commentaire && <p className="whitespace-pre-line">{d.chiffrage.commentaire}</p>}
                </div>
              )}
              {d.engagement && (
                <div className="mt-4 pt-4 border-t border-slate-100 flex items-start gap-3 text-[13px]">
                  <span className="mt-0.5 w-5 h-5 shrink-0 flex items-center justify-center bg-emerald-600 text-white" aria-hidden>
                    <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3.5"><path d="M5 12l5 5L20 7" /></svg>
                  </span>
                  <p className="text-slate-700">
                    <strong className="text-slate-900">Budget engagé : {fcfa(d.engagement.montant)}</strong> sur {d.engagement.ligne.code}, {d.engagement.ligne.libelle} ({d.engagement.ligne.exercice}).
                    <span className="block text-[12px] text-slate-500">
                      Par {d.engagement.financeNom ?? "la Finance"}, le {dateFr(d.engagement.createdAt)}
                    </span>
                  </p>
                </div>
              )}
              {d.chiffragesPrecedents.length > 0 && (
                <details className="mt-4 text-[13px] group">
                  <summary className="cursor-pointer font-bold text-slate-600 hover:text-slate-900">Prix proposés avant ({d.chiffragesPrecedents.length})</summary>
                  <ul className="mt-2 divide-y divide-slate-100 border border-slate-200">
                    {d.chiffragesPrecedents.map((c) => (
                      <li key={c.id} className="px-3 py-2 flex flex-wrap justify-between gap-2 text-slate-600">
                        <span>
                          <span className="line-through text-slate-400">{fcfa(c.montantTtc)}</span> chez {c.fournisseurRetenu}
                        </span>
                        <span className="text-[12px]">
                          {c.acheteurNom ?? "—"}, {dateFr(c.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Carte>
          )}

          {(d.bonCommande || d.receptions.length > 0 || d.remise) && (
            <Carte titre="Commande et livraison" corps="">
              <ul className="divide-y divide-slate-100 text-[13px]">
                {d.bonCommande && (
                  <li className="px-5 py-3.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <span className="font-bold text-slate-900">Bon de commande</span> <span className="font-mono text-slate-600">{d.bonCommande.numero}</span>
                      <span className="block text-[12px] text-slate-500">
                        {d.bonCommande.fournisseur}, émis par {d.bonCommande.emisParNom ?? "—"} le {dateFr(d.bonCommande.createdAt)}
                      </span>
                    </span>
                    <span className="font-black text-slate-900">{fcfa(d.bonCommande.montant)}</span>
                  </li>
                )}
                {d.receptions.map((r) => (
                  <li key={r.id} className="px-5 py-3.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <span className="font-bold text-slate-900">Livraison du {dateFr(r.dateReception)}</span>
                      <span className="block text-[12px] text-slate-500">
                        Réceptionnée par {r.receptionneParNom ?? "—"}
                        {r.commentaire ? `. ${r.commentaire}` : ""}
                      </span>
                    </span>
                    <span className={`self-start px-2 py-0.5 border text-[11px] font-semibold ${r.conformite === "CONFORME" ? "bg-emerald-50 text-emerald-800 border-emerald-300" : "bg-red-50 text-red-700 border-red-300"}`}>
                      {CONFORMITE[r.conformite]}
                    </span>
                  </li>
                ))}
                {d.remise && (
                  <li className="px-5 py-3.5">
                    <span className="font-bold text-slate-900">Remis à {d.remise.beneficiaireNom ?? "—"}</span>
                    <span className="block text-[12px] text-slate-500">
                      Le {dateFr(d.remise.dateRemise)}, par {d.remise.remisParNom ?? "—"}
                    </span>
                  </li>
                )}
              </ul>
            </Carte>
          )}

          {d.pieces.length > 0 && (
            <Carte titre="Documents" corps="">
              <ul className="divide-y divide-slate-100">
                {d.pieces.map((p) => (
                  <li key={p.id}>
                    <a href={achatsApi.urlFichier(p.id)} target="_blank" rel="noopener noreferrer" className="group px-5 py-3 flex items-center gap-3 hover:bg-orange-50/40">
                      <span className="w-9 h-9 shrink-0 flex items-center justify-center border border-slate-200 text-[10px] font-black text-slate-500 group-hover:border-[#F0822A] group-hover:text-[#C25E00]">
                        {(p.nomFichier.split(".").pop() ?? "").toUpperCase().slice(0, 4)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold text-slate-900 truncate group-hover:text-[#C25E00]">{p.nomFichier}</span>
                        <span className="block text-[11px] text-slate-500">
                          {TYPE_PIECE[p.type] ?? p.type} · {Math.max(1, Math.round(p.tailleOctets / 1024))} Ko · {p.deposeParNom ?? "—"}, {dateFr(p.createdAt)}
                        </span>
                      </span>
                      <span className="text-[12px] font-bold text-[#C25E00] opacity-0 group-hover:opacity-100 transition-opacity">Ouvrir</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Carte>
          )}

          {d.historique.length > 0 && (
            <Carte titre="Historique">
              <ol className="relative flex flex-col gap-4 text-[13px] before:absolute before:left-[3px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {[...d.historique].reverse().map((h, i) => (
                  <li key={h.id} className="relative flex gap-4">
                    <span className={`mt-1.5 w-[7px] h-[7px] shrink-0 relative z-10 ${i === 0 ? "bg-[#F0822A]" : h.decision === "REJET" ? "bg-red-500" : h.decision === "RETOUR" ? "bg-amber-500" : "bg-slate-400"}`} aria-hidden />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{LIBELLE_ACTION[h.action] ?? h.action}</p>
                      <p className="text-[12px] text-slate-500">
                        {h.acteurNom ?? "—"}, {dateFr(h.date, true)}
                      </p>
                      {h.motif && <p className="mt-1 pl-3 border-l-2 border-slate-200 text-slate-600 italic whitespace-pre-line">{h.motif}</p>}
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
