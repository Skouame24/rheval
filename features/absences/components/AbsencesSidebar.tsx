// ============================================================
// features/absences/components/AbsencesSidebar.tsx
// Barre latérale gauche — Navigation structurée en 3 univers étanches :
//  1. Congés & Permissions
//  2. Ordres de Mission (Déplacements & Frais CI)
//  3. Interventions Techniques (Équipe & Prestations site client)
// Respect strict du Design System Soft UI Enterprise (rounded-none)
// ============================================================

"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ROUTES_UNIVERS, appartientAUnivers, universDepuisChemin } from "@/features/absences/utils/univers";
import { useAbsences } from "@/features/absences/context/AbsencesContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function AbsencesSidebar() {
  const pathname = usePathname();
  const { currentPersona, pendingForCurrentRoleDemandes } = useAbsences();
  const [navigatingTo, setNavigatingTo] = React.useState<string | null>(null);
  const univers = universDepuisChemin(pathname);
  const isMissionArea = univers === "MISSIONS";
  const routes = ROUTES_UNIVERS[univers];
  // Compteur « à valider » limité à l'univers affiché
  const pendingValidationsCount = pendingForCurrentRoleDemandes.filter((d) => appartientAUnivers(d, univers)).length;

  React.useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  const isRouteActive = (href: string) => {
    const routePath = href.split("?")[0];
    if (routePath === "/absences" || routePath === "/absences/missions") {
      return pathname === routePath;
    }
    return pathname.startsWith(routePath);
  };

  const role = currentPersona.role;
  const isManagerOrAbove = ["SUPERIEUR_N1", "DRH", "DIRECTION_DG", "ADMIN"].includes(role);
  const isRhOrAdmin = ["DRH", "AGENT_DRH", "ADMIN"].includes(role);

  const navSections: NavSection[] = [
    {
      title: isMissionArea ? "Espace missions" : "Espace congés & permissions",
      items: [
        {
          label: isMissionArea ? "Tableau de bord missions" : "Tableau de bord congés",
          href: isMissionArea ? "/absences/missions" : "/absences",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          ),
        },
        ...(isMissionArea
          ? [
              {
                label: "Nouvel ordre de mission",
                href: "/absences/missions/nouvelle?type=MISSION_DEPLACEMENT&univers=MISSIONS",
                icon: (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                ),
              },
            ]
          : []),
        {
          label: isMissionArea ? "Mes missions" : "Mes demandes",
          href: isMissionArea ? "/absences/missions/demandes" : "/absences/demandes",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          ),
        },
        {
          label: "Historique",
          href: isMissionArea ? "/absences/missions/historique" : "/absences/historique",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <polyline points="3 3 3 8 8 8" />
              <polyline points="12 7 12 12 15 14" />
            </svg>
          ),
        },
        ...(!isMissionArea
          ? [
              {
                label: "Soldes & droits",
                href: "/absences/soldes",
                icon: (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                ),
              },
            ]
          : []),
        {
          label: isMissionArea ? "Agenda des missions" : "Agenda des congés",
          href: isMissionArea ? "/absences/missions/planning" : "/absences/planning",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          ),
        },
      ],
    },
    ...(isManagerOrAbove
      ? [
          {
            title: "VALIDATION & ARBITRAGE",
            items: [
              {
                label: "Boîte d'arbitrage",
                href: routes.validations,
                badge: pendingValidationsCount > 0 ? pendingValidationsCount : undefined,
                icon: (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                ),
              },
            ],
          },
        ]
      : []),
    ...(isRhOrAdmin || role === "DIRECTION_DG"
      ? [
          {
            title: "PILOTAGE RH & GED",
            items: [
              ...(isRhOrAdmin
                ? [
                    {
                      label: "Circuits & Workflows",
                      href: routes.workflows,
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="6" height="6" rx="0" />
                          <rect x="15" y="15" width="6" height="6" rx="0" />
                          <path d="M6 9v3a3 3 0 0 0 3 3h6" />
                          <polyline points="12 12 15 15 12 18" />
                        </svg>
                      ),
                    },
                    {
                      label: isMissionArea ? "Registre des missions" : "Registre & GED",
                      href: isMissionArea ? "/absences/missions/registre" : "/absences/registre",
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                        </svg>
                      ),
                    },
                    {
                      label: "Soldes du personnel",
                      href: "/absences/soldes-personnel",
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                      ),
                    },
                    {
                      label: "Jours fériés",
                      href: "/absences/jours-feries",
                      icon: (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="18" rx="0" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                          <path d="M12 14l1 2 2 .3-1.5 1.4.4 2.1L12 18.8 10.1 19.8l.4-2.1L9 16.3l2-.3z" />
                        </svg>
                      ),
                    },
                  ]
                : []),
              {
                label: "Tableau de bord & SLA",
                href: routes.rapports,
                icon: (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                ),
              },
            ],
          },
        ]
      : []),
  ];

  return (
    <aside className="w-60 bg-white border-r border-slate-200 h-screen sticky top-0 flex flex-col justify-between shrink-0 select-none z-30">
      <div className="flex flex-col">
        <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-orange-50/60 to-white">
          <Link href={isMissionArea ? "/absences/missions" : "/absences"} className="flex items-center gap-2.5">
            <div className="relative w-8 h-8 flex items-center justify-center p-0.5 rounded-xs bg-white shadow-2xs border border-orange-100">
              <Image
                src="/logo.png"
                alt="Logo Agilly"
                width={28}
                height={28}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-900 font-black text-sm tracking-tight leading-none">
                  AGILLY
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#F0822A]" />
              </div>
              <span className="text-[10px] text-[#C25E00] font-bold mt-0.5 tracking-tight">
                {isMissionArea ? "Missions & Interventions" : "Congés & Permissions"}
              </span>
            </div>
          </Link>
        </div>

        <nav className="p-3 flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-180px)] mt-1">
          {navSections.map((section, sIdx) => (
            <div key={sIdx} className="flex flex-col gap-1">
              <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500 mb-0.5">
                {section.title}
              </span>
              {section.items.map((item) => {
                const active = isRouteActive(item.href);
                const isNavigating = navigatingTo === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (!active) setNavigatingTo(item.href);
                    }}
                    className={`
                      flex items-center justify-between px-2.5 py-2 text-xs font-medium transition-all rounded-none
                      ${
                        active
                          ? "bg-gradient-to-r from-orange-100/80 via-orange-50/60 to-transparent text-[#C25E00] font-extrabold border-l-4 border-[#F0822A] shadow-2xs"
                          : isNavigating
                          ? "bg-orange-50/50 text-[#F0822A] border-l-4 border-[#F0822A]/60"
                          : "text-slate-600 hover:bg-orange-50/30 hover:text-slate-900 border-l-4 border-transparent"
                      }
                    `}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={active || isNavigating ? "text-[#F0822A]" : "text-slate-500"}>
                        {isNavigating ? (
                          <svg className="animate-spin h-4 w-4 text-[#F0822A]" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                        ) : (
                          item.icon
                        )}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge !== undefined && !isNavigating && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 bg-[#F0822A] text-white leading-tight">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 bg-slate-50/70 p-3 flex flex-col gap-2">
        <Link
          href="/portail"
          className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span>Retour au Portail</span>
        </Link>
      </div>
    </aside>
  );
}
