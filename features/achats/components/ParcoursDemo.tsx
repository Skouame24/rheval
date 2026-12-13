// ============================================================
// features/achats/components/ParcoursDemo.tsx
// Démonstration seulement : passer d'un profil fictif à l'autre dans
// l'ordre du circuit d'une demande d'achat, en restant sur la même page.
// N'apparaît que dans une session de démo (session.user.demo, posée par
// le serveur quand le mode démo est actif).
// ============================================================

"use client";

import { useEffect, useRef, useState } from "react";
import { signIn, useSession } from "next-auth/react";

/** Le parcours, dans l'ordre du circuit (comptes fictifs de lib/server/comptes-demo.json) */
const PARCOURS = [
  { cle: "salarie", nom: "Aminata DIALLO", role: "Fait la demande" },
  { cle: "responsable", nom: "Koffi BROU", role: "Responsable : confirme le besoin" },
  { cle: "rh", nom: "Fatim KONATÉ", role: "RH : vérifie selon le poste" },
  { cle: "comptable", nom: "Hervé YAPI", role: "Service Achats : prix, commande, remise" },
  { cle: "dfc", nom: "Awa BAKAYOKO", role: "Finance : valide le budget" },
  { cle: "admin", nom: "Ibrahim SANGARÉ", role: "Administration : rôles et réglages" },
] as const;

export function ParcoursDemo() {
  const { data: session } = useSession();
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, []);

  if (!(session?.user as { demo?: boolean } | undefined)?.demo) return null;
  const actuel = (session?.user?.name ?? "").toLowerCase();
  const index = PARCOURS.findIndex((p) => p.nom.toLowerCase() === actuel);

  const passer = (cle: string) => {
    setEnCours(cle);
    // On reste sur la même page : la même demande, vue par la personne suivante
    void signIn("demo", { compte: cle, callbackUrl: window.location.pathname });
  };
  const suivant = index >= 0 && index < PARCOURS.length - 1 ? PARCOURS[index + 1] : null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        className={`h-8 px-3 inline-flex items-center gap-2 border text-[12px] font-bold transition-colors ${
          ouvert ? "border-amber-500 bg-amber-100 text-amber-900" : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M16 3l4 4-4 4M20 7H8M8 21l-4-4 4-4M4 17h12" />
        </svg>
        <span className="hidden sm:inline">Démo : changer de profil</span>
        <span className="sm:hidden">Profil</span>
      </button>

      {ouvert && (
        <div className="absolute right-0 mt-2 w-[22rem] bg-white border border-slate-300 shadow-xl z-50 motion-safe:animate-[achats-deplie_160ms_ease-out]">
          <div className="px-4 py-3 bg-amber-50 border-b border-amber-200">
            <p className="text-[13px] font-bold text-amber-900">Jouer le parcours d&apos;une demande</p>
            <p className="text-[11px] text-amber-800">Vous restez sur la même page : la demande est vue par la personne suivante.</p>
          </div>
          <ol className="py-1">
            {PARCOURS.map((p, i) => {
              const actif = i === index;
              return (
                <li key={p.cle}>
                  <button
                    type="button"
                    disabled={actif || enCours !== null}
                    onClick={() => passer(p.cle)}
                    className={`w-full text-left px-4 py-2.5 flex items-center gap-3 transition-colors ${actif ? "bg-orange-50 cursor-default" : "hover:bg-slate-50"}`}
                  >
                    <span className={`w-6 h-6 shrink-0 flex items-center justify-center text-[11px] font-black ${actif ? "bg-[#F0822A] text-white" : "bg-slate-100 text-slate-600"}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13px] font-bold ${actif ? "text-[#C25E00]" : "text-slate-900"}`}>
                        {p.nom}
                        {actif && <span className="ml-2 text-[10px] font-bold text-[#C25E00]">vous</span>}
                      </span>
                      <span className="block text-[11px] text-slate-500">{p.role}</span>
                    </span>
                    {enCours === p.cle && <span className="text-[11px] font-bold text-slate-500">Connexion…</span>}
                  </button>
                </li>
              );
            })}
          </ol>
          {suivant && (
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                disabled={enCours !== null}
                onClick={() => passer(suivant.cle)}
                className="w-full h-10 bg-[#F0822A] hover:bg-[#D96F1D] text-white text-[13px] font-bold transition-colors disabled:opacity-60"
              >
                Étape suivante : {suivant.nom}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
