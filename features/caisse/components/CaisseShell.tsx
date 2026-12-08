// ============================================================
// features/caisse/components/CaisseShell.tsx
// Coque de l'application Pièces de caisse : menu selon les rôles
// financiers (lus par l'API), barre de titre, navigation mobile.
// ============================================================

"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCaisse } from "../CaisseContext";
import { LIBELLE_ROLE } from "../utils";

interface Lien {
  label: string;
  href: string;
  badge?: number;
  visible: boolean;
}

export function CaisseShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profil, erreur, aTraiter, aRole, chargement } = useCaisse();

  const finance = aRole("TRESORIER", "DFC", "DG", "CAISSIER", "COMPTABLE", "ADMIN_CAISSE", "AUDITEUR");
  const sections: Array<{ titre: string; liens: Lien[] }> = [
    {
      titre: "Mes demandes",
      liens: [
        { label: "Tableau de bord", href: "/caisse", visible: true },
        { label: "Nouvelle demande", href: "/caisse/nouvelle", visible: true },
        { label: "Mes demandes", href: "/caisse/demandes", visible: true },
      ],
    },
    {
      titre: "Traitement",
      liens: [
        { label: "À traiter", href: "/caisse/a-traiter", badge: aTraiter || undefined, visible: true },
        { label: "Toutes les demandes", href: "/caisse/toutes", visible: finance || !!profil },
      ],
    },
    {
      titre: "Finance",
      liens: [
        { label: "Caisses & mouvements", href: "/caisse/caisses", visible: finance },
        { label: "Comptabilité & export", href: "/caisse/comptabilite", visible: aRole("COMPTABLE", "DFC", "ADMIN_CAISSE", "AUDITEUR") },
        { label: "Paramètres & rôles", href: "/caisse/parametres", visible: aRole("ADMIN_CAISSE", "DFC", "AUDITEUR") },
        { label: "Journal d'audit", href: "/caisse/journal", visible: aRole("ADMIN_CAISSE", "DFC", "AUDITEUR") },
      ],
    },
  ];

  const actif = (href: string) => (href === "/caisse" ? pathname === "/caisse" : pathname.startsWith(href));
  const visibles = sections.map((s) => ({ ...s, liens: s.liens.filter((l) => l.visible) })).filter((s) => s.liens.length > 0);

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex font-sans text-slate-900 antialiased">
      <aside className="hidden md:flex w-60 bg-white border-r border-slate-200 h-screen sticky top-0 flex-col justify-between shrink-0 z-30">
        <div className="flex flex-col">
          <div className="h-14 px-4 border-b border-slate-200 flex items-center bg-gradient-to-r from-orange-50/60 to-white">
            <Link href="/caisse" className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center p-0.5 bg-white border border-orange-100">
                <Image src="/logo.png" alt="Logo Agilly" width={28} height={28} className="object-contain" priority />
              </div>
              <div className="flex flex-col">
                <span className="text-slate-900 font-black text-sm tracking-tight leading-none">AGILLY</span>
                <span className="text-[10px] text-[#C25E00] font-bold mt-0.5">Pièces de caisse · DFC</span>
              </div>
            </Link>
          </div>
          <nav className="p-3 flex flex-col gap-4 mt-1">
            {visibles.map((s) => (
              <div key={s.titre} className="flex flex-col gap-1">
                <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500 mb-0.5">{s.titre}</span>
                {s.liens.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`flex items-center justify-between px-2.5 py-2 text-xs font-medium border-l-4 ${
                      actif(l.href)
                        ? "bg-orange-50 text-[#C25E00] font-extrabold border-[#F0822A]"
                        : "text-slate-600 hover:bg-orange-50/40 hover:text-slate-900 border-transparent"
                    }`}
                  >
                    <span>{l.label}</span>
                    {l.badge ? <span className="text-[10px] font-bold px-1.5 bg-[#F0822A] text-white">{l.badge}</span> : null}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div className="border-t border-slate-200 bg-slate-50/70 p-3 flex flex-col gap-2">
          {profil && profil.roles.length > 0 && (
            <div className="px-2 text-[10px] text-slate-500">
              Vos rôles : <span className="font-bold text-slate-700">{profil.roles.map((r) => LIBELLE_ROLE[r] ?? r).join(", ")}</span>
            </div>
          )}
          <Link href="/portail" className="px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900">
            ← Retour au Portail
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Navigation mobile (validation du DG sur téléphone) */}
        <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex gap-2 overflow-x-auto text-xs font-semibold">
          <Link href="/portail" className="shrink-0 px-2 py-1 text-slate-500">← Portail</Link>
          {visibles.flatMap((s) => s.liens).map((l) => (
            <Link key={l.href} href={l.href} className={`shrink-0 px-2 py-1 border ${actif(l.href) ? "border-[#F0822A] text-[#C25E00] bg-orange-50" : "border-slate-200 text-slate-600"}`}>
              {l.label}
              {l.badge ? ` (${l.badge})` : ""}
            </Link>
          ))}
        </div>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {erreur && !chargement ? (
            <div className="bg-white border border-red-200 p-6 text-sm text-red-700">
              <p className="font-bold mb-1">Application indisponible</p>
              <p>{erreur}</p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
