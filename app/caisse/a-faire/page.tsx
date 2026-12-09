"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { caisseApi, type DemandeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, CarteDossier, Chargement, TitrePage } from "@/features/caisse/components/Elements";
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
      <Link href={`/caisse/demandes/${d.id}`} className="text-xs font-bold text-slate-500 hover:text-slate-800 ml-auto">Voir les justificatifs →</Link>
    </div>
  );
}

export default function AFaireCaisse() {
  const { profil } = useCaisse();
  const [liste, setListe] = useState<DemandeCaisse[] | null>(null);

  const charger = useCallback(() => {
    caisseApi.lister("a-traiter").then(setListe).catch((e) => toast.depuisErreur(e, "La liste n’a pas pu être chargée."));
  }, []);
  useEffect(() => { charger(); }, [charger]);

  return (
    <div>
      <TitrePage titre="À faire" sousTitre="Les dossiers qui attendent votre action. Un bouton par dossier : il dit quoi faire." />
      {!liste ? <Chargement /> : liste.length === 0 ? (
        <p className="text-sm text-slate-500 bg-white border border-slate-200 p-5">Rien ne vous attend. Vous serez prévenu dès qu’un dossier arrive.</p>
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
                      pied={
                        g.cle === "decider" ? (
                          <DecisionRapide d={d} apres={charger} />
                        ) : (
                          <Link href={`/caisse/demandes/${d.id}`} className="inline-block px-4 py-2 text-sm font-bold bg-[#F0822A] text-white hover:bg-[#d96f1c]">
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
