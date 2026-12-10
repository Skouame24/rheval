// ============================================================
// app/achats/page.tsx — accueil de l'application Demandes d'achat
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import { Carte, Chargement, TitrePage } from "@/features/caisse/components/Elements";
import { IconeAFaire, IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "@/features/achats/AchatsContext";
import { CarteDemande } from "@/features/achats/components/Elements";
import { LIBELLE_ROLE, STATUTS_CLOS } from "@/features/achats/libelles";
import { useDemandes } from "@/features/achats/useDemandes";

/** Ce que fait chaque rôle, dans les mots de la note technique */
const MISSION_ROLE: Record<string, string> = {
  ACHATS: "Vous chiffrez les besoins validés, émettez les bons de commande, réceptionnez et remettez le matériel.",
  FINANCE: "Vous validez le budget sur le montant réel et engagez la dépense sur une ligne budgétaire.",
  RH: "Vous vérifiez que le besoin est conforme au poste et aux dotations prévues.",
  DG: "Vous validez les demandes qui dépassent le seuil fixé par la direction, s'il y en a un.",
  ADMIN_ACHATS: "Vous paramétrez les catégories, le circuit, les délais et les rôles.",
  AUDITEUR: "Vous consultez le journal d'audit et les exports, en lecture seule.",
};

export default function AccueilAchats() {
  const { profil, chargement } = useAchats();
  const mes = useDemandes("mes", !!profil);
  const aTraiter = useDemandes("a-traiter", !!profil);

  if (chargement || !profil) return <Chargement nombre={2} />;
  const enCours = mes.demandes?.filter((d) => !STATUTS_CLOS.includes(d.statut)) ?? null;
  const nbATraiter = aTraiter.demandes?.length ?? 0;

  const etapes = [
    { qui: "Vous", quoi: "Vous décrivez le besoin : article, quantité, justification. Sans prix." },
    {
      qui: profil.superieur ? `${profil.superieur.nom ?? "Votre responsable"} (N+1)` : "Votre N+1",
      quoi: "Confirme que le besoin est réel.",
    },
    { qui: "Ressources humaines", quoi: "Vérifient que le besoin correspond au poste." },
    { qui: "Service Achats", quoi: "Consulte les fournisseurs et saisit le prix réel avec le devis." },
    { qui: "Finance", quoi: "Valide le budget sur ce prix et engage la dépense." },
    { qui: "Service Achats", quoi: "Commande, réceptionne et vous remet le matériel." },
  ];

  return (
    <div className="flex flex-col gap-5">
      <TitrePage
        titre={`Bonjour ${profil.nom?.split(" ")[0] ?? ""}`.trim()}
        sousTitre="Exprimez un besoin en matériel (ordinateur, écran, téléphone, mobilier…) et suivez-le jusqu'à sa remise."
        action={
          <Link href="/achats/nouvelle" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#F0822A] hover:bg-[#D96F1D] text-white">
            + Exprimer un besoin
          </Link>
        }
      />

      {nbATraiter > 0 && (
        <Link href="/achats/a-traiter" className="flex items-center gap-4 bg-white border-2 border-[#F0822A] p-4 hover:bg-orange-50">
          <span className="w-11 h-11 shrink-0 flex items-center justify-center bg-[#F0822A] text-white">
            <IconeAFaire />
          </span>
          <span className="flex-1">
            <span className="block font-black text-slate-900">
              {nbATraiter} demande{nbATraiter > 1 ? "s attendent" : " attend"} votre action
            </span>
            <span className="text-sm text-slate-600">Les plus urgentes en premier.</span>
          </span>
          <span className="text-sm font-bold text-[#C25E00]">Traiter</span>
        </Link>
      )}

      {enCours === null ? (
        <Chargement nombre={1} />
      ) : enCours.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-black text-slate-900">Mes demandes en cours</h2>
            <Link href="/achats/demandes" className="text-xs font-bold text-[#C25E00] hover:underline">
              Toutes mes demandes
            </Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {enCours.slice(0, 4).map((d) => (
              <CarteDemande key={d.id} d={d} moi={profil.id} />
            ))}
          </div>
        </section>
      ) : null}

      {!profil.superieur && (
        <div className="bg-amber-50 border border-amber-200 p-4 flex gap-3 text-sm text-amber-900">
          <IconeAttention className="shrink-0 text-amber-600" />
          <p>
            Aucun responsable (N+1) n&apos;est renseigné pour vous dans l&apos;annuaire. Une demande doit d&apos;abord être validée par
            votre N+1 : prévenez les ressources humaines pour qu&apos;elles complètent l&apos;annuaire.
          </p>
        </div>
      )}

      <Carte titre="Le parcours de vos demandes">
        <ol className="flex flex-col gap-3">
          {etapes.map((e, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="w-6 h-6 shrink-0 flex items-center justify-center text-[11px] font-black bg-orange-50 text-[#C25E00] border border-orange-200">
                {i + 1}
              </span>
              <span>
                <span className="font-bold text-slate-900">{e.qui}</span>
                <span className="text-slate-600"> — {e.quoi}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-slate-500 mt-4">
          À chaque étape, la demande peut vous être renvoyée pour correction, avec un motif. Vous recevez une notification à chaque changement.
        </p>
      </Carte>

      {profil.roles.length > 0 && (
        <Carte titre="Vos responsabilités">
          <ul className="flex flex-col gap-2 text-sm">
            {profil.roles.map((r) => (
              <li key={r}>
                <span className="font-bold text-slate-900">{LIBELLE_ROLE[r] ?? r}</span>
                <span className="text-slate-600"> — {MISSION_ROLE[r]}</span>
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </div>
  );
}
