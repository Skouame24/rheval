// ============================================================
// app/achats/nouvelle/page.tsx — exprimer un besoin
// ============================================================

"use client";

import { TitrePage } from "@/features/caisse/components/Elements";
import { FormulaireDemande } from "@/features/achats/components/FormulaireDemande";

export default function NouvelleDemandeAchat() {
  return (
    <div className="max-w-3xl">
      <TitrePage titre="Exprimer un besoin" sousTitre="Décrivez le matériel dont vous avez besoin et pourquoi. Votre N+1 valide, puis le service Achats s'occupe du prix et de la commande." />
      <FormulaireDemande />
    </div>
  );
}
