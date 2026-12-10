import { Chargement } from "@/features/caisse/components/Elements";

// Affiché pendant le passage d'un écran à l'autre de l'application Demandes d'achat
export default function ChargementAchats() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="block h-6 w-64 bg-slate-200/80" />
        <span className="block h-3 w-96 max-w-full bg-slate-200/60" />
      </div>
      <Chargement />
    </div>
  );
}
