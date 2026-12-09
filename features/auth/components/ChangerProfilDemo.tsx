// ============================================================
// features/auth/components/ChangerProfilDemo.tsx
// Menu du compte : passer d'un compte fictif à l'autre sans se déconnecter.
// N'apparaît QUE dans une session de démonstration (session.user.demo),
// marque posée par le serveur uniquement quand le mode démo est actif.
// ============================================================

"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { COMPTES_DEMO } from "../data/comptesDemo";

export function ChangerProfilDemo({ emailActuel, retour = "/dashboard" }: { emailActuel?: string; retour?: string }) {
  const { data: session } = useSession();
  const [enCours, setEnCours] = useState<string | null>(null);

  if (!(session?.user as { demo?: boolean } | undefined)?.demo) return null;

  const nomActuel = (session?.user?.name ?? "").toLowerCase();

  return (
    <div className="py-1 border-b border-slate-100 bg-amber-50/60">
      <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
        Démo · changer de profil
      </p>
      {COMPTES_DEMO.map((c) => {
        const nom = c.libelle.split("—")[1]?.trim().toLowerCase() ?? "";
        const actif = !!nom && nomActuel === nom;
        return (
          <button
            key={c.cle}
            type="button"
            disabled={actif || enCours !== null}
            onClick={() => {
              setEnCours(c.cle);
              void signIn("demo", { compte: c.cle, callbackUrl: retour });
            }}
            title={actif ? `Profil actuel${emailActuel ? ` (${emailActuel})` : ""}` : `Se connecter en ${c.libelle}`}
            className={`w-full text-left px-4 py-1.5 text-xs transition-colors ${
              actif ? "font-bold text-amber-900 cursor-default" : "text-slate-700 hover:bg-amber-100 cursor-pointer"
            } disabled:opacity-100`}
          >
            {actif ? "● " : ""}
            {enCours === c.cle ? "Connexion…" : c.libelle}
          </button>
        );
      })}
    </div>
  );
}
