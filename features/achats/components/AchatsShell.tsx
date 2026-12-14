// ============================================================
// features/achats/components/AchatsShell.tsx
// Coque de l'application Demandes d'achat, même présentation que
// Pièces de caisse : menu à gauche (selon les rôles lus par l'API),
// barre du haut avec compte, notifications et changement de profil en démo.
// ============================================================

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { achatsApi } from "@/lib/api/achats.api";
import { notificationsApi, type AppNotification } from "@/lib/api/notifications.api";
import { useAuth } from "@/contexts/AuthContext";
import { ChangerProfilDemo } from "@/features/auth/components/ChangerProfilDemo";
import { IconeAFaire, IconeAccueil, IconeArchive, IconeAttention, IconeCloche, IconeDossiers, IconeHistorique, IconeReglages, IconeValidation } from "@/features/caisse/components/Icones";
import { useAchats } from "../AchatsContext";
import { ParcoursDemo } from "@/components/shared/ParcoursDemo";
import { LIBELLE_ROLE } from "../libelles";

interface Lien {
  label: string;
  href: string;
  icone: React.ReactNode;
  visible: boolean;
}

const TITRES: Array<[string, string]> = [
  ["/achats/nouvelle", "Nouvelle demande"],
  ["/achats/demandes", "Mes demandes"],
  ["/achats/a-traiter", "À traiter"],
  ["/achats/service", "Service Achats"],
  ["/achats/finance", "Finance"],
  ["/achats/toutes", "Toutes les demandes"],
  ["/achats/reglages", "Réglages"],
  ["/achats/historique", "Historique"],
  ["/achats/traitees", "Déjà traitées"],
  ["/achats", "Accueil"],
];

/** Nombre de demandes qui attendent la personne, rafraîchi à chaque changement de page */
function useATraiter(actif: boolean) {
  const pathname = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!actif) return;
    let vivant = true;
    achatsApi
      .lister("a-traiter")
      .then((l) => vivant && setN(l.length))
      .catch(() => vivant && setN(0));
    return () => {
      vivant = false;
    };
  }, [actif, pathname]);
  return n;
}

