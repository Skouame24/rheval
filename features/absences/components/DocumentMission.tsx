// ============================================================
// features/absences/components/DocumentMission.tsx
// Documents officiels Agilly, au format des modèles Word (octobre 2026) :
//  - Ordre de mission (« MISSION ORDER »), en français ou en anglais
//  - Commande d'intervention (6 rubriques, signatures, mentions légales)
// Format A4, imprimable ou exportable en PDF depuis le navigateur.
// ============================================================

"use client";

import { useState } from "react";
import Image from "next/image";
import type { DemandeRHItem } from "@/types/absences.types";

/** Coordonnées reprises des modèles officiels Agilly */
export const ADRESSE_ENTETE = ["22 rue des Carrossiers", "Treichville – Zone 3", "Abidjan", "Côte d’Ivoire"];
export const MENTIONS_LEGALES =
  "22 rue des Carrossiers, Zone 3 Treichville, Abidjan — SARL au capital de 1 000 000 FCFA — RCCM CI-ABJ-2018-B-13515";

type Langue = "FR" | "EN";

const LIBELLES: Record<Langue, Record<string, string>> = {
  FR: {
    titre: "ORDRE DE MISSION N°",
    dg: "LE DIRECTEUR GÉNÉRAL",
    ordonne: "Ordonne à",
    mission: "De se rendre en mission",
    objet: "Objet de la mission",
    transport: "Moyen de transport",
    depart: "Date de départ",
    retour: "Date de retour",
    signature: "Le Directeur Général",
  },
  EN: {
    titre: "MISSION ORDER N°",
    dg: "THE GENERAL MANAGER",
    ordonne: "Instructs",
    mission: "To go on a mission",
    objet: "Purpose of assignment",
    transport: "Means of transport",
    depart: "Departure date",
    retour: "Return date",
    signature: "The General Manager",
  },
};

const dateFr = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "");
const dateEn = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" }) : "";
const dateIso = (iso?: string) => (iso ? iso.split("T")[0] : "");

/** Le formulaire ajoute au motif un résumé technique entre crochets : le document n'en garde que le texte saisi */
const objetLisible = (motif: string) => motif.split(" [ORDRE DE MISSION")[0].trim();

/** Date d'émission : celle de l'édition du titre si elle a eu lieu, sinon aujourd'hui */
const dateEmission = (d: DemandeRHItem) =>
  d.statut === "PERMISSION_EDITEE" || d.statut === "ARCHIVEE" ? d.dateDerniereAction : new Date().toISOString();

/** Impression : seul le document sort sur la feuille A4 (ni la page, ni les boutons) */
export const STYLE_IMPRESSION = `
@media print {
  @page { size: A4; margin: 16mm; }
  body * { visibility: hidden !important; }
  .zone-impression, .zone-impression * { visibility: visible !important; }
  .zone-impression { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: none !important; }
  .sans-impression { display: none !important; }
}`;

function EnteteAgilly() {
  return (
    <div className="flex items-start justify-between pb-4 border-b border-slate-300">
      <Image src="/logo.png" alt="Agilly — Services Managés, Cloud & Cyber Sécurité" width={150} height={104} priority />
      <p className="text-[11px] leading-5 text-slate-600 text-right">
        {ADRESSE_ENTETE.map((l) => (
          <span key={l} className="block">{l}</span>
        ))}
      </p>
    </div>
  );
}

