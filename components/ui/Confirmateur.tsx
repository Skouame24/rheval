// ============================================================
// components/ui/Confirmateur.tsx — fenêtre de confirmation commune
// Monté une fois dans le layout racine (comme <Toaster />). Affiche les
// demandes émises par confirmer() / demanderMotif() de lib/ui/confirmer.ts :
// récapitulatif, case « J'ai compris », motif obligatoire, chargement et
// erreur du serveur affichés dans la fenêtre.
// ============================================================

"use client";

import { useEffect, useRef, useState } from "react";
import { EVENEMENT_CONFIRMATION, type DemandeConfirmation } from "@/lib/ui/confirmer";
import { messageErreur } from "@/lib/ui/toast";

export function Confirmateur() {
  const [file, setFile] = useState<DemandeConfirmation[]>([]);

  useEffect(() => {
    const recevoir = (e: Event) => {
      const d = (e as CustomEvent<DemandeConfirmation>).detail;
      setFile((f) => [...f, d]);
    };
    window.addEventListener(EVENEMENT_CONFIRMATION, recevoir);
    return () => window.removeEventListener(EVENEMENT_CONFIRMATION, recevoir);
  }, []);

  const courante = file[0];
  if (!courante) return null;
  return (
    <Fenetre
      key={courante.id}
      demande={courante}
      fermer={(r) => {
        courante.repondre(r);
        setFile((f) => f.slice(1));
      }}
    />
  );
}

function Fenetre({
  demande,
  fermer,
}: {
  demande: DemandeConfirmation;
  fermer: (r: { ok: boolean; motif?: string }) => void;
}) {
  const o = demande.options;
  const danger = o.ton === "danger";
  const min = demande.avecMotif && !o.facultatif ? (o.min ?? 10) : 0;
  const [motif, setMotif] = useState(o.valeur ?? "");
  const [atteste, setAtteste] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLTextAreaElement>(null);
  const annuler = useRef<HTMLButtonElement>(null);

  const longueur = motif.trim().length;
  const motifOk = !demande.avecMotif || longueur >= min;
  const pret = motifOk && (!o.attestation || atteste) && !occupe;

  useEffect(() => {
    (demande.avecMotif ? champ.current : annuler.current)?.focus();
  }, [demande.avecMotif]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !occupe) fermer({ ok: false });
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [occupe, fermer]);

  const valider = async () => {
    if (!pret) return;
    const texte = motif.trim();
    if (!o.action) return fermer({ ok: true, motif: texte });
    setOccupe(true);
    setErreur(null);
    try {
      await o.action(texte);
      fermer({ ok: true, motif: texte });
    } catch (err) {
      setErreur(messageErreur(err, "L'action n'a pas pu être enregistrée."));
      setOccupe(false);
    }
  };

  const couleur = danger ? "bg-red-600 hover:bg-red-700" : "bg-[#F0822A] hover:bg-[#D96F1D]";

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50"
        onClick={() => !occupe && fermer({ ok: false })}
        aria-hidden="true"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`confirmation-titre-${demande.id}`}
        className="relative w-full max-w-md bg-white border border-slate-200 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
        style={{ borderTop: `4px solid ${danger ? "#DC2626" : "#F0822A"}` }}
      >
        <div className="p-5 flex flex-col gap-3">
          <h2 id={`confirmation-titre-${demande.id}`} className="text-base font-black text-slate-900 m-0">
            {o.titre}
          </h2>
          {o.message && <p className="text-[13px] text-slate-600 leading-relaxed m-0">{o.message}</p>}
          {o.points && o.points.length > 0 && (
            <ul className="m-0 p-3 bg-slate-50 border border-slate-200 flex flex-col gap-1.5 list-none">
              {o.points.map((p) => (
                <li key={p} className="flex gap-2 text-[12px] text-slate-700 leading-relaxed">
                  <span aria-hidden="true" className={`mt-1.5 w-1.5 h-1.5 shrink-0 ${danger ? "bg-red-500" : "bg-[#F0822A]"}`} />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          )}

          {demande.avecMotif && (
            <div className="flex flex-col gap-1">
              <label htmlFor={`confirmation-motif-${demande.id}`} className="text-xs font-bold text-slate-800">
                {o.libelle}
                {!o.facultatif && <span className="text-red-600"> *</span>}
              </label>
              <textarea
                id={`confirmation-motif-${demande.id}`}
                ref={champ}
                rows={4}
                value={motif}
                disabled={occupe}
                onChange={(e) => setMotif(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) valider();
                }}
                placeholder={o.placeholder}
                className="w-full border border-slate-300 p-2.5 text-[13px] text-slate-900 focus:border-[#F0822A] focus:outline-none disabled:bg-slate-50"
              />
              {min > 0 && (
                <span className="text-[11px] text-slate-500">
                  {motifOk ? `${longueur} caractères` : `Encore ${min - longueur} caractère${min - longueur > 1 ? "s" : ""} au minimum`}
                </span>
              )}
            </div>
          )}

          {o.attestation && (
            <label className="flex items-start gap-2 p-2.5 border border-amber-200 bg-amber-50 cursor-pointer">
              <input
                type="checkbox"
                checked={atteste}
                disabled={occupe}
                onChange={(e) => setAtteste(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#F0822A]"
              />
              <span className="text-[12px] text-amber-950 leading-relaxed">{o.attestation}</span>
            </label>
          )}

          {erreur && (
            <p role="alert" className="m-0 p-2.5 border border-red-200 bg-red-50 text-[12px] text-red-800">
              {erreur}
            </p>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            ref={annuler}
            type="button"
            disabled={occupe}
            onClick={() => fermer({ ok: false })}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50"
          >
            {o.libelleAnnuler ?? "Annuler"}
          </button>
          <button
            type="button"
            disabled={!pret}
            onClick={valider}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-black text-white ${couleur} disabled:bg-slate-300 disabled:cursor-not-allowed`}
          >
            {occupe && (
              <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            )}
            {occupe ? "Envoi en cours…" : o.libelleConfirmer}
          </button>
        </div>
      </div>
    </div>
  );
}
