// ============================================================
// app/achats/layout.tsx — application Demandes d'achat
// ============================================================

import React from "react";
import { redirect } from "next/navigation";
import { APPLICATIONS } from "@/features/portail/data/catalogue";
import { AchatsProvider } from "@/features/achats/AchatsContext";
import { AchatsShell } from "@/features/achats/components/AchatsShell";

export const metadata = {
  title: "Demandes d'achat | Agilly Portails",
  description: "Besoins en matériel : validation N+1 et RH, chiffrage Achats, budget Finance, commande et remise",
};

export default function AchatsLayout({ children }: { children: React.ReactNode }) {
  // Tant que l'application est « Bientôt disponible » au catalogue, les URL directes ramènent au portail
  if (!APPLICATIONS.some((a) => a.id === "achats" && a.statut === "DISPONIBLE")) redirect("/portail");
  return (
    <AchatsProvider>
      <AchatsShell>{children}</AchatsShell>
    </AchatsProvider>
  );
}