// ── ORDRE DE MISSION ─────────────────────────────────────────
export function OrdreDeMission({ demande }: { demande: DemandeRHItem }) {
  const [langue, setLangue] = useState<Langue>("FR");
  const L = LIBELLES[langue];
  const missionne =
    demande.ordreDonneANom || `${demande.demandeur.prenom} ${demande.demandeur.nom}`.trim();
  const numero = demande.numeroTitre || demande.codeReference;
  const emission = dateEmission(demande);
  const lignes: Array<[string, string]> = [
    [L.ordonne, missionne.toUpperCase()],
    [L.mission, (demande.destination || "").toUpperCase()],
    [L.objet, objetLisible(demande.motif).toUpperCase()],
    [L.transport, (demande.moyenTransport || "").toUpperCase()],
    [L.depart, langue === "FR" ? dateFr(demande.dateDebut) : dateIso(demande.dateDebut)],
    [L.retour, langue === "FR" ? dateFr(demande.dateFin) : dateIso(demande.dateFin)],
  ];

  return (
    <div className="flex flex-col gap-3">
      <style>{STYLE_IMPRESSION}</style>
      <div className="sans-impression flex items-center gap-2 text-xs">
        <span className="font-semibold text-slate-600">Langue du document :</span>
        {(["FR", "EN"] as Langue[]).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLangue(l)}
            className={`px-2.5 py-1 border font-bold ${langue === l ? "bg-[#F0822A] text-white border-[#F0822A]" : "bg-white text-slate-700 border-slate-300"}`}
          >
            {l === "FR" ? "Français" : "English"}
          </button>
        ))}
      </div>

      <div className="zone-impression bg-white border border-slate-200 shadow-sm p-10 text-slate-900 font-serif" style={{ minHeight: "1000px" }}>
        <EnteteAgilly />

        <h1 className="mt-10 text-center text-2xl font-bold tracking-wide">
          {L.titre} {numero}
        </h1>
        <p className="mt-8 text-right font-bold uppercase">{L.dg}</p>

        <dl className="mt-10 flex flex-col gap-6 text-[15px]">
          {lignes.map(([libelle, valeur]) => (
            <div key={libelle} className="grid grid-cols-[230px_1fr] gap-4 items-baseline">
              <dt className="font-bold">{libelle} :</dt>
              <dd className="m-0 border-b border-dotted border-slate-400 pb-1 font-semibold">{valeur || "—"}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-16 text-right">
          Abidjan, {langue === "FR" ? `le ${dateFr(emission)}` : dateEn(emission)}
        </p>
        <p className="mt-10 text-right font-bold">{L.signature}</p>
        <div className="h-24" />
      </div>
    </div>
  );
}

// ── COMMANDE D'INTERVENTION ──────────────────────────────────
function Rubrique({ numero, titre, children }: { numero: string; titre: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="font-bold underline text-[15px]">
        {numero} - {titre}
      </h2>
      <div className="mt-2 text-[14px] leading-6">{children}</div>
    </section>
  );
}

export function CommandeIntervention({ demande }: { demande: DemandeRHItem }) {
  const emission = dateEmission(demande);
  const jours = demande.nombreJoursOuvres;
  const tarif = demande.tarifInterventionJour;
  const intervenants =
    demande.equipeIntervention && demande.equipeIntervention.length > 0
      ? demande.equipeIntervention.map((m) => `${m.nom}${m.poste ? `, ${m.poste}` : ""}`)
      : [`${demande.demandeur.prenom} ${demande.demandeur.nom}, ${demande.demandeur.poste}`];
  const modalite = demande.modaliteIntervention || "SUR_SITE";

  return (
    <div className="zone-impression bg-white border border-slate-200 shadow-sm p-10 text-slate-900 font-serif flex flex-col" style={{ minHeight: "1100px" }}>
      <style>{STYLE_IMPRESSION}</style>
      <EnteteAgilly />

      <h1 className="mt-8 text-center text-2xl font-bold">Commande d’intervention</h1>
      <p className="mt-4 text-[14px]">Date : {dateFr(emission)}</p>
      <p className="text-[13px] text-slate-600">Référence : {demande.numeroTitre || demande.codeReference}</p>

      <Rubrique numero="1" titre="Description de la Prestation (et le cas échéant spécification du Livrable)">
        {demande.intituleIntervention && <p className="font-bold">{demande.intituleIntervention}</p>}
        <p className="whitespace-pre-line">{demande.motif}</p>
        {demande.clientProjet && (
          <p className="mt-2">
            <span className="font-semibold">Client :</span> {demande.clientProjet}
            {demande.destination ? ` — ${demande.destination}` : ""}
          </p>
        )}
      </Rubrique>

      <Rubrique numero="2" titre="Date de début et durée de la Prestation">
        <p>
          <span className="underline">Prestation à distance</span> :{" "}
          {modalite === "DISTANCE" ? `${jours} jour(s)` : modalite === "MIXTE" ? "voir ci-dessous" : "—"}
        </p>
        <p>
          <span className="underline">Prestation sur site</span> :{" "}
          {modalite === "SUR_SITE" ? `${jours} jour(s)` : modalite === "MIXTE" ? "voir ci-dessous" : "—"}
        </p>
        <p className="mt-1">
          Intervention du {dateFr(demande.dateDebut)} au {dateFr(demande.dateFin)}
          {modalite === "MIXTE" ? `, à distance et sur site (${jours} jour(s) au total)` : ""}.
        </p>
      </Rubrique>

      <Rubrique numero="3" titre="Conditions financières de la Prestation">
        <p>
          Tarif contractuel : <span className="font-semibold">{tarif ? tarif.toLocaleString("fr-FR") : "—"} FCFA / jour</span>
        </p>
      </Rubrique>

      <Rubrique numero="4" titre="Intervenants du Prestataire">
        {intervenants.map((i) => (
          <p key={i}>{i}.</p>
        ))}
      </Rubrique>

      <Rubrique numero="5" titre="Conditions particulières">
        <p>{demande.conditionsParticulieres || "Néant"}</p>
      </Rubrique>

      <Rubrique numero="6" titre="Contrat de rattachement">
        <p>{demande.contratRattachement || "Néant"}</p>
      </Rubrique>

      <p className="mt-8 text-[14px]">Fait à Abidjan, le {dateFr(emission)} ;</p>

      <div className="mt-6 grid grid-cols-2 gap-10 text-[14px]">
        <div className="flex flex-col gap-2">
          <p className="font-semibold">Pour Agilly</p>
          <p>Nom : ..............................................</p>
          <p>Fonction : Directeur Général</p>
          <p>Signature :</p>
          <div className="h-20" />
        </div>
        <div className="flex flex-col gap-2">
          <p className="font-semibold">Pour le client{demande.clientProjet ? ` (${demande.clientProjet})` : ""}</p>
          <p>Nom : ..............................................</p>
          <p>Fonction : ........................................</p>
          <p>Signature :</p>
          <div className="h-20" />
        </div>
      </div>

      <p className="mt-auto pt-6 border-t border-slate-300 text-center text-[10px] text-slate-500 font-sans">{MENTIONS_LEGALES}</p>
    </div>
  );
}

/** Le bon document selon le type de demande, ou null si ce n'est ni une mission ni une intervention */
export function estDocumentMission(d: DemandeRHItem): boolean {
  return d.typeDemande === "MISSION_DEPLACEMENT" || d.typeDemande === "INTERVENTION_TERRAIN";
}

export function DocumentMission({ demande }: { demande: DemandeRHItem }) {
  if (demande.typeDemande === "INTERVENTION_TERRAIN") return <CommandeIntervention demande={demande} />;
  if (demande.typeDemande === "MISSION_DEPLACEMENT") return <OrdreDeMission demande={demande} />;
  return null;
}
