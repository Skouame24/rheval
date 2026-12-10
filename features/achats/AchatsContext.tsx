// ============================================================
// features/achats/AchatsContext.tsx
// Profil de l'utilisateur dans les Demandes d'achat (rôles et N+1
// lus par l'API).
// ============================================================

"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { achatsApi, type ProfilAchats, type RoleAchats } from "@/lib/api/achats.api";
import { messageErreur } from "@/lib/ui/toast";

interface ValeurAchats {
  profil: ProfilAchats | null;
  erreur: string | null;
  chargement: boolean;
  aRole: (...roles: RoleAchats[]) => boolean;
  rafraichir: () => Promise<void>;
}

const Ctx = createContext<ValeurAchats | null>(null);

/** Profil, ou message lisible si l'application ne répond pas */
async function chargerProfil(): Promise<{ profil: ProfilAchats | null; erreur: string | null }> {
  try {
    return { profil: await achatsApi.moi(), erreur: null };
  } catch (e) {
    const statut = e && typeof e === "object" && "statusCode" in e ? Number((e as { statusCode: unknown }).statusCode) : 0;
    // 404 : le serveur n'a pas encore la mise à jour ; 503 : la base des achats n'est pas configurée
    return {
      profil: null,
      erreur:
        statut === 404
          ? "Le serveur n'a pas encore reçu la mise à jour de l'application. Prévenez l'administrateur : le serveur doit être mis à jour puis redémarré."
          : statut === 503
            ? "L'application n'est pas encore configurée sur ce serveur (base de données des achats). Prévenez l'administrateur."
            : messageErreur(e, "L'application Demandes d'achat ne répond pas."),
    };
  }
}

export function AchatsProvider({ children }: { children: React.ReactNode }) {
  const [profil, setProfil] = useState<ProfilAchats | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);

  const rafraichir = useCallback(async () => {
    const r = await chargerProfil();
    setProfil(r.profil);
    setErreur(r.erreur);
    setChargement(false);
  }, []);

  useEffect(() => {
    let actif = true;
    chargerProfil().then((r) => {
      if (!actif) return;
      setProfil(r.profil);
      setErreur(r.erreur);
      setChargement(false);
    });
    return () => {
      actif = false;
    };
  }, []);

  const aRole = useCallback((...roles: RoleAchats[]) => !!profil && roles.some((r) => profil.roles.includes(r)), [profil]);

  return <Ctx.Provider value={{ profil, erreur, chargement, aRole, rafraichir }}>{children}</Ctx.Provider>;
}

export function useAchats(): ValeurAchats {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAchats doit être utilisé dans AchatsProvider");
  return v;
}
