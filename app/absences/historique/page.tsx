import { Suspense } from "react";
import { MesDemandesContent } from "@/features/absences/components/MesDemandes";

export default function HistoriqueCongesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Chargement de l&apos;historique...</div>}>
      <MesDemandesContent vue="historique" />
    </Suspense>
  );
}
