// ============================================================
// features/achats/components/Actions.tsx
// Ce que la personne connectée peut faire sur la demande. Les actions
// affichées sont celles que l'API autorise (`actions`) ; l'API revérifie tout.
// ============================================================

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { achatsApi, type DetailDemandeAchat, type LigneBudgetaire } from "@/lib/api/achats.api";
import { toast } from "@/lib/ui/toast";
import { confirmer, demanderMotif } from "@/lib/ui/confirmer";
import { Bouton } from "@/features/caisse/components/Elements";
import { LIBELLE_ROLE, aujourdhuiIso, fcfa, formaterSaisieMontant } from "../libelles";
import { CLASSE_CHAMP, Champ } from "./Elements";

type Rafraichir = () => Promise<void>;
const MOTIF_MIN = 10;

const ETAPE_DECISION: Record<string, { role: string; qui: string }> = {
  EN_VALIDATION_N1: { role: "N1", qui: "responsable" },
  EN_VALIDATION_RH: { role: "RH", qui: LIBELLE_ROLE.RH },
  EN_VALIDATION_DG: { role: "DG", qui: LIBELLE_ROLE.DG },
};

function Panneau({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.18)]">
      <div className="px-5 py-4 bg-slate-900 text-white">
        <h2 className="flex items-center gap-2.5 text-[15px] font-bold">
          <span className="w-2 h-2 shrink-0 bg-[#F0822A]" aria-hidden />
          {titre}
        </h2>
      </div>
      <div className="p-5 flex flex-col gap-4">
        {aide && <p className="text-[13px] text-slate-600 leading-relaxed">{aide}</p>}
        {children}
      </div>
    </section>
  );
}

