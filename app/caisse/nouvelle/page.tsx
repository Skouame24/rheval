"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { caisseApi, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { Bouton, Carte, TitrePage } from "@/features/caisse/components/Elements";
import { LIBELLE_TYPE, fcfa } from "@/features/caisse/utils";

const FORMATS = ["application/pdf", "image/jpeg", "image/png"];

export default function NouvelleDemandeCaisse() {
  const router = useRouter();
  const { profil } = useCaisse();
  const [type, setType] = useState<TypeCaisse>("DEPENSE");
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
      <TitrePage titre="Nouvelle demande de caisse" sousTitre="Le circuit de validation est appliqué automatiquement : Supérieur, Trésorerie, DFC, Direction Générale." />
      <Carte>
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Type de demande</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {(["DEPENSE", "AVANCE"] as TypeCaisse[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`text-left p-3 border ${type === t ? "border-[#F0822A] bg-orange-50" : "border-slate-200 bg-white hover:border-slate-300"}`}
                >
                  <p className="font-bold text-sm">{LIBELLE_TYPE[t]}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {t === "DEPENSE"
                      ? "Paiement d'une dépense déjà justifiée (facture, reçu). Justificatifs obligatoires."
                      : "Fonds remis avant la dépense, sans justificatif au départ."}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-700">Montant (FCFA)</span>
              <input className={champ} inputMode="numeric" placeholder="Ex. 150000" value={montant} onChange={(e) => setMontant(e.target.value.replace(/[^\d\s]/g, ""))} />
              {montantOk && <span className="text-xs text-slate-500">{fcfa(montantNombre)}</span>}
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-700">Bénéficiaire (si différent de vous)</span>
              <input className={champ} placeholder="Nom du bénéficiaire" value={beneficiaire} onChange={(e) => setBeneficiaire(e.target.value)} maxLength={200} />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-700">Motif</span>
            <textarea className={`${champ} min-h-24`} placeholder="Objet de la dépense ou de l'avance" value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={1000} />
          </label>

          <div>
            <p className="text-xs font-bold text-slate-700 mb-1">
              Justificatifs {type === "DEPENSE" ? <span className="text-red-600">(obligatoires)</span> : <span className="text-slate-400 font-normal">(facultatifs)</span>}
            </p>
            <label className="block border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 cursor-pointer hover:border-[#F0822A] bg-slate-50">
              Ajouter des fichiers (PDF, JPG, PNG · 5 Mo max)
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
            Supérieur hiérarchique : <span className="font-bold text-slate-700">{profil?.superieur?.nom ?? "non renseigné (la demande ira directement à la Trésorerie)"}</span>
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            <Bouton variante="secondaire" disabled={envoi} onClick={() => enregistrer(false)}>Enregistrer en brouillon</Bouton>
            <Bouton disabled={envoi} onClick={() => enregistrer(true)}>{envoi ? "Envoi…" : "Soumettre pour validation"}</Bouton>
          </div>
        </div>
      </Carte>
    </div>
  );
}
