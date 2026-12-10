// ============================================================
// components/ui/Toaster.tsx — affichage des toasts (bas droite)
// Monté une fois dans le layout racine : les toasts restent visibles
// après un changement de page. Disparition automatique, fermeture manuelle,
// annoncés aux lecteurs d'écran.
// ============================================================

"use client";

import { useEffect, useState } from "react";
import { EVENEMENT_TOAST, type GenreToast, type ToastMessage } from "@/lib/ui/toast";

const STYLES: Record<GenreToast, { barre: string; icone: string; titre: string }> = {
  succes: { barre: "#16A34A", icone: "✓", titre: "C’est fait" },
  erreur: { barre: "#DC2626", icone: "!", titre: "Action impossible" },
  attention: { barre: "#F0822A", icone: "!", titre: "À vérifier" },
  info: { barre: "#2563EB", icone: "i", titre: "Information" },
};

const DUREE: Record<GenreToast, number> = { succes: 4000, info: 5000, attention: 6000, erreur: 8000 };

export function Toaster() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const recevoir = (e: Event) => {
      const t = (e as CustomEvent<ToastMessage>).detail;
      setToasts((liste) => [...liste.slice(-3), t]);
      // Un toast avec action reste un peu plus longtemps, le temps de se raviser
      window.setTimeout(() => setToasts((liste) => liste.filter((x) => x.id !== t.id)), t.action ? 7000 : DUREE[t.genre]);
    };
    window.addEventListener(EVENEMENT_TOAST, recevoir);
    return () => window.removeEventListener(EVENEMENT_TOAST, recevoir);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed z-[100] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 sm:w-[380px] pointer-events-none"
    >
      {toasts.map((t) => {
        const s = STYLES[t.genre];
        return (
          <div
            key={t.id}
            role={t.genre === "erreur" ? "alert" : "status"}
            className="pointer-events-auto bg-white border border-slate-200 shadow-lg flex items-start gap-3 p-3.5 animate-in fade-in slide-in-from-bottom-2 duration-200"
            style={{ borderLeft: `4px solid ${s.barre}` }}
          >
            <span
              aria-hidden="true"
              className="shrink-0 w-6 h-6 flex items-center justify-center text-white text-xs font-black"
              style={{ background: s.barre }}
            >
              {s.icone}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-bold text-slate-900">{t.titre || s.titre}</p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.message}</p>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    setToasts((liste) => liste.filter((x) => x.id !== t.id));
                  }}
                  className="mt-1.5 text-xs font-bold text-[#C25E00] hover:underline"
                >
                  {t.action.libelle}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((liste) => liste.filter((x) => x.id !== t.id))}
              className="shrink-0 text-slate-400 hover:text-slate-800 text-base leading-none"
              aria-label="Fermer la notification"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
