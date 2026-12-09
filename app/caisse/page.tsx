"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { useCaisse } from "@/features/caisse/CaisseContext";
import { CarteDossier, Chargement } from "@/features/caisse/components/Elements";
import { IconeArchive, IconeBillets, IconeFacture, IconeFleche, IconeRemboursement, IconeRetrait, IconeValidation } from "@/features/caisse/components/Icones";
import { fcfa } from "@/features/caisse/utils";

const CHOIX = [
  {
    type: "DEPENSE",
    titre: "Faire payer une facture",
    sous: "Dépense de caisse",
    texte: "Vous avez une facture ou un reçu : la caisse le règle.",
    exemples: ["Achat de fournitures", "Réparation, petit matériel", "Frais réglés à un prestataire"],
    bouton: "Faire payer une facture",
    icone: <IconeFacture taille={26} />,
  },
  {
    type: "AVANCE",
    titre: "Demander une avance",
    sous: "Avance de caisse",
    texte: "Vous avez besoin d'argent avant d'engager une dépense.",
    exemples: ["Déplacement, mission", "Achat à faire sur place", "Frais urgents"],
    bouton: "Demander une avance",
    icone: <IconeBillets taille={26} />,
  },
  {
    type: "REMBOURSEMENT",
    titre: "Me faire rembourser",
    sous: "Remboursement de frais",
    texte: "Vous avez payé vous-même une dépense pour le travail : la caisse vous rembourse.",
    exemples: ["Taxi, carburant, péage", "Repas ou achat professionnel", "Frais avancés en mission"],
    bouton: "Me faire rembourser",
    icone: <IconeRemboursement taille={26} />,
  },
] as const;

const ETAPES = [
  { icone: <IconeFacture />, titre: "Vous demandez", texte: "Montant, motif et, pour une dépense ou un remboursement, la facture ou le reçu." },
  { icone: <IconeValidation />, titre: "Ils valident", texte: "Votre responsable, la Trésorerie, la DFC puis la Direction." },
  { icone: <IconeRetrait />, titre: "Vous retirez l'argent", texte: "À la caisse, contre signature du bon." },
  { icone: <IconeArchive />, titre: "C'est archivé", texte: "Bon scanné, écriture comptable : dossier clos." },
];

function Chiffre({ libelle, valeur, accent = false, lien }: { libelle: string; valeur: React.ReactNode; accent?: boolean; lien?: string }) {
  const contenu = (
    <div className={`p-4 border h-full ${accent ? "bg-[#F0822A] border-[#F0822A] text-white" : "bg-white/90 border-white/60 text-slate-900"}`}>
      <p className={`text-[10px] font-black uppercase tracking-wider ${accent ? "text-white/90" : "text-slate-500"}`}>{libelle}</p>
      <p className="text-2xl font-black mt-1 leading-none">{valeur}</p>
    </div>
  );
  return lien ? <Link href={lien} className="block hover:opacity-90">{contenu}</Link> : contenu;
}

