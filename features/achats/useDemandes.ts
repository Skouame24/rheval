// ============================================================
// features/achats/useDemandes.ts — charge une liste de demandes
// ============================================================

"use client";

import { useCallback, useEffect, useState } from "react";
import { achatsApi, type DemandeAchat } from "@/lib/api/achats.api";
import { messageErreur } from "@/lib/ui/toast";

type Vue = Parameters<typeof achatsApi.lister>[0];

export function useDemandes(vue: Vue, actif = true) {
  const [demandes, setDemandes] = useState<DemandeAchat[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const recharger = useCallback(async () => {
    try {
      setDemandes(await achatsApi.lister(vue));
      setErreur(null);
    } catch (e) {
      setErreur(messageErreur(e, "Impossible de charger les demandes."));
    }
  }, [vue]);

  useEffect(() => {
    if (!actif) return;
    let vivant = true;
    achatsApi
      .lister(vue)
      .then((r) => vivant && setDemandes(r))
      .catch((e) => vivant && setErreur(messageErreur(e, "Impossible de charger les demandes.")));
    return () => {
      vivant = false;
    };
  }, [vue, actif]);

  return { demandes, erreur, recharger };
}
