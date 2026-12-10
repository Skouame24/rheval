// ============================================================
// features/achats/components/AchatsShell.tsx
// Coque de l'application Demandes d'achat, même présentation que
// Pièces de caisse : menu à gauche (selon les rôles lus par l'API),
// barre du haut avec compte et changement de profil en démo.
// Le menu ne montre que les écrans qui existent.
// ============================================================

"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ChangerProfilDemo } from "@/features/auth/components/ChangerProfilDemo";
import { IconeAccueil, IconeAttention } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { LIBELLE_ROLE } from "../libelles";

interface Lien {
  label: string;
  href: string;
  icone: React.ReactNode;
  visible: boolean;
}

const TITRES: Array<[string, string]> = [["/achats", "Accueil"]];

function BarreHaut() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { profil } = useAchats();
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, []);

  const titre = TITRES.find(([p]) => pathname === p || pathname.startsWith(p))?.[1] ?? "Demandes d'achat";
  const nom = profil?.nom ?? (user ? `${user.prenom ?? ""} ${user.nom ?? ""}`.trim() : "");
  const initiales = nom.split(" ").filter(Boolean).slice(0, 2).map((m) => m[0]).join("").toUpperCase();
  const roleAffiche = profil?.roles.find((r) => r !== "ADMIN_ACHATS") ?? profil?.roles[0];

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20">
      <span className="text-sm font-bold text-slate-900">{titre}</span>
      <div className="flex items-center gap-3" ref={ref}>
        <div className="hidden sm:inline-flex items-center gap-2 border border-slate-200 text-xs px-3 py-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="font-bold text-slate-900">{nom || "—"}</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
            {roleAffiche ? LIBELLE_ROLE[roleAffiche] ?? roleAffiche : "Collaborateur"}
          </span>
        </div>
        <div className="relative">
          <button
            type="button"
            onClick={() => setOuvert((o) => !o)}
            className="w-8 h-8 bg-gradient-to-br from-[#F0822A] to-[#D96F1D] text-white text-xs font-black flex items-center justify-center"
            title="Mon compte"
          >
            {initiales || "?"}
          </button>
          {ouvert && (
            <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-300 shadow-xl z-50">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-bold">{nom}</p>
                <p className="text-xs text-slate-500">{user?.email ?? ""}</p>
                {profil && profil.roles.length > 0 && (
                  <p className="text-[11px] text-slate-500 mt-1">Rôles achats : {profil.roles.map((r) => LIBELLE_ROLE[r] ?? r).join(", ")}</p>
                )}
              </div>
              <ChangerProfilDemo emailActuel={user?.email} retour="/achats" />
              <Link href="/portail" className="block px-4 py-2.5 text-xs font-bold text-[#F0822A] hover:bg-orange-50">← Retour au Portail</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function AchatsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { erreur, chargement } = useAchats();

  const sections: Array<{ titre: string; liens: Lien[] }> = [
    {
      titre: "Pour moi",
      liens: [{ label: "Accueil", href: "/achats", icone: <IconeAccueil />, visible: true }],
    },
  ];
  const actif = (href: string) => (href === "/achats" ? pathname === "/achats" : pathname.startsWith(href));
  const visibles = sections.map((s) => ({ ...s, liens: s.liens.filter((l) => l.visible) })).filter((s) => s.liens.length > 0);

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex font-sans text-slate-900 antialiased selection:bg-[#FFF4EB] selection:text-[#F0822A]">
      <aside className="hidden md:flex w-60 bg-white border-r border-slate-200 h-screen sticky top-0 flex-col justify-between shrink-0 z-30">
        <div className="flex flex-col">
          <div className="h-14 px-4 border-b border-slate-200 flex items-center bg-gradient-to-r from-orange-50/60 to-white">
            <Link href="/achats" className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center p-0.5 bg-white shadow-2xs border border-orange-100">
                <Image src="/logo.png" alt="Logo Agilly" width={28} height={28} className="object-contain" priority />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-900 font-black text-sm tracking-tight leading-none">AGILLY</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F0822A]" />
                </div>
                <span className="text-[10px] text-[#C25E00] font-bold mt-0.5">Demandes d&apos;achat</span>
              </div>
            </Link>
          </div>
          <nav className="p-3 flex flex-col gap-4 mt-1">
            {visibles.map((s) => (
              <div key={s.titre} className="flex flex-col gap-1">
                <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500 mb-0.5">{s.titre}</span>
                {s.liens.map((l) => {
                  const a = actif(l.href);
                  return (
                    <Link
                      key={l.href}
                      href={l.href}
                      className={`flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium border-l-4 transition-all ${
                        a
                          ? "bg-gradient-to-r from-orange-100/80 via-orange-50/60 to-transparent text-[#C25E00] font-extrabold border-[#F0822A]"
                          : "text-slate-600 hover:bg-orange-50/30 hover:text-slate-900 border-transparent"
                      }`}
                    >
                      <span className={a ? "text-[#F0822A]" : "text-slate-500"}>{l.icone}</span>
                      {l.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>
        <div className="border-t border-slate-200 bg-slate-50/70 p-3">
          <Link href="/portail" className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900">
            ← Retour au Portail
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <BarreHaut />
        <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex gap-2 overflow-x-auto text-xs font-semibold">
          {visibles.flatMap((s) => s.liens).map((l) => (
            <Link key={l.href} href={l.href} className={`shrink-0 px-2 py-1 border ${actif(l.href) ? "border-[#F0822A] text-[#C25E00] bg-orange-50" : "border-slate-200 text-slate-600"}`}>
              {l.label}
            </Link>
          ))}
        </div>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {erreur && !chargement ? (
            <div className="bg-white border border-red-200 p-6 flex gap-3 text-sm text-red-800">
              <IconeAttention className="shrink-0 text-red-600" />
              <div>
                <p className="font-bold mb-1">L’application Demandes d&apos;achat ne répond pas</p>
                <p>{erreur}</p>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