/** Valider / renvoyer / rejeter : N+1, RH, Direction générale */
function Decision({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const etape = ETAPE_DECISION[d.statut];
  const pour = d.beneficiaireNom ?? d.demandeurNom ?? "le collaborateur";
  const valider = () =>
    confirmer({
      titre: "Valider ce besoin ?",
      points: [
        `Le besoin de ${pour} est confirmé à votre niveau.`,
        "La demande passe à l'étape suivante ; la personne en est informée.",
      ],
      libelleConfirmer: "Valider le besoin",
      action: async () => {
        await achatsApi.decider(d.id, "VALIDE");
        toast.succes("Besoin validé. La demande passe à l'étape suivante.");
        await rafraichir();
      },
    });
  const renvoyer = () =>
    demanderMotif({
      titre: "Renvoyer pour correction",
      message: `${d.demandeurNom ?? "La personne"} pourra corriger puis renvoyer la demande. Le circuit reprendra depuis le début.`,
      libelle: "Ce qu'il faut corriger",
      min: MOTIF_MIN,
      libelleConfirmer: "Renvoyer la demande",
      action: async (motif) => {
        await achatsApi.decider(d.id, "RETOUR", motif);
        toast.succes("Demande renvoyée pour correction.");
        await rafraichir();
      },
    });
  const rejeter = () =>
    demanderMotif({
      titre: "Rejeter la demande ?",
      message: "Le rejet est définitif : la demande est close. Pour une simple correction, renvoyez-la plutôt.",
      libelle: "Motif du rejet",
      min: MOTIF_MIN,
      ton: "danger",
      libelleConfirmer: "Rejeter définitivement",
      action: async (motif) => {
        await achatsApi.decider(d.id, "REJET", motif);
        toast.succes("Demande rejetée.");
        await rafraichir();
      },
    });
  return (
    <Panneau
      titre={etape?.role === "RH" ? "Ce matériel correspond-il au poste ?" : etape?.role === "DG" ? "Donnez-vous votre accord ?" : "Ce besoin est-il justifié ?"}
      aide={
        etape?.role === "DG"
          ? `Le montant dépasse le seuil fixé par la direction. Le budget a déjà été validé par la Finance.`
          : `${pour} demande ce matériel. Confirmez si le besoin est réel. Vous n'avez pas à juger le prix : le service Achats s'en charge ensuite.`
      }
    >
      <div className="flex flex-wrap gap-2">
        <Bouton onClick={() => void valider()}>Valider le besoin</Bouton>
        <Bouton variante="secondaire" onClick={() => void renvoyer()}>
          Renvoyer pour correction
        </Bouton>
        <Bouton variante="danger" onClick={() => void rejeter()}>
          Rejeter
        </Bouton>
      </div>
    </Panneau>
  );
}

/** Service Achats : saisir le prix réel avec le devis */
function Chiffrage({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const [montant, setMontant] = useState("");
  const [fournisseur, setFournisseur] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [alternative, setAlternative] = useState(false);
  const [devis, setDevis] = useState<File[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer() {
    const brut = montant.replace(/\s/g, "");
    if (!brut || Number(brut) <= 0) return setErreur("Indiquez le montant TTC du devis retenu.");
    if (fournisseur.trim().length < 2) return setErreur("Indiquez le fournisseur retenu.");
    if (devis.length === 0) return setErreur("Joignez au moins un devis (PDF ou image).");
    if (alternative && commentaire.trim().length < MOTIF_MIN) return setErreur("Expliquez l'alternative proposée dans le commentaire.");
    setErreur(null);
    await confirmer({
      titre: "Envoyer le chiffrage à la Finance ?",
      points: [`Montant retenu : ${fcfa(Number(brut))}`, `Fournisseur : ${fournisseur.trim()}`, `${devis.length} devis joint${devis.length > 1 ? "s" : ""}`, "La Finance valide ensuite le budget sur ce montant."],
      libelleConfirmer: "Envoyer à la Finance",
      action: async () => {
        await achatsApi.chiffrer(d.id, { montant: brut, fournisseur: fournisseur.trim(), commentaire: commentaire.trim(), alternative }, devis);
        toast.succes("Chiffrage envoyé à la Finance.");
        await rafraichir();
      },
    });
  }

  return (
    <Panneau titre="À chiffrer" aide="Consultez les fournisseurs, retenez le meilleur devis et saisissez le montant réel TTC.">
      {d.motifEnCours && d.statut === "EN_CHIFFRAGE" && (
        <p className="text-sm bg-amber-50 border border-amber-300 p-3 text-amber-900">
          Prix à revoir, demandé par {d.motifEnCours.par ?? "la Finance"} : « {d.motifEnCours.motif} »
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Champ libelle="Montant TTC (FCFA)" requis>
          <input className={CLASSE_CHAMP} inputMode="numeric" value={montant} onChange={(e) => setMontant(formaterSaisieMontant(e.target.value))} placeholder="0" />
        </Champ>
        <Champ libelle="Fournisseur retenu" requis>
          <input className={CLASSE_CHAMP} value={fournisseur} maxLength={200} onChange={(e) => setFournisseur(e.target.value)} />
        </Champ>
      </div>
      <Champ libelle="Devis" requis aide="PDF ou image, 5 fichiers au plus.">
        <input
          type="file"
          multiple
          accept="application/pdf,image/png,image/jpeg"
          className="text-sm file:mr-3 file:px-3 file:py-1.5 file:border file:border-slate-300 file:bg-white file:font-bold file:text-slate-700"
          onChange={(e) => setDevis(Array.from(e.target.files ?? []).slice(0, 5))}
        />
      </Champ>
      <label className="flex gap-2 items-start text-sm">
        <input type="checkbox" className="mt-1 accent-[#F0822A]" checked={alternative} onChange={(e) => setAlternative(e.target.checked)} />
        <span>Je propose un article différent de celui demandé (équivalent moins cher, modèle disponible…).</span>
      </label>
      <Champ libelle="Commentaire" aide={alternative ? "Obligatoire : décrivez l'alternative." : "Facultatif."}>
        <textarea className={`${CLASSE_CHAMP} min-h-16`} value={commentaire} maxLength={1000} onChange={(e) => setCommentaire(e.target.value)} />
      </Champ>
      {erreur && <p role="alert" className="text-sm text-red-700 font-semibold">{erreur}</p>}
      <div>
        <Bouton onClick={() => void envoyer()}>Envoyer le chiffrage</Bouton>
      </div>
    </Panneau>
  );
}

/** Finance : valider le budget et engager sur une ligne */
function Finance({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const [lignes, setLignes] = useState<LigneBudgetaire[] | null>(null);
  const [ligneId, setLigneId] = useState("");
  const montant = d.chiffrage?.montantTtc ?? 0;

  useEffect(() => {
    let actif = true;
    achatsApi
      .lignesBudgetaires()
      .then((l) => {
        if (!actif) return;
        const actives = l.filter((x) => x.actif);
        setLignes(actives);
        const proposee = actives.find((x) => x.departement && x.departement === d.departement && x.disponible >= montant) ?? actives.find((x) => x.disponible >= montant);
        if (proposee) setLigneId(proposee.id);
      })
      .catch((e) => toast.depuisErreur(e, "Impossible de charger les lignes budgétaires."));
    return () => {
      actif = false;
    };
  }, [d.departement, montant]);

  const ligne = lignes?.find((l) => l.id === ligneId);
  const insuffisant = !!ligne && ligne.disponible < montant;

  const engager = () =>
    ligne &&
    confirmer({
      titre: "Valider le budget et engager la dépense ?",
      points: [`${fcfa(montant)} engagés sur ${ligne.code} — ${ligne.libelle}`, `Reste disponible après engagement : ${fcfa(ligne.disponible - montant)}`, "Le service Achats peut ensuite émettre le bon de commande."],
      attestation: "J'atteste que cette dépense est couverte par le budget de l'exercice.",
      libelleConfirmer: "Engager la dépense",
      action: async () => {
        await achatsApi.deciderFinance(d.id, { decision: "VALIDE", ligneId: ligne.id });
        toast.succes(`Budget validé : ${fcfa(montant)} engagés sur ${ligne.code}.`);
        await rafraichir();
      },
    });
  const renvoyer = async (cible: "ACHATS" | "DEMANDEUR") => {
    await demanderMotif({
      titre: cible === "ACHATS" ? "Renvoyer le prix au service Achats" : "Renvoyer le besoin au demandeur",
      message:
        cible === "ACHATS"
          ? "Le service Achats recherche un autre devis ou une alternative. Le besoin reste validé."
          : "Le demandeur revoit son besoin ; la demande repartira chez son responsable.",
      libelle: "Ce qu'il faut revoir",
      min: MOTIF_MIN,
      libelleConfirmer: "Renvoyer",
      action: async (motif) => {
        await achatsApi.deciderFinance(d.id, { decision: "RETOUR", cibleRetour: cible, motif });
        toast.succes(cible === "ACHATS" ? "Prix renvoyé au service Achats." : "Besoin renvoyé au demandeur.");
        await rafraichir();
      },
    });
  };
  const rejeter = () =>
    demanderMotif({
      titre: "Rejeter la demande ?",
      message: "Le rejet est définitif : la demande est close.",
      libelle: "Motif du rejet",
      min: MOTIF_MIN,
      ton: "danger",
      libelleConfirmer: "Rejeter définitivement",
      action: async (motif) => {
        await achatsApi.deciderFinance(d.id, { decision: "REJET", motif });
        toast.succes("Demande rejetée.");
        await rafraichir();
      },
    });

  return (
    <Panneau titre="Validation du budget" aide={`Montant réel retenu par le service Achats : ${fcfa(montant)}. Choisissez la ligne budgétaire à engager.`}>
      {lignes === null ? (
        <p className="text-sm text-slate-500">Chargement des lignes budgétaires…</p>
      ) : lignes.length === 0 ? (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 p-3">
          Aucune ligne budgétaire active pour l&apos;exercice. Créez-en une dans <Link href="/achats/finance" className="font-bold underline">Finance</Link>.
        </p>
      ) : (
        <Champ libelle="Ligne budgétaire" requis>
          <select className={CLASSE_CHAMP} value={ligneId} onChange={(e) => setLigneId(e.target.value)}>
            <option value="">Choisir…</option>
            {lignes.map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} — {l.libelle} (disponible : {fcfa(l.disponible)})
              </option>
            ))}
          </select>
        </Champ>
      )}
      {insuffisant && <p className="text-sm text-red-700 font-semibold">Budget insuffisant sur cette ligne : il manque {fcfa(montant - (ligne?.disponible ?? 0))}.</p>}
      <div className="flex flex-wrap gap-2">
        <Bouton disabled={!ligne || insuffisant} onClick={() => void engager()}>
          Valider et engager
        </Bouton>
        <Bouton variante="secondaire" onClick={() => void renvoyer("ACHATS")}>
          Prix à revoir (Achats)
        </Bouton>
        <Bouton variante="secondaire" onClick={() => void renvoyer("DEMANDEUR")}>
          Besoin à revoir (demandeur)
        </Bouton>
        <Bouton variante="danger" onClick={() => void rejeter()}>
          Rejeter
        </Bouton>
      </div>
    </Panneau>
  );
}

/** Service Achats après validation du budget : bon de commande */
function Commande({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const montant = d.chiffrage?.montantTtc ?? 0;
  const emettre = () =>
    confirmer({
      titre: "Émettre le bon de commande ?",
      points: [`Fournisseur : ${d.chiffrage?.fournisseurRetenu ?? "—"}`, `Montant : ${fcfa(montant)} (montant engagé par la Finance)`, "Un numéro de bon de commande est attribué ; il ne peut pas être annulé ici."],
      attestation: "J'ai vérifié le fournisseur et le montant avec le devis retenu.",
      libelleConfirmer: "Émettre le bon de commande",
      action: async () => {
        const r = await achatsApi.emettreBc(d.id);
        toast.succes(`Bon de commande ${r.numero} émis.`);
        await rafraichir();
      },
    });
  const revoir = () =>
    demanderMotif({
      titre: "Revoir le chiffrage ?",
      message: "L'engagement budgétaire est libéré ; la Finance devra valider à nouveau le nouveau montant.",
      libelle: "Pourquoi le prix change",
      min: MOTIF_MIN,
      libelleConfirmer: "Revoir le chiffrage",
      action: async (motif) => {
        await achatsApi.revoirChiffrage(d.id, motif);
        toast.succes("Chiffrage rouvert : saisissez le nouveau prix.");
        await rafraichir();
      },
    });
  return (
    <Panneau titre="À commander" aide="Le budget est validé et engagé. Émettez le bon de commande au fournisseur retenu.">
      <div className="flex flex-wrap gap-2">
        <Bouton onClick={() => void emettre()}>Émettre le bon de commande</Bouton>
        <Bouton variante="secondaire" onClick={() => void revoir()}>
          Le prix a changé
        </Bouton>
      </div>
    </Panneau>
  );
}

/** Service Achats : réception et contrôle de la livraison */
function Reception({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const [date, setDate] = useState(aujourdhuiIso());
  const [conformite, setConformite] = useState<"CONFORME" | "NON_CONFORME" | "PARTIELLE">("CONFORME");
  const [commentaire, setCommentaire] = useState("");
  const [bl, setBl] = useState<File | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    if (!bl) return setErreur("Joignez le bon de livraison.");
    if (conformite !== "CONFORME" && commentaire.trim().length < 5) return setErreur("Décrivez ce qui ne va pas dans la livraison.");
    setErreur(null);
    await confirmer({
      titre: conformite === "CONFORME" ? "Enregistrer la réception conforme ?" : "Enregistrer une livraison non conforme ?",
      points:
        conformite === "CONFORME"
          ? ["Le matériel est marqué comme reçu.", "Vous pourrez ensuite le remettre à la personne."]
          : ["La demande reste « Commandée » en attendant une livraison conforme.", "Le fournisseur doit être relancé."],
      libelleConfirmer: "Enregistrer la réception",
      action: async () => {
        await achatsApi.receptionner(d.id, { dateReception: date, conformite, commentaire: commentaire.trim() }, bl);
        toast.succes(conformite === "CONFORME" ? "Réception enregistrée." : "Livraison non conforme enregistrée.");
        await rafraichir();
      },
    });
  }

  return (
    <Panneau titre="À réceptionner" aide={`Bon de commande ${d.bonCommande?.numero ?? ""} : contrôlez la livraison avec le bon de livraison.`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Champ libelle="Date de réception" requis>
          <input type="date" max={aujourdhuiIso()} className={CLASSE_CHAMP} value={date} onChange={(e) => setDate(e.target.value)} />
        </Champ>
        <Champ libelle="La livraison est-elle conforme ?" requis>
          <select className={CLASSE_CHAMP} value={conformite} onChange={(e) => setConformite(e.target.value as typeof conformite)}>
            <option value="CONFORME">Oui, conforme</option>
            <option value="PARTIELLE">Partielle (il manque des articles)</option>
            <option value="NON_CONFORME">Non conforme</option>
          </select>
        </Champ>
      </div>
      <Champ libelle="Bon de livraison" requis>
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          className="text-sm file:mr-3 file:px-3 file:py-1.5 file:border file:border-slate-300 file:bg-white file:font-bold file:text-slate-700"
          onChange={(e) => setBl(e.target.files?.[0] ?? null)}
        />
      </Champ>
      <Champ libelle="Commentaire" aide={conformite === "CONFORME" ? "Facultatif." : "Obligatoire : ce qui manque ou ne va pas."}>
        <textarea className={`${CLASSE_CHAMP} min-h-16`} value={commentaire} maxLength={1000} onChange={(e) => setCommentaire(e.target.value)} />
      </Champ>
      {erreur && <p role="alert" className="text-sm text-red-700 font-semibold">{erreur}</p>}
      <div>
        <Bouton onClick={() => void enregistrer()}>Enregistrer la réception</Bouton>
      </div>
    </Panneau>
  );
}

/** Service Achats : remise du matériel à la personne */
function Remise({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const [date, setDate] = useState(aujourdhuiIso());
  const pour = d.beneficiaireNom ?? d.demandeurNom ?? "la personne";
  const remettre = () =>
    confirmer({
      titre: `Confirmer la remise à ${pour} ?`,
      points: ["La demande est close.", `${pour} est informé(e) de la remise.`],
      libelleConfirmer: "Confirmer la remise",
      action: async () => {
        await achatsApi.remettre(d.id, date);
        toast.succes(`Matériel remis à ${pour}. Demande close.`);
        await rafraichir();
      },
    });
  return (
    <Panneau titre="À remettre" aide={`Le matériel est reçu. Remettez-le à ${pour}.`}>
      <Champ libelle="Date de remise" requis>
        <input type="date" max={aujourdhuiIso()} className={`${CLASSE_CHAMP} max-w-xs`} value={date} onChange={(e) => setDate(e.target.value)} />
      </Champ>
      <div>
        <Bouton onClick={() => void remettre()}>Confirmer la remise</Bouton>
      </div>
    </Panneau>
  );
}

/** Demandeur : brouillon ou demande renvoyée */
function Demandeur({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const router = useRouter();
  const peut = (a: string) => d.actions.includes(a as never);
  const envoyer = () =>
    confirmer({
      titre: `Envoyer votre demande à ${d.superieurNom ?? "votre responsable"} ?`,
      points: [`${d.superieurNom ?? "Votre responsable"} est prévenu et confirme votre besoin.`, "Vous ne pourrez plus la modifier, sauf si elle vous est renvoyée."],
      libelleConfirmer: "Envoyer ma demande",
      action: async () => {
        const r = await achatsApi.soumettre(d.id);
        toast.succes(`Demande ${r.numero} envoyée.`);
        await rafraichir();
      },
    });
  const annuler = () =>
    confirmer({
      titre: "Annuler cette demande ?",
      message: d.statut === "BROUILLON" ? "Le brouillon sera classé comme annulé." : "La demande sort du circuit et ne pourra pas être reprise.",
      ton: "danger",
      libelleConfirmer: "Annuler la demande",
      libelleAnnuler: "Garder la demande",
      action: async () => {
        await achatsApi.annuler(d.id);
        toast.succes("Demande annulée.");
        await rafraichir();
      },
    });
  if (!peut("modifier") && !peut("soumettre") && !peut("annuler")) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {peut("modifier") && (
        <Bouton variante={peut("soumettre") && d.statut === "BROUILLON" ? "secondaire" : "primaire"} onClick={() => router.push(`/achats/demandes/${d.id}/modifier`)}>
          {d.statut === "RETOURNEE" ? "Corriger la demande" : "Modifier"}
        </Bouton>
      )}
      {peut("soumettre") && d.statut === "BROUILLON" && <Bouton onClick={() => void envoyer()}>Envoyer ma demande</Bouton>}
      {peut("annuler") && (
        <Bouton variante="danger" onClick={() => void annuler()}>
          Annuler la demande
        </Bouton>
      )}
    </div>
  );
}

export function ActionsDemande({ d, rafraichir }: { d: DetailDemandeAchat; rafraichir: Rafraichir }) {
  const a = new Set(d.actions);
  return (
    <div className="flex flex-col gap-4">
      {a.has("decider") && <Decision d={d} rafraichir={rafraichir} />}
      {a.has("chiffrer") && <Chiffrage d={d} rafraichir={rafraichir} />}
      {a.has("deciderFinance") && <Finance d={d} rafraichir={rafraichir} />}
      {a.has("emettreBc") && <Commande d={d} rafraichir={rafraichir} />}
      {a.has("receptionner") && <Reception d={d} rafraichir={rafraichir} />}
      {a.has("remettre") && <Remise d={d} rafraichir={rafraichir} />}
      <Demandeur d={d} rafraichir={rafraichir} />
    </div>
  );
}
