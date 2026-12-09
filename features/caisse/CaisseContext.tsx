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
  /** A des dossiers à traiter (responsable d'équipe, Trésorerie, DFC, DG, caisse, comptabilité) : voit « À faire » */
  traiteDesDossiers: boolean;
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
      const statut = e && typeof e === "object" && "statusCode" in e ? Number((e as { statusCode: unknown }).statusCode) : 0;
      // 404 : le serveur n'a pas encore la mise à jour ; 503 : la base caisse n'est pas configurée
      setErreur(
        statut === 404
          ? "Le serveur n'a pas encore reçu la mise à jour de l'application. Prévenez l'administrateur : le serveur doit être mis à jour puis redémarré."
          : statut === 503
            ? "L'application n'est pas encore configurée sur ce serveur (base de données de la caisse). Prévenez l'administrateur."
            : messageErreur(e, "L'application Pièces de caisse ne répond pas."),
      );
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

  const traiteDesDossiers = aTraiter > 0 || !!profil?.estResponsable || aRole("TRESORIER", "DFC", "DG", "CAISSIER", "COMPTABLE");

  return <Ctx.Provider value={{ profil, erreur, aTraiter, chargement, aRole, traiteDesDossiers, rafraichir }}>{children}</Ctx.Provider>;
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
