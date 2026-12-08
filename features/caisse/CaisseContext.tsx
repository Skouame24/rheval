// ============================================================
// features/caisse/CaisseContext.tsx
// Profil financier de l'utilisateur (rôles lus par l'API) et
// nombre de dossiers qui attendent une action de sa part.
// ============================================================

"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { caisseApi, type ProfilCaisse } from "@/lib/api/caisse.api";
import { messageErreur } from "@/lib/ui/toast";

interface ValeurCaisse {
  profil: ProfilCaisse | null;
  erreur: string | null;
  aTraiter: number;
  chargement: boolean;
  aRole: (...roles: string[]) => boolean;
  rafraichir: () => Promise<void>;
}

const Ctx = createContext<ValeurCaisse | null>(null);

export function CaisseProvider({ children }: { children: React.ReactNode }) {
  const [profil, setProfil] = useState<ProfilCaisse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aTraiter, setATraiter] = useState(0);
  const [chargement, setChargement] = useState(true);

  const rafraichir = useCallback(async () => {
    try {
      const [p, liste] = await Promise.all([caisseApi.moi(), caisseApi.lister("a-traiter")]);
      setProfil(p);
      setATraiter(liste.length);
      setErreur(null);
    } catch (e) {
      setErreur(messageErreur(e, "L'application Pièces de caisse est indisponible."));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    rafraichir();
    const surChangement = () => rafraichir();
    window.addEventListener("agilly-caisse-maj", surChangement);
    return () => window.removeEventListener("agilly-caisse-maj", surChangement);
  }, [rafraichir]);

  const aRole = useCallback((...roles: string[]) => !!profil && roles.some((r) => profil.roles.includes(r)), [profil]);

  return <Ctx.Provider value={{ profil, erreur, aTraiter, chargement, aRole, rafraichir }}>{children}</Ctx.Provider>;
}

export function useCaisse(): ValeurCaisse {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCaisse doit être utilisé dans CaisseProvider");
  return v;
}

/** À appeler après une action : met à jour les compteurs du menu */
export function signalerMajCaisse() {
  window.dispatchEvent(new Event("agilly-caisse-maj"));
}
