// ============================================================
// app/achats/nouvelle/page.tsx — exprimer un besoin
// ============================================================

"use client";

import { EnTete } from "@/features/achats/components/Elements";
import { FormulaireDemande } from "@/features/achats/components/FormulaireDemande";

export default function NouvelleDemandeAchat() {
  return (
    <div className="flex flex-col gap-5">
      <EnTete titre="Exprimer un besoin" sousTitre="Décrivez le matériel et pourquoi il vous le faut. Votre N+1 valide, puis le service Achats s'occupe du prix et de la commande." />
      <FormulaireDemande />
    </div>
  );
}
