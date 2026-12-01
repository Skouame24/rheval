"use client";
import { useEffect, useState } from "react";
import { getProviders, signIn } from "next-auth/react";

/** Comptes fictifs proposés en mode démonstration (le serveur fait foi, voir lib/server/modeDemo.ts) */
const COMPTES_DEMO = [
  { cle: "salarie", libelle: "Salariée — Aminata DIALLO" },
  { cle: "salarie2", libelle: "Salarié — Yannick ASSI" },
  { cle: "responsable", libelle: "Responsable (N+1) — Koffi BROU" },
  { cle: "directeur", libelle: "Directeur (N+2) — Serge AKA" },
  { cle: "rh", libelle: "Chargée RH — Fatim KONATÉ" },
  { cle: "drh", libelle: "DRH — Mariam TOURÉ" },
  { cle: "dg", libelle: "Directeur Général — Paul-Henri N'GUESSAN" },
  { cle: "admin", libelle: "Administrateur — Ibrahim SANGARÉ" },
];

/** Connexion démo : visible seulement avec ?demo=1 ET si le serveur l'autorise */
function ConnexionDemo() {
  const [visible, setVisible] = useState(false);
  const [compte, setCompte] = useState(COMPTES_DEMO[0].cle);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") !== "1") return;
    getProviders().then((p) => setVisible(Boolean(p?.demo))).catch(() => setVisible(false));
  }, []);

  if (!visible) return null;
  return (
    <div className="mt-2 p-4 border-2 border-dashed border-amber-400 bg-amber-50 flex flex-col gap-3" data-testid="connexion-demo">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">Mode démonstration — comptes fictifs</p>
      <select
        value={compte}
        onChange={(e) => setCompte(e.target.value)}
        className="h-10 border border-amber-300 bg-white px-2 text-sm"
        aria-label="Compte de démonstration"
      >
        {COMPTES_DEMO.map((c) => (
          <option key={c.cle} value={c.cle}>{c.libelle}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => signIn("demo", { compte, callbackUrl: "/portail" })}
        className="h-10 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold"
      >
        Se connecter (démo)
      </button>
    </div>
  );
}

export function LoginForm() {
  const [loadingMicrosoft, setLoadingMicrosoft] = useState(false);
  const [error, setError] = useState("");

  const handleMicrosoftLogin = async () => {
    setError("");
    setLoadingMicrosoft(true);
    try {
      localStorage.removeItem("agilly_user");
      localStorage.removeItem("agilly_token");
      localStorage.removeItem("agilly_simulated_user");
      localStorage.removeItem("agilly_user_role_override");
      await signIn("azure-ad", { callbackUrl: "/portail" });
    } catch (loginError) {
      console.error("[LoginForm] Erreur lors de la redirection SSO:", loginError);
      setError("Échec de la redirection vers Microsoft Entra ID.");
      setLoadingMicrosoft(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={handleMicrosoftLogin}
        disabled={loadingMicrosoft}
        className="w-full h-12 bg-[#2F2F2F] hover:bg-[#000000] text-white text-sm font-semibold transition-all border border-slate-700 flex items-center justify-center gap-3 px-4 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <svg width="18" height="18" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect x="1" y="1" width="9" height="9" fill="#F25022" />
          <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
          <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
          <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
        </svg>
        <span>
          {loadingMicrosoft
            ? "Connexion Microsoft en cours..."
            : "Se connecter avec Microsoft"}
        </span>
      </button>

      <p className="text-center text-xs text-slate-500">
        Utilisez votre compte Microsoft professionnel.
      </p>

      <ConnexionDemo />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
