// ============================================================
// app/achats/historique/page.tsx — Pour moi : mes demandes terminées
// (remises, refusées, annulées). Ce que j'ai traité pour les autres
// est dans « Déjà traitées » (/achats/traitees).
// ============================================================

"use client";

import { HistoriqueAchats } from "@/features/achats/components/Historique";

export default function Page() {
  return <HistoriqueAchats vue="miennes" />;
}