export default function AccueilCaisse() {
  const { profil, aTraiter, traiteDesDossiers } = useCaisse();
  const [mes, setMes] = useState<DemandeCaisse[] | null>(null);

  useEffect(() => {
    caisseApi.lister("mes").then(setMes).catch((e) => toast.depuisErreur(e, "Vos demandes n’ont pas pu être chargées."));
  }, []);

  const enCours = (mes ?? []).filter((d) => !["COMPTABILISEE", "ANNULEE"].includes(d.statut));
  const aCorriger = enCours.filter((d) => d.statut === "RETOURNEE" || d.statut === "BROUILLON").length;
  const aRetirer = enCours.filter((d) => d.statut === "PIECE_EDITEE").length;
  const prenom = profil?.nom?.split(" ")[0] ?? "";

  return (
    <div className="flex flex-col gap-8">
      {/* Bandeau d'accueil */}
      <section className="bg-gradient-to-r from-[#F0822A] to-[#D96F1D] text-white p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">Pièces de caisse</p>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight mt-1">Bonjour{prenom ? ` ${prenom}` : ""}</h1>
            <p className="text-sm text-white/90 mt-2">
              Ici, vous demandez de l’argent à la caisse de l’entreprise et vous suivez votre demande jusqu’au retrait. Plus de papier à faire
              circuler : chacun valide en ligne et vous êtes prévenu à chaque étape.
            </p>
          </div>
          <div className={`grid grid-cols-2 ${traiteDesDossiers ? "lg:grid-cols-4 lg:min-w-[560px]" : "lg:grid-cols-3 lg:min-w-[420px]"} gap-2 w-full lg:w-auto`}>
            <Chiffre libelle="En cours" valeur={mes ? enCours.length : "…"} lien="/caisse/demandes" />
            <Chiffre libelle="À compléter" valeur={mes ? aCorriger : "…"} lien="/caisse/demandes" />
            <Chiffre libelle="Prêt à retirer" valeur={mes ? aRetirer : "…"} lien="/caisse/demandes" />
            {traiteDesDossiers && <Chiffre libelle="À faire par moi" valeur={aTraiter} accent={aTraiter > 0} lien="/caisse/a-faire" />}
          </div>
        </div>
      </section>

      {aTraiter > 0 && (
        <Link href="/caisse/a-faire" className="flex items-center justify-between bg-white border-2 border-[#F0822A] px-5 py-4 hover:bg-orange-50">
          <span className="font-bold text-slate-900">
            {aTraiter} dossier{aTraiter > 1 ? "s attendent" : " attend"} votre action (validation, remise d’argent ou comptabilité)
          </span>
          <span className="flex items-center gap-1 text-sm font-bold text-[#C25E00]">Traiter <IconeFleche /></span>
        </Link>
      )}

      {/* Les deux demandes possibles */}
      <section>
        <h2 className="text-sm font-black text-slate-900 mb-3">Que voulez-vous faire ?</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {CHOIX.map((c) => (
            <Link key={c.type} href={`/caisse/nouvelle?type=${c.type}`} className="group bg-white border border-slate-200 hover:border-[#F0822A] hover:shadow-md transition-all flex flex-col">
              <div className="p-6 flex gap-4 flex-1">
                <div className="w-14 h-14 shrink-0 flex items-center justify-center bg-orange-50 text-[#F0822A] border border-orange-100 group-hover:bg-[#F0822A] group-hover:text-white transition-colors">
                  {c.icone}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C25E00]">{c.sous}</p>
                  <p className="text-lg font-black text-slate-900 leading-tight mt-0.5">{c.titre}</p>
                  <p className="text-sm text-slate-600 mt-1">{c.texte}</p>
                  <ul className="mt-3 flex flex-col gap-1">
                    {c.exemples.map((e) => (
                      <li key={e} className="text-xs text-slate-500 flex items-center gap-2"><span className="w-1 h-1 bg-[#F0822A]" />{e}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 group-hover:bg-[#F0822A] group-hover:text-white text-sm font-bold text-[#C25E00] flex items-center justify-between transition-colors">
                {c.bouton}
                <IconeFleche />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Comment ça marche */}
      <section>
        <h2 className="text-sm font-black text-slate-900 mb-3">Comment ça marche ?</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200">
          {ETAPES.map((e, i) => (
            <li key={e.titre} className="bg-white p-5">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 flex items-center justify-center bg-slate-900 text-white text-xs font-black">{i + 1}</span>
                <span className="text-[#F0822A]">{e.icone}</span>
              </div>
              <p className="font-bold text-sm mt-3">{e.titre}</p>
              <p className="text-xs text-slate-500 mt-1">{e.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Mes demandes en cours */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-black text-slate-900">Mes demandes en cours</h2>
          {enCours.length > 0 && <Link href="/caisse/demandes" className="text-xs font-bold text-[#C25E00] hover:underline">Tout voir</Link>}
        </div>
        {!mes ? (
          <Chargement nombre={2} />
        ) : enCours.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 p-8 text-center">
            <div className="w-12 h-12 mx-auto flex items-center justify-center bg-slate-50 text-slate-400"><IconeFacture taille={24} /></div>
            <p className="font-bold text-slate-700 mt-3">Aucune demande en cours</p>
            <p className="text-sm text-slate-500 mt-1">Choisissez ci-dessus ce que vous voulez faire : votre demande apparaîtra ici, avec son avancement.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {enCours.map((d) => <CarteDossier key={d.id} d={d} moi={profil?.id} />)}
            <p className="text-xs text-slate-500">Montant total en cours : <span className="font-bold text-slate-700">{fcfa(enCours.reduce((s, d) => s + d.montant, 0))}</span></p>
          </div>
        )}
      </section>
    </div>
  );
}
