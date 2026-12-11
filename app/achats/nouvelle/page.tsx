// ============================================================
// app/achats/nouvelle/page.tsx — exprimer un besoin
// ============================================================

"use client";

import { EnTete } from "@/features/achats/components/Elements";
import { FormulaireDemande } from "@/features/achats/components/FormulaireDemande";

export default function NouvelleDemandeAchat() {
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Nouvelle demande de matériel" sousTitre="Trois questions, sans prix à donner : le service Achats s'en occupe." />
      <FormulaireDemande />
    </div>
  );
}
