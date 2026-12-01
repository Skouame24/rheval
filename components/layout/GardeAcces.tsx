// ============================================================
// components/layout/GardeAcces.tsx
// Empêche d'ouvrir, en tapant l'adresse, une page qui n'est pas
// dans le menu de l'utilisateur : il est renvoyé vers son espace.
// ============================================================

"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { employeesApi } from "@/lib/api/employees.api";
import { ROLE_DASHBOARD } from "@/lib/constants/routes";
import { regleAcces } from "@/lib/utils/accesPages";
import { detectRoleFromPoste, estPdgPoste } from "@/lib/utils/roleDetector";

type Decision = "ok" | "refus" | "attente" | "equipe";

const ESPACE_PERSONNEL = "/dashboard/mon-espace";

export function GardeAcces({ children }: { children: ReactNode }) {
  const chemin = usePathname() ?? "";
  const router = useRouter();
  const { user, isLoading, roleVerifie } = useAuth();
  const [equipe, setEquipe] = useState<{ id: string; existe: boolean } | null>(null);

  const regle = regleAcces(chemin);
  const role = (user?.role ?? "").toUpperCase();
  const pdg = !!user && (estPdgPoste(user.poste) || detectRoleFromPoste(user.poste, user.email).displayRole === "PDG");

  let decision: Decision;
  if (!regle) decision = "ok";
  else if (isLoading || !user || !roleVerifie) decision = "attente";
  else if (pdg || regle.roles.includes(role)) decision = "ok";
  else if (regle.equipe) decision = equipe?.id === user.id ? (equipe.existe ? "ok" : "refus") : "equipe";
  else decision = "refus";

  // Encadre-t-il au moins un collaborateur ? (même règle que le menu « Mon équipe »)
  const idUtilisateur = user?.id;
  useEffect(() => {
    if (decision !== "equipe" || !idUtilisateur) return;
    let annule = false;
    employeesApi
      .getMyTeam()
      .then((liste) => {
        if (!annule) setEquipe({ id: idUtilisateur, existe: Array.isArray(liste) && liste.length > 0 });
      })
      .catch(() => {
        if (!annule) setEquipe({ id: idUtilisateur, existe: false });
      });
    return () => {
      annule = true;
    };
  }, [decision, idUtilisateur]);

  // Accès refusé : retour vers l'espace de l'utilisateur (jamais vers la page refusée elle-même)
  useEffect(() => {
    if (decision !== "refus") return;
    const accueil = ROLE_DASHBOARD[role];
    const cible = accueil && !chemin.startsWith(accueil) ? accueil : ESPACE_PERSONNEL;
    router.replace(cible);
  }, [decision, role, chemin, router]);

  if (decision === "ok") return <>{children}</>;

  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-4 border-agilly-primary border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-gray-500 font-medium">
          {decision === "refus" ? "Cette page n'est pas accessible avec votre profil. Redirection…" : "Vérification de vos accès…"}
        </p>
      </div>
    </div>
  );
}
