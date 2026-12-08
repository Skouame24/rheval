// ============================================================
// features/absences/components/PiecesJointesListe.tsx
// Justificatifs d'une demande (certificat médical, convocation…),
// ouverts dans un nouvel onglet via le proxy authentifié : l'API ne les
// sert qu'aux personnes qui voient la demande.
// ============================================================

"use client";

import type { DemandeRHItem } from "@/types/absences.types";

export function PiecesJointesListe({ demande }: { demande: DemandeRHItem }) {
  const pieces = demande.piecesJointes ?? [];
  return (
    <div>
      <span className="text-slate-400 text-[10px] block mb-1">Justificatifs joints :</span>
      {pieces.length === 0 ? (
        <p className="text-xs text-slate-500">Aucun justificatif joint.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {pieces.map((pj) => (
            <li key={pj.id}>
              <a
                href={pj.urlFichier}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#C25E00] hover:underline"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                {pj.nomOriginal} <span className="text-slate-400 font-normal">({pj.taille})</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
