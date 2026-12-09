"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { caisseApi, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Carte, TitrePage } from "@/features/caisse/components/Elements";
import { EXPLICATION_TYPE, LIBELLE_TYPE, fcfa } from "@/features/caisse/utils";

const FORMATS = ["application/pdf", "image/jpeg", "image/png"];

export default function NouvelleDemandeCaissePage() {
  return (
    <React.Suspense fallback={null}>
      <NouvelleDemandeCaisse />
    </React.Suspense>
  );
}

function NouvelleDemandeCaisse() {
  const router = useRouter();
  const { profil } = useCaisse();
  const type: TypeCaisse = useSearchParams().get("type") === "AVANCE" ? "AVANCE" : "DEPENSE";
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [beneficiaire, setBeneficiaire] = useState("");
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);

  const montantNombre = Number(montant.replace(/\s/g, ""));
  const montantOk = /^\d+$/.test(montant.replace(/\s/g, "")) && montantNombre > 0;

  const ajouterFichiers = (liste: FileList | null) => {
    if (!liste) return;
    const ok: File[] = [];
    for (const f of Array.from(liste)) {
      if (!FORMATS.includes(f.type)) toast.attention(`« ${f.name} » : format accepté PDF, JPG ou PNG.`);
      else if (f.size > 5 * 1024 * 1024) toast.attention(`« ${f.name} » dépasse 5 Mo.`);
      else ok.push(f);
    }
    setFichiers((a) => [...a, ...ok].slice(0, 10));
  };

  const valider = (soumettre: boolean) => {
    if (!montantOk) return "Saisissez un montant entier en FCFA.";
    if (motif.trim().length < 5) return "Précisez le motif (5 caractères au moins).";
    if (soumettre && type === "DEPENSE" && fichiers.length === 0) return "Une dépense de caisse doit être accompagnée de ses justificatifs (facture, reçu).";
    return null;
  };

  const enregistrer = async (soumettre: boolean) => {
    const erreur = valider(soumettre);
    if (erreur) return toast.attention(erreur);
    setEnvoi(true);
    let id: string | null = null;
    try {
      const d = await caisseApi.creer({ type, montant: montant.replace(/\s/g, ""), motif: motif.trim(), beneficiaire: beneficiaire.trim() || undefined });
      id = d.id;
      for (const f of fichiers) await caisseApi.joindre(d.id, f);
      if (soumettre) {
        await caisseApi.soumettre(d.id);
        toast.succes(`Demande ${d.reference} transmise pour validation.`);
      } else {
        toast.succes(`Brouillon ${d.reference} enregistré.`);
      }
      signalerMajCaisse();
      router.push(`/caisse/demandes/${d.id}`);
    } catch (e) {
      toast.depuisErreur(e, "La demande n'a pas pu être enregistrée.");
      // La demande existe déjà : on l'ouvre pour corriger (justificatif refusé, etc.)
      if (id) router.push(`/caisse/demandes/${id}`);
    } finally {
      setEnvoi(false);
    }
  };

  const champ = "w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#F0822A]";

  return (
    <div className="max-w-3xl">
      <TitrePage
        titre={type === "DEPENSE" ? "Faire payer une facture par la caisse" : "Demander une avance de caisse"}
        sousTitre={EXPLICATION_TYPE[type]}
        action={<Link href={`/caisse/nouvelle?type=${type === "DEPENSE" ? "AVANCE" : "DEPENSE"}`} className="text-xs font-bold text-[#C25E00] hover:underline">Je voulais plutôt : {LIBELLE_TYPE[type === "DEPENSE" ? "AVANCE" : "DEPENSE"]}</Link>}
      />
      <Carte>
        <div className="flex flex-col gap-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-700">Montant (FCFA)</span>
              <input className={champ} inputMode="numeric" placeholder="Ex. 150000" value={montant} onChange={(e) => setMontant(e.target.value.replace(/[^\d\s]/g, ""))} />
              {montantOk && <span className="text-xs text-slate-500">{fcfa(montantNombre)}</span>}
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-700">Qui reçoit l’argent ? <span className="font-normal text-slate-400">(laissez vide si c’est vous)</span></span>
              <input className={champ} placeholder="Nom du bénéficiaire" value={beneficiaire} onChange={(e) => setBeneficiaire(e.target.value)} maxLength={200} />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-700">Pour quoi faire ?</span>
            <textarea className={`${champ} min-h-24`} placeholder={type === "DEPENSE" ? "Ex. Achat de fournitures de bureau chez…" : "Ex. Frais de déplacement pour la mission à…"} value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={1000} />
          </label>

          <div>
            <p className="text-xs font-bold text-slate-700 mb-1">
              {type === "DEPENSE" ? <>La facture ou le reçu <span className="text-red-600">(obligatoire)</span></> : <>Documents utiles <span className="text-slate-400 font-normal">(facultatif)</span></>}
            </p>
            <label className="block border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 cursor-pointer hover:border-[#F0822A] bg-slate-50">
              Cliquez pour ajouter un fichier ou une photo (PDF, JPG, PNG · 5 Mo max)
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { ajouterFichiers(e.target.files); e.target.value = ""; }} />
            </label>
            {fichiers.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1">
                {fichiers.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center justify-between text-sm border border-slate-200 px-3 py-1.5">
                    <span className="truncate">{f.name}</span>
                    <button type="button" className="text-xs text-red-600 font-bold" onClick={() => setFichiers((a) => a.filter((_, j) => j !== i))}>Retirer</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 p-3">
            Votre demande sera validée par{" "}
            <span className="font-bold text-slate-700">{profil?.superieur?.nom ? `${profil.superieur.nom} (votre responsable)` : "la Trésorerie (aucun responsable connu)"}</span>
            , puis la Trésorerie, la DFC et la Direction Générale. Vous serez prévenu à chaque étape.
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            <Bouton variante="secondaire" disabled={envoi} onClick={() => enregistrer(false)}>Garder en brouillon</Bouton>
            <Bouton disabled={envoi} onClick={() => enregistrer(true)}>{envoi ? "Envoi…" : "Envoyer ma demande"}</Bouton>
          </div>
        </div>
      </Carte>
    </div>
  );
}
