// ============================================================
// app/caisse/layout.tsx — application Pièces de caisse (DFC)
// ============================================================

import React from "react";
import { redirect } from "next/navigation";
import { APPLICATIONS } from "@/features/portail/data/catalogue";
import { CaisseProvider } from "@/features/caisse/CaisseContext";
import { CaisseShell } from "@/features/caisse/components/CaisseShell";

export const metadata = {
  title: "Pièces de caisse | Agilly Portails",
  description: "Avances et dépenses de caisse : circuit de validation DFC, pièces, décaissements et archivage",
};

export default function CaisseLayout({ children }: { children: React.ReactNode }) {
  // Tant que l'application est « Bientôt disponible » au catalogue, les URL directes ramènent au portail
  if (!APPLICATIONS.some((a) => a.id === "caisse" && a.statut === "DISPONIBLE")) redirect("/portail");
  return (
    <CaisseProvider>
      <CaisseShell>{children}</CaisseShell>
    </CaisseProvider>
  );
}
