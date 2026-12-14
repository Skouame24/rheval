// ============================================================
// components/shared/ParcoursDemo.tsx
// Démonstration seulement : passer d'un profil fictif à l'autre dans
// l'ordre du circuit de l'application affichée (Absences, Missions,
// Caisse, Achats). N'apparaît que dans une session de démo
// (session.user.demo, posée par le serveur quand le mode démo est actif).
// Les comptes sont ceux de rhevalback/prisma/demo/comptes-demo.json.
// ============================================================

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { signIn, useSession } from "next-auth/react";

interface Etape {
  cle: string;
  nom: string;
  role: string;
  /** Page où la personne agit (si l'on n'est pas déjà sur une demande précise) */
  page: string;
}

interface Parcours {
  titre: string;
  aide: string;
  etapes: Etape[];
}

const AMINATA = { cle: "salarie", nom: "Aminata DIALLO" };
const KOFFI = { cle: "responsable", nom: "Koffi BROU" };
const MARIAM = { cle: "drh", nom: "Mariam TOURÉ" };
const FATIM = { cle: "rh", nom: "Fatim KONATÉ" };
const PAUL_HENRI = { cle: "dg", nom: "Paul-Henri N'GUESSAN" };
const JEAN_MARC = { cle: "tresorier", nom: "Jean-Marc KOUASSI" };
const AWA = { cle: "dfc", nom: "Awa BAKAYOKO" };
const SALIMATA = { cle: "caissier", nom: "Salimata OUATTARA" };
const HERVE = { cle: "comptable", nom: "Hervé YAPI" };
const IBRAHIM = { cle: "admin", nom: "Ibrahim SANGARÉ" };

const PARCOURS: Record<"absences" | "missions" | "caisse" | "achats", Parcours> = {
  absences: {
    titre: "Jouer le parcours d'une absence",
    aide: "Congé ou permission : la demande passe d'une personne à l'autre.",
    etapes: [
      { ...AMINATA, role: "Fait la demande", page: "/absences/demandes" },
      { ...KOFFI, role: "Responsable : donne son avis", page: "/absences/validations" },
      { ...MARIAM, role: "DRH : vérifie la demande", page: "/absences/validations" },
      { ...PAUL_HENRI, role: "Direction : accord, si la durée le demande", page: "/absences/validations" },
      { ...FATIM, role: "RH : édite le titre officiel", page: "/absences/registre" },
      { ...IBRAHIM, role: "Administration : circuits et réglages", page: "/absences/workflows" },
    ],
  },
  missions: {
    titre: "Jouer le parcours d'une mission",
    aide: "Mission ou intervention : la demande passe d'une personne à l'autre.",
    etapes: [
      { ...AMINATA, role: "Fait la demande", page: "/absences/missions/demandes" },
      { ...KOFFI, role: "Responsable : donne son avis", page: "/absences/missions/validations" },
      { ...MARIAM, role: "DRH : vérifie la demande", page: "/absences/missions/validations" },
      { ...PAUL_HENRI, role: "Direction : accord, si la durée le demande", page: "/absences/missions/validations" },
      { ...FATIM, role: "RH : édite l'ordre de mission", page: "/absences/missions/registre" },
      { ...IBRAHIM, role: "Administration : circuits et réglages", page: "/absences/missions/workflows" },
    ],
  },
  caisse: {
    titre: "Jouer le parcours d'une pièce de caisse",
    aide: "Avance, dépense ou remboursement : la demande passe d'une personne à l'autre.",
    etapes: [
      { ...AMINATA, role: "Fait la demande", page: "/caisse/demandes" },
      { ...KOFFI, role: "Supérieur : valide", page: "/caisse/a-faire" },
      { ...JEAN_MARC, role: "Trésorerie : valide", page: "/caisse/a-faire" },
      { ...AWA, role: "Finance (DFC) : valide", page: "/caisse/a-faire" },
      { ...PAUL_HENRI, role: "Direction : valide", page: "/caisse/a-faire" },
      { ...SALIMATA, role: "Caissière (avances) : pièce, remise de l'argent, bon signé", page: "/caisse/a-faire" },
      { ...HERVE, role: "Comptable : même chose pour dépenses et remboursements, puis comptabilise tout", page: "/caisse/a-faire" },
      { ...IBRAHIM, role: "Administration : circuits et réglages", page: "/caisse/reglages" },
    ],
  },
  achats: {
    titre: "Jouer le parcours d'une demande d'achat",
    aide: "Matériel : la demande passe d'une personne à l'autre.",
    etapes: [
      { ...AMINATA, role: "Fait la demande", page: "/achats/demandes" },
      { ...KOFFI, role: "Responsable : confirme le besoin", page: "/achats/a-traiter" },
      { ...FATIM, role: "RH : vérifie selon le poste", page: "/achats/a-traiter" },
      { ...HERVE, role: "Service Achats : prix, commande, remise", page: "/achats/service" },
      { ...AWA, role: "Finance : valide le budget", page: "/achats/finance" },
      { ...IBRAHIM, role: "Administration : rôles et réglages", page: "/achats/reglages" },
    ],
  },
};

function parcoursDe(chemin: string): Parcours | null {
  if (chemin.startsWith("/absences/missions")) return PARCOURS.missions;
  if (chemin.startsWith("/absences")) return PARCOURS.absences;
  if (chemin.startsWith("/caisse")) return PARCOURS.caisse;
  if (chemin.startsWith("/achats")) return PARCOURS.achats;
  return null;
}

/**
 * Sur une demande précise d'Achats ou de la Caisse, on y reste : la même demande,
 * vue par la personne suivante. On repasse par /demandes/[id] : la fiche place
 * elle-même la demande dans « Mes demandes » (la sienne) ou dans l'espace de
 * validation (celle d'un autre). Sinon : la page de travail de la personne.
 */
function demandeOuverte(chemin: string): string | null {
  const m = chemin.match(/^\/(achats|caisse)\/(demandes|a-traiter|service|finance|traitees|historique|toutes|a-faire|gestion)\/([^/]+)$/);
  if (!m || m[3] === "nouvelle") return null;
  return `/${m[1]}/demandes/${m[3]}`;
}

export function ParcoursDemo() {
  const { data: session } = useSession();
  const chemin = usePathname() ?? "";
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

  const parcours = parcoursDe(chemin);
  if (!parcours || !(session?.user as { demo?: boolean } | undefined)?.demo) return null;
  const etapes = parcours.etapes;
  const actuel = (session?.user?.name ?? "").toLowerCase();
  const index = etapes.findIndex((p) => p.nom.toLowerCase() === actuel);

  const passer = (e: Etape) => {
    setEnCours(e.cle);
    void signIn("demo", { compte: e.cle, callbackUrl: demandeOuverte(chemin) ?? e.page });
  };
  const suivant = index >= 0 && index < etapes.length - 1 ? etapes[index + 1] : null;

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
            <p className="text-[13px] font-bold text-amber-900">{parcours.titre}</p>
            <p className="text-[11px] text-amber-800">{parcours.aide}</p>
          </div>
          <ol className="py-1">
            {etapes.map((p, i) => {
              const actif = i === index;
              return (
                <li key={p.cle}>
                  <button
                    type="button"
                    disabled={actif || enCours !== null}
                    onClick={() => passer(p)}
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
                onClick={() => passer(suivant)}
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
