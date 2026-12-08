// ============================================================
// features/absences/hooks/useFeriesSaisis.ts
// Charge les jours fériés saisis par la RH pour les années demandées, puis
// renvoie un numéro de version : l'utiliser comme dépendance d'un calcul
// (calendrier, décompte de jours) pour le refaire une fois les jours connus.
// ============================================================

"use client";

import { useEffect, useState } from "react";
import { joursFeriesApi } from "@/lib/api";
import { enregistrerFeriesSaisis, feriesSaisisCharges } from "@/lib/utils/joursFeries";

/** Un événement prévient les écrans ouverts quand la RH modifie la liste */
export const EVENEMENT_FERIES = "agilly-jours-feries-modifies";

export async function chargerFeriesSaisis(annee: number): Promise<void> {
  const liste = await joursFeriesApi.liste(annee);
  enregistrerFeriesSaisis(
    annee,
    (Array.isArray(liste) ? liste : []).filter((j) => j.source === "SAISI"),
  );
}

export function useFeriesSaisis(annees: number[]): number {
  const [version, setVersion] = useState(0);
  const cle = [...new Set(annees.filter((a) => Number.isInteger(a)))].sort().join(",");

  useEffect(() => {
    let actif = true;
    const aCharger = cle ? cle.split(",").map(Number) : [];
    const charger = (forcer: boolean) => {
      const manquantes = aCharger.filter((a) => forcer || !feriesSaisisCharges(a));
      if (manquantes.length === 0) return;
      Promise.all(manquantes.map(chargerFeriesSaisis))
        .then(() => {
          if (actif) setVersion((v) => v + 1);
        })
        .catch(() => {});
    };
    charger(false);
    const surModification = () => charger(true);
    window.addEventListener(EVENEMENT_FERIES, surModification);
    return () => {
      actif = false;
      window.removeEventListener(EVENEMENT_FERIES, surModification);
    };
  }, [cle]);

  return version;
}
