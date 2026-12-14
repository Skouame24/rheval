"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, CarteDossier, Chargement, EtatVide, TitrePage } from "@/features/caisse/components/Elements";
import { IconeAFaire } from "@/features/caisse/components/Icones";
import { actionAttendue } from "@/features/caisse/utils";

const GROUPES = [
  { cle: "decider", titre: "À valider" },
  { cle: "editerPiece", titre: "Pièces de caisse à éditer" },
  { cle: "decaisser", titre: "Argent à remettre" },
  { cle: "archiverBon", titre: "Bons signés à joindre" },
  { cle: "comptabiliser", titre: "À comptabiliser" },
];

/** Valider / refuser directement depuis la liste */
function DecisionRapide({ d, apres }: { d: DemandeCaisse; apres: () => void }) {
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState("");
  const [occupe, setOccupe] = useState(false);
  const decider = async (decision: "OK" | "NON") => {
    setOccupe(true);
    try {
      await caisseApi.decider(d.id, decision, decision === "NON" ? motif.trim() : undefined);
      toast.succes(decision === "OK" ? `${d.reference} validée.` : `${d.reference} refusée.`);
      signalerMajCaisse();
      apres();
    } catch (e) {
      toast.depuisErreur(e, "La décision n’a pas pu être enregistrée.");
    } finally {
      setOccupe(false);
    }
  };
  const retour = d.circuit?.regleRefus === "RETOUR_DEMANDEUR" ? "au demandeur" : "à l’étape précédente";
  if (refus) {
    return (
      <div className="flex flex-col gap-2">
        <textarea autoFocus className="w-full border border-slate-300 px-3 py-2 text-sm min-h-16 focus:outline-none focus:border-[#F0822A]" placeholder="Pourquoi refusez-vous ? (obligatoire)" value={motif} onChange={(e) => setMotif(e.target.value)} />
        <p className="text-xs text-slate-500">La demande sera renvoyée {retour}.</p>
        <div className="flex gap-2">
          <Bouton variante="danger" disabled={occupe || motif.trim().length < 5} onClick={() => decider("NON")}>Confirmer le refus</Bouton>
          <Bouton variante="secondaire" onClick={() => setRefus(false)}>Retour</Bouton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Bouton disabled={occupe} onClick={() => decider("OK")}>✓ Valider</Bouton>
      <Bouton variante="danger" disabled={occupe} onClick={() => setRefus(true)}>✕ Refuser</Bouton>
      <Link href={`/caisse/a-faire/${d.id}`} className="text-xs font-bold text-slate-500 hover:text-slate-800 ml-auto">Voir les justificatifs →</Link>
    </div>
  );
}

export default function AFaireCaisse() {
  const { profil, aRole, traiteDesDossiers } = useCaisse();
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);

  // Ce qui arrivera ici, selon les rôles de la personne
  const points = [
    ...(profil?.estResponsable ? ["Votre équipe : les demandes de vos collaborateurs, à valider ou refuser."] : []),
    ...(aRole("TRESORIER") ? ["Trésorerie : les demandes validées par les responsables, à contrôler."] : []),
    ...(aRole("DFC") ? ["DFC : les demandes validées par la Trésorerie."] : []),
    ...(aRole("DG") ? ["Direction Générale : les demandes validées par la DFC, pour accord final."] : []),
    ...(aRole("CAISSIER") ? ["Caisse : les avances accordées, pièce à éditer, argent à remettre, bon signé à joindre."] : []),
    ...(aRole("COMPTABLE") ? ["Comptabilité : les dépenses accordées à payer, puis tous les dossiers à comptabiliser."] : []),
  ];

  const charger = useCallback(() => {
    caisseApi.lister("a-traiter").then(setListe).catch((e) => toast.depuisErreur(e, "La liste n’a pas pu être chargée."));
  }, []);
  useEffect(() => { charger(); }, [charger]);

  return (
    <div>
      <TitrePage titre="À faire" sousTitre="Les dossiers qui attendent une action de votre part. Chaque carte dit quoi faire, avec un seul bouton." />
      {!liste ? <Chargement /> : liste.length === 0 && !traiteDesDossiers ? (
        <EtatVide
          icone={<IconeAFaire taille={26} />}
          titre="Vous n’avez rien à traiter ici"
          texte="Cette page sert aux personnes qui valident ou paient les demandes : responsables d’équipe, Trésorerie, DFC, Direction, caisse et comptabilité. Pour suivre vos propres demandes, ouvrez « Mes demandes »."
          action={<Link href="/caisse/demandes" className="text-sm font-bold text-[#C25E00] hover:underline">Voir mes demandes</Link>}
        />
      ) : liste.length === 0 ? (
        <EtatVide
          icone={<IconeAFaire taille={26} />}
          titre="Rien à traiter pour le moment"
          texte="Vous êtes à jour. Dès qu’un dossier a besoin de vous, il apparaît ici et vous recevez une notification (cloche en haut à droite et e-mail)."
          points={points}
          action={<Link href="/caisse" className="text-sm font-bold text-[#C25E00] hover:underline">Retour à l’accueil</Link>}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {GROUPES.map((g) => {
            const dossiers = liste.filter((d) => actionAttendue(d.statut).cle === g.cle);
            if (dossiers.length === 0) return null;
            return (
              <section key={g.cle}>
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 mb-3">{g.titre} ({dossiers.length})</h2>
                <div className="flex flex-col gap-3">
                  {dossiers.map((d) => (
                    <CarteDossier
                      key={d.id}
                      d={d}
                      moi={profil?.id}
                      montrerDemandeur
                      rubrique="/caisse/a-faire"
                      pied={
                        g.cle === "decider" ? (
                          <DecisionRapide d={d} apres={charger} />
                        ) : (
                          <Link href={`/caisse/a-faire/${d.id}`} className="inline-block px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#d96f1c]">
                            {actionAttendue(d.statut).libelle} →
                          </Link>
                        )
                      }
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
