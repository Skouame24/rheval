// ============================================================
// features/evaluation/hooks/useEstSecondNiveau.ts
// L'utilisateur connecté est-il le N+2 de ce salarié (ou le PDG) ?
// Même règle que l'API : seul le manager du manager du salarié valide à
// l'étape « Direction (N+2) » ; le PDG a tous les droits. Les boutons de
// validation N+2 ne s'affichent qu'à ces personnes.
// ============================================================

"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { employeesApi } from "@/lib/api/employees.api";
import { estPdgPoste } from "@/lib/utils/roleDetector";

export function useEstSecondNiveau(salarieId?: string | null): boolean {
  const { user } = useAuth();
  const [n2, setN2] = useState<{ pour: string; id: string | null } | null>(null);

  useEffect(() => {
    if (!salarieId) return;
    let actif = true;
    employeesApi
      .getById(salarieId)
      .then((s) => {
        if (actif) setN2({ pour: salarieId, id: s?.n2?.id ?? null });
      })
      .catch(() => {
        if (actif) setN2({ pour: salarieId, id: null });
      });
    return () => {
      actif = false;
    };
  }, [salarieId]);

  if (estPdgPoste(user?.poste)) return true;
  return !!user?.id && !!salarieId && n2?.pour === salarieId && n2.id === user.id;
}
