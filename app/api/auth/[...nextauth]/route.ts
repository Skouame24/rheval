// ============================================================
// app/api/auth/[...nextauth]/route.ts
// Route Handler NextAuth — Intégration Microsoft Entra ID (Azure AD)
// Gère la connexion SSO et la récupération des jetons Microsoft Graph
// ============================================================

import NextAuth, { type NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";
import CredentialsProvider from "next-auth/providers/credentials";
import type { Role } from "@/types";
import { detectRoleFromPoste } from "@/lib/utils/roleDetector";
import { COMPTES_DEMO, compteDemo, modeDemoActif } from "@/lib/server/modeDemo";
import { appelerApi, type IdentitePortail } from "@/lib/server/jetonApi";

/**
 * Connexion de démonstration (comptes fictifs) : n'existe QUE si
 * AUTORISER_CONNEXION_DEMO=true et hors production. Voir lib/server/modeDemo.ts.
 */
const fournisseurDemo = modeDemoActif()
  ? [
      CredentialsProvider({
        id: "demo",
        name: "Démonstration",
        credentials: { compte: { label: "Compte", type: "text" } },
        async authorize(credentials) {
          if (!modeDemoActif()) return null;
          const c = compteDemo(credentials?.compte ?? "");
          if (!c) return null;
          return { id: c.id, name: `${c.prenom} ${c.nom}`, email: c.email, image: null };
        },
      }),
    ]
  : [];

/** Enrichit le token avec les données Graph API (jobTitle, mobilePhone, department, manager) */
async function fetchGraphProfile(accessToken: string): Promise<{
  jobTitle?: string;
  mobilePhone?: string;
  department?: string;
  manager?: {
    id: string;
    displayName: string;
    mail?: string;
    jobTitle?: string;
  } | null;
} | null> {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=jobTitle,mobilePhone,department,displayName,mail", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const profile = res.ok ? await res.json() : {};

    // Récupération automatique du Manager hiérarchique N+1 depuis Microsoft Graph
    let manager = null;
    try {
      const resManager = await fetch("https://graph.microsoft.com/v1.0/me/manager?$select=id,displayName,mail,jobTitle", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const mgrStatus = resManager.status;
      const mgrData = await resManager.json().catch(() => null);
      console.log(`[NextAuth Graph API] Appel /me/manager (status ${mgrStatus}) :`, mgrData);
      if (resManager.ok && mgrData) {
        manager = mgrData;
      }
    } catch (err) {
      console.error("[NextAuth Graph API] Erreur fetch /me/manager :", err);
    }

    return {
      ...profile,
      manager,
    };
  } catch (e) {
    console.error("[NextAuth Graph API] Erreur fetchGraphProfile :", e);
    return null;
  }
}

type PersonneMicrosoft = { id: string; nom: string; email: string; poste?: string; departement?: string };

const CHAMPS_PERSONNE = "id,displayName,mail,userPrincipalName,jobTitle,department";

function versPersonne(r: Record<string, unknown> | null | undefined): PersonneMicrosoft | null {
  const email = (r?.mail || r?.userPrincipalName) as string | undefined;
  if (!r?.id || !email) return null;
  return {
    id: String(r.id),
    nom: String(r.displayName || email),
    email,
    poste: (r.jobTitle as string) || undefined,
    departement: (r.department as string) || undefined,
  };
}

/**
 * Chaîne des managers de l'utilisateur connecté : [N+1, N+2, …] (au plus 10 niveaux).
 * 1er essai : une seule requête ($expand manager sur tous les niveaux) ;
 * repli : on remonte manager par manager. Renvoie [] si Microsoft refuse.
 */
async function lireChaineManagers(accessToken: string): Promise<PersonneMicrosoft[]> {
  const entetes = { Authorization: `Bearer ${accessToken}` };
  try {
    const res = await fetch(
      `https://graph.microsoft.com/v1.0/me?$select=id&$expand=manager($levels=max;$select=${CHAMPS_PERSONNE})`,
      { headers: { ...entetes, ConsistencyLevel: "eventual" } },
    );
    if (res.ok) {
      const chaine: PersonneMicrosoft[] = [];
      let noeud = (await res.json())?.manager;
      while (noeud && chaine.length < 10) {
        const p = versPersonne(noeud);
        if (!p) break;
        chaine.push(p);
        noeud = noeud.manager;
      }
      if (chaine.length > 0) return chaine;
    } else {
      console.warn(`[NextAuth Graph API] Chaîne de managers ($expand) indisponible (status ${res.status}), repli niveau par niveau`);
    }

    const chaine: PersonneMicrosoft[] = [];
    let url = `https://graph.microsoft.com/v1.0/me/manager?$select=${CHAMPS_PERSONNE}`;
    while (chaine.length < 10) {
      const r = await fetch(url, { headers: entetes });
      if (!r.ok) break; // 404 = sommet de l'organigramme ; 403 = droits insuffisants
      const p = versPersonne(await r.json());
      if (!p || chaine.some((x) => x.id === p.id)) break;
      chaine.push(p);
      url = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(p.id)}/manager?$select=${CHAMPS_PERSONNE}`;
    }
    return chaine;
  } catch (e) {
    console.error("[NextAuth Graph API] Lecture de la chaîne de managers impossible :", e);
    return [];
  }
}

/**
 * Collaborateurs directs (Microsoft 365 /me/directReports, permission User.ReadBasic.All déjà accordée)
 * envoyés à l'API par CE serveur (canal "serveur"). Ne bloque jamais la connexion.
 */
async function synchroniserEquipeMicrosoft(accessToken: string, identite: IdentitePortail): Promise<void> {
  try {
    const collaborateurs: Array<{ id: string; nom: string; email: string; poste?: string; departement?: string }> = [];
    let url: string | null =
      "https://graph.microsoft.com/v1.0/me/directReports?$select=id,displayName,mail,userPrincipalName,jobTitle,department&$top=100";
    for (let page = 0; url && page < 5; page++) {
      const res: Response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!res.ok) {
        // On continue : la chaîne des managers doit être enregistrée même sans équipe
        console.warn(`[NextAuth Graph API] /me/directReports indisponible (status ${res.status})`);
        break;
      }
      const data = await res.json();
      for (const r of data.value ?? []) {
        if (r["@odata.type"] && r["@odata.type"] !== "#microsoft.graph.user") continue;
        const email = r.mail || r.userPrincipalName;
        if (!r.id || !email) continue;
        collaborateurs.push({ id: r.id, nom: r.displayName || email, email, poste: r.jobTitle || undefined, departement: r.department || undefined });
      }
      url = data["@odata.nextLink"] ?? null;
    }
    const chaine = await lireChaineManagers(accessToken);
    if (collaborateurs.length === 0 && chaine.length === 0) return;

    const res = await appelerApi({ ...identite, canal: "serveur" }, "/auth/sync-equipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collaborateurs, chaine }),
    });
    const bilan = await res.json().catch(() => null);
    console.log(`[NextAuth] Équipe Microsoft synchronisée (status ${res.status}) :`, bilan);
  } catch (e) {
    console.error("[NextAuth] Synchronisation de l'équipe impossible :", e);
  }
}

const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID || "f351e4f4-6b70-462e-9c80-eea701265f0d",
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET || "",
      tenantId: process.env.AZURE_AD_TENANT_ID || "4a824101-74e2-4eca-8f3a-dac68503d06f",
      authorization: {
        params: {
          prompt: "select_account",
          scope: "openid profile email User.Read User.ReadBasic.All",
        },
      },
      profile(profile) {
        // Microsoft Entra ID renvoie le mail dans 'email', 'preferred_username' ou 'upn'
        const email = profile.email || profile.preferred_username || profile.upn || "";
        const name =
          profile.name ||
          `${profile.given_name || ""} ${profile.family_name || ""}`.trim() ||
          email.split("@")[0] ||
          "Collaborateur";

        return {
          id: profile.oid || profile.sub || "ms-user",
          name: name,
          email: email,
          image: null,
        };
      },
    }),
    ...fournisseurDemo,
  ],
  callbacks: {
    async jwt({ token, user, account, profile }: any) {
      // Session de démonstration : profil fictif, aucun appel à Microsoft Graph
      if (token.demo || account?.provider === "demo") {
        if (!modeDemoActif()) return {};
        if (user) {
          const c = COMPTES_DEMO.find((x) => x.id === user.id);
          if (!c) return {};
          const m = c.managerCle ? compteDemo(c.managerCle) : undefined;
          token.demo = true;
          token.oid = c.id;
          token.name = `${c.prenom} ${c.nom}`;
          token.email = c.email;
          token.role = c.role;
          token.jobTitle = c.poste;
          token.department = c.departement;
          token.mobilePhone = c.telephone;
          token.manager = m
            ? { id: m.id, displayName: `${m.prenom} ${m.nom}`, mail: m.email, jobTitle: m.poste }
            : null;
        }
        return token;
      }

      // 1. Sauvegarde des tokens de connexion OAuth
      if (account) {
        token.accessToken = account.access_token;
        token.idToken = account.id_token;
      }
      if (user) {
        token.oid = user.id;
        token.name = user.name;
        token.email = user.email;
      }
      if (profile) {
        token.oid = profile.oid || profile.sub || token.oid;
        token.email = profile.email || profile.preferred_username || profile.upn || token.email;
        token.name = profile.name || token.name;
        // jobTitle & department depuis le profil si dispo (souvent absent du token ID)
        token.jobTitle = profile.jobTitle || token.jobTitle;
        token.department = profile.department || token.department;

        // Résolution automatique du rôle d'après les App Roles Azure ou l'email
        const emailLower = (token.email || "").toLowerCase();
        const azureRoles: string[] = profile.roles || [];
        let role: Role = "SALARIE";

        if (azureRoles.includes("RHEVAL.Admin") || azureRoles.includes("Admin") || emailLower.includes("admin")) {
          role = "ADMIN";
        } else if (azureRoles.includes("RHEVAL.DRH") || azureRoles.includes("DRH") || emailLower.includes("drh")) {
          role = "DRH";
        } else if (azureRoles.includes("RHEVAL.RH") || azureRoles.includes("RH") || emailLower.includes("rh")) {
          role = "RH";
        } else if (azureRoles.includes("RHEVAL.N2") || azureRoles.includes("N2") || emailLower.includes("n2")) {
          role = "N2";
        } else if (azureRoles.includes("RHEVAL.N1") || azureRoles.includes("N1") || emailLower.includes("n1")) {
          role = "N1";
        } else {
          role = "SALARIE";
        }

        token.role = role;
      }

      // 2. Appel Graph API pour récupérer jobTitle, mobilePhone et Manager
      const tokenToUse = account?.access_token || token.accessToken;
      if (tokenToUse) {
        if (!token.jobTitle || !token.manager) {
          const graphData = await fetchGraphProfile(tokenToUse);
          if (graphData) {
            token.jobTitle = graphData.jobTitle || token.jobTitle;
            token.mobilePhone = graphData.mobilePhone || token.mobilePhone;
            token.department = graphData.department || token.department;
            token.manager = graphData.manager || token.manager;
          }
        }

        // Si aucun rôle Azure spécifique n'est assigné, détection fine par l'intitulé de poste
        const azureRoles: string[] = profile?.roles || [];
        if (azureRoles.length === 0 || token.role === "SALARIE") {
          const detected = detectRoleFromPoste(token.jobTitle, token.email);
          token.role = detected.role;
        }

        // 3. À la connexion : l'équipe du responsable (Microsoft 365) est enregistrée en base,
        //    pour qu'il la voie sans attendre que chaque collaborateur se connecte.
        if (account?.access_token && token.oid) {
          await synchroniserEquipeMicrosoft(account.access_token, {
            sub: token.oid,
            email: token.email,
            name: token.name,
            role: token.role,
          });
        }
      }

      return token;
    },
    async session({ session, token }: any) {
      if (session) {
        if (!session.user) {
          session.user = {} as any;
        }
        session.user.id = token.oid || token.id || token.sub || session.user.id;
        session.user.name = token.name || session.user.name;
        session.user.email = token.email || session.user.email;
        session.user.role = token.role || session.user.role || "SALARIE";
        session.user.jobTitle = token.jobTitle || "";
        session.user.mobilePhone = token.mobilePhone || "";
        session.user.department = token.department || "Direction Générale";
        session.user.manager = token.manager || null;
        // Session de démonstration : seulement si le serveur est réellement en mode démo
        session.user.demo = token.demo === true && modeDemoActif();
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