function BarreHaut({ aTraiter }: { aTraiter: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { profil } = useAchats();
  const [ouvert, setOuvert] = useState<"notifs" | "compte" | null>(null);
  const [notifs, setNotifs] = useState<AppNotification[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    try {
      setNotifs(await notificationsApi.getAll(["achats"]));
    } catch {
      /* hors ligne : la cloche reste vide */
    }
  }, []);
  useEffect(() => {
    let vivant = true;
    const lire = () =>
      notificationsApi
        .getAll(["achats"])
        .then((l) => vivant && setNotifs(l))
        .catch(() => undefined);
    void lire();
    const t = setInterval(lire, 60_000);
    return () => {
      vivant = false;
      clearInterval(t);
    };
  }, []);
  const nonLues = notifs.filter((n) => !n.lu).length;
  const ouvrirNotif = async (n: AppNotification) => {
    setOuvert(null);
    if (!n.lu) {
      await notificationsApi.markAsRead(n.id).catch(() => null);
      setNotifs((l) => l.map((x) => (x.id === n.id ? { ...x, lu: true } : x)));
    }
    if (n.lien) router.push(n.lien);
  };

  useEffect(() => {
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(null);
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
        <ParcoursDemo />
        {aTraiter > 0 && (
          <Link href="/achats/a-traiter" className="hidden sm:inline-block text-xs font-bold text-[#C25E00] bg-orange-50 border border-orange-200 px-2.5 py-1 hover:bg-orange-100">
            {aTraiter} à traiter
          </Link>
        )}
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
            onClick={() => setOuvert((o) => (o === "notifs" ? null : "notifs"))}
            className={`relative p-1.5 border ${ouvert === "notifs" ? "border-[#F0822A] bg-slate-50" : "border-transparent text-slate-500 hover:text-[#F0822A]"}`}
            title="Notifications des demandes d'achat"
            aria-label={`Notifications${nonLues ? ` (${nonLues} non lues)` : ""}`}
          >
            <IconeCloche />
            {nonLues > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 flex items-center justify-center text-[9px] font-bold text-white bg-[#F0822A] rounded-full">{nonLues}</span>
            )}
          </button>
          {ouvert === "notifs" && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-300 shadow-xl z-50 text-xs">
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="font-black text-[12px]">Notifications achats</span>
                {nonLues > 0 && (
                  <button
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-900 underline"
                    onClick={async () => {
                      await notificationsApi.markAllAsRead(["achats"]).catch(() => 0);
                      await charger();
                    }}
                  >
                    Tout lire
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifs.length === 0 ? (
                  <p className="p-6 text-center text-slate-500">Aucune notification pour le moment.</p>
                ) : (
                  notifs.slice(0, 12).map((n) => (
                    <button key={n.id} onClick={() => void ouvrirNotif(n)} className={`w-full text-left p-3 hover:bg-slate-50 flex gap-2.5 ${!n.lu ? "bg-orange-50/50" : ""}`}>
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${!n.lu ? "bg-[#F0822A]" : "bg-slate-300"}`} />
                      <span className="min-w-0">
                        <span className={`block font-bold truncate ${!n.lu ? "text-slate-900" : "text-slate-600"}`}>{n.titre}</span>
                        <span className="block text-[11px] text-slate-600 mt-0.5 line-clamp-2">{n.message}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOuvert((o) => (o === "compte" ? null : "compte"))}
            className="w-8 h-8 bg-gradient-to-br from-[#F0822A] to-[#D96F1D] text-white text-xs font-black flex items-center justify-center"
            title="Mon compte"
          >
            {initiales || "?"}
          </button>
          {ouvert === "compte" && (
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
  const { erreur, chargement, profil, aRole } = useAchats();
  const aTraiter = useATraiter(!!profil);
  const valideur = !!profil?.estResponsable || aRole("RH", "ACHATS", "FINANCE", "DG");

  const sections: Array<{ titre: string; liens: Lien[] }> = [
    // Mon espace : mes propres demandes, rien d'autre
    {
      titre: "Pour moi",
      liens: [
        { label: "Accueil", href: "/achats", icone: <IconeAccueil />, visible: true },
        { label: "Mes demandes", href: "/achats/demandes", icone: <IconeDossiers />, visible: true },
        { label: "Historique", href: "/achats/historique", icone: <IconeHistorique />, visible: true },
      ],
    },
    // Ce que je fais pour les autres : responsable, RH, Achats, Finance, Direction
    {
      titre: "Ce que je dois traiter",
      liens: [
        { label: aTraiter > 0 ? `À traiter (${aTraiter})` : "À traiter", href: "/achats/a-traiter", icone: <IconeAFaire />, visible: valideur || aTraiter > 0 },
        { label: "Service Achats", href: "/achats/service", icone: <IconeArchive />, visible: aRole("ACHATS", "AUDITEUR", "ADMIN_ACHATS") },
        { label: "Finance", href: "/achats/finance", icone: <IconeValidation />, visible: aRole("FINANCE", "AUDITEUR", "ADMIN_ACHATS") },
        { label: "Déjà traitées", href: "/achats/traitees", icone: <IconeHistorique />, visible: valideur },
      ],
    },
    {
      titre: "Pilotage",
      liens: [
        { label: "Toutes les demandes", href: "/achats/toutes", icone: <IconeHistorique />, visible: aRole("RH", "ACHATS", "FINANCE", "DG", "AUDITEUR", "ADMIN_ACHATS") },
        { label: "Réglages", href: "/achats/reglages", icone: <IconeReglages />, visible: aRole("ADMIN_ACHATS", "AUDITEUR") },
      ],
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
        <BarreHaut aTraiter={aTraiter} />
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
