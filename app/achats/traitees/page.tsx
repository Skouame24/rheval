// ============================================================
// app/achats/traitees/page.tsx — Ce que je dois traiter : les demandes
// des autres que j'ai validées, renvoyées ou traitées.
// ============================================================

"use client";

import { HistoriqueAchats } from "@/features/achats/components/Historique";

export default function Page() {
  return <HistoriqueAchats vue="traitees" />;
}
