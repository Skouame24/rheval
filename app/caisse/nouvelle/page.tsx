"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { caisseApi, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { JUSTIFICATIF_OBLIGATOIRE, montantEnLettres } from "@/features/caisse/utils";
import { IconeBillets, IconeFacture, IconeRemboursement } from "@/features/caisse/components/Icones";
import { Rouet } from "@/features/caisse/components/Elements";

/* ─────────────────────────────────────────────────────────────────────────────
   Nouvelle demande de caisse.
   À gauche : quatre questions simples, dans l'ordre. À droite : la pièce de caisse
   qui se remplit pendant la saisie, les personnes qui vont valider, et ce qu'il
   manque avant de pouvoir envoyer.
   ───────────────────────────────────────────────────────────────────────────── */

const ORANGE = "#F0822A";

const TYPES: { type: TypeCaisse; titre: string; texte: string; Icone: typeof IconeFacture }[] = [
  { type: "DEPENSE", titre: "Payer une facture", texte: "Un fournisseur ou un prestataire est à régler par la caisse.", Icone: IconeFacture },
  { type: "AVANCE", titre: "Recevoir une avance", texte: "Vous avez besoin d’argent avant une dépense ou un déplacement.", Icone: IconeBillets },
  { type: "REMBOURSEMENT", titre: "Me faire rembourser", texte: "Vous avez déjà payé une dépense professionnelle de votre poche.", Icone: IconeRemboursement },
];

const NOM_PIECE: Record<TypeCaisse, string> = {
  DEPENSE: "Dépense de caisse",
  AVANCE: "Avance de caisse",
  REMBOURSEMENT: "Remboursement de frais",
};

const QUESTION_MONTANT: Record<TypeCaisse, string> = {
  DEPENSE: "Quel est le montant de la facture ?",
  AVANCE: "De combien avez-vous besoin ?",
  REMBOURSEMENT: "Combien avez-vous payé ?",
};

const QUESTION_MOTIF: Record<TypeCaisse, { titre: string; aide: string; exemple: string }> = {
  DEPENSE: {
    titre: "Qu’est-ce qu’on paie, et pourquoi ?",
    aide: "Le fournisseur, ce qui a été acheté, et à quoi cela sert.",
    exemple: "Ex. Achat de fournitures de bureau chez … pour le service RH",
  },
  AVANCE: {
    titre: "À quoi va servir cet argent ?",
    aide: "La mission ou l’achat prévu, le lieu et la date.",
    exemple: "Ex. Frais de déplacement pour la mission à … du 12 au 14 décembre",
  },
  REMBOURSEMENT: {
    titre: "Qu’avez-vous payé, quand, et pour quel motif ?",
    aide: "Ce que vous avez payé, la date, et le lien avec votre travail.",
    exemple: "Ex. Taxi aller-retour chez le client … le 3 décembre",
  },
};

const FORMATS = ["application/pdf", "image/jpeg", "image/png"];
const MOTIF_MIN = 5;

const grouper = (chiffres: string) => chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const tailleLisible = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`);
const initiales = (nom: string | null | undefined) =>
  (nom ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]!.toUpperCase())
    .join("");

export default function NouvelleDemandeCaissePage() {
  return (
    <React.Suspense fallback={null}>
      <NouvelleDemandeCaisse />
    </React.Suspense>
  );
}

function NouvelleDemandeCaisse() {
  const router = useRouter();
  const { profil } = useCaisse();
  const depart = useSearchParams().get("type");
  const [type, setType] = useState<TypeCaisse>(depart === "AVANCE" || depart === "REMBOURSEMENT" ? depart : "DEPENSE");
  const [chiffres, setChiffres] = useState("");
  const [motif, setMotif] = useState("");
  // Une facture se paie le plus souvent à un fournisseur ; une avance, à soi-même
  const [pourAutrui, setPourAutrui] = useState(depart !== "AVANCE" && depart !== "REMBOURSEMENT");
  const [beneficiaire, setBeneficiaire] = useState("");
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [survol, setSurvol] = useState(false);
  const [envoi, setEnvoi] = useState<null | "brouillon" | "envoi">(null);
  const [progression, setProgression] = useState("");
  const refMontant = useRef<HTMLInputElement>(null);
  const refMotif = useRef<HTMLTextAreaElement>(null);
  const refBeneficiaire = useRef<HTMLInputElement>(null);
  const refDepot = useRef<HTMLInputElement>(null);
  const refQuestions = useRef<(HTMLLIElement | null)[]>([]);

  const choisirType = (t: TypeCaisse) => {
    setType(t);
    setPourAutrui(t === "DEPENSE");
    router.replace(`/caisse/nouvelle?type=${t}`, { scroll: false });
  };

  const montant = Number(chiffres || "0");
  const montantOk = montant > 0;
  const motifOk = motif.trim().length >= MOTIF_MIN;
  const justificatifObligatoire = JUSTIFICATIF_OBLIGATOIRE.includes(type);
  const justificatifOk = !justificatifObligatoire || fichiers.length > 0;
  const remboursement = type === "REMBOURSEMENT";
  const beneficiaireOk = remboursement || !pourAutrui || beneficiaire.trim().length >= 2;
  const nomBeneficiaire = remboursement || !pourAutrui ? profil?.nom ?? "Vous" : beneficiaire.trim();

  const manque = [
    !montantOk && "le montant",
    !motifOk && "le motif",
    !beneficiaireOk && "le nom du bénéficiaire",
    !justificatifOk && (remboursement ? "le reçu" : "la facture"),
  ].filter(Boolean) as string[];
  const pret = manque.length === 0;

  // ── Une question à la fois ──
  // « Suivant » replie la question en une ligne résumée, et la suivante se déplie en douceur.
  // `ouverte` = la question dépliée ; null = la première qui reste à remplir (ou aucune si tout est prêt).
  const valides = [montantOk, motifOk, beneficiaireOk, justificatifOk];
  const [validees, setValidees] = useState<boolean[]>([false, false, false, false]);
  const [ouverte, setOuverte] = useState<number | null>(0);
  const aTraiter = (v: boolean[], apres = -1) => {
    for (let j = apres + 1; j < 4; j++) if (!(v[j] && valides[j])) return j;
    for (let j = 0; j <= apres; j++) if (!(v[j] && valides[j])) return j;
    return -1;
  };
  const active = ouverte ?? aTraiter(validees);
  const etat = (i: number): EtatQuestion => (i === active ? "actif" : validees[i] && valides[i] ? "fait" : "avenir");
  const nbFaites = validees.filter((v, i) => v && valides[i]).length;

  // Après le dépliage, amène la question à l'écran et y place le curseur
  const amener = (i: number) => {
    const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      const ligne = refQuestions.current[i];
      const champ = [refMontant.current, refMotif.current, pourAutrui && !remboursement ? refBeneficiaire.current : null, refDepot.current][i];
      (champ ?? ligne)?.focus({ preventScroll: true });
      ligne?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "center" });
    }, doux ? 420 : 0);
  };
  const suivant = (i: number) => {
    if (!valides[i]) return;
    const v = validees.map((x, j) => (j === i ? true : x));
    setValidees(v);
    const n = aTraiter(v, i);
    setOuverte(n === -1 ? null : n);
    if (n !== -1) amener(n);
  };
  const modifier = (i: number) => {
    setOuverte(i);
    amener(i);
  };

  const ajouterFichiers = (liste: FileList | File[] | null) => {
    if (!liste) return;
    const ok: File[] = [];
    for (const f of Array.from(liste)) {
      if (!FORMATS.includes(f.type)) toast.attention(`« ${f.name} » : seuls les PDF, JPG et PNG sont acceptés.`);
      else if (f.size > 5 * 1024 * 1024) toast.attention(`« ${f.name} » dépasse 5 Mo.`);
      else ok.push(f);
    }
    setFichiers((a) => [...a, ...ok].slice(0, 10));
  };

  const enregistrer = async (soumettre: boolean) => {
    if (!montantOk || !motifOk || !beneficiaireOk) return toast.attention(`Il manque ${manque.join(", ")}.`);
    if (soumettre && !pret) return toast.attention(`Il manque ${manque.join(", ")}.`);
    setEnvoi(soumettre ? "envoi" : "brouillon");
    setProgression("Création de la demande…");
    let id: string | null = null;
    try {
      const d = await caisseApi.creer({
        type,
        montant: String(montant),
        motif: motif.trim(),
        beneficiaire: !remboursement && pourAutrui ? beneficiaire.trim() : undefined,
      });
      id = d.id;
      for (const [i, f] of fichiers.entries()) {
        setProgression(fichiers.length > 1 ? `Envoi des fichiers (${i + 1}/${fichiers.length})…` : "Envoi du fichier…");
        await caisseApi.joindre(d.id, f);
      }
      if (soumettre) {
        setProgression("Transmission pour validation…");
        await caisseApi.soumettre(d.id);
        toast.succes(`Demande ${d.reference} envoyée. Vous serez prévenu à chaque validation.`);
      } else {
        toast.succes(`Brouillon ${d.reference} enregistré.`);
      }
      signalerMajCaisse();
      router.push(`/caisse/demandes/${d.id}`);
    } catch (e) {
      toast.depuisErreur(e, "La demande n'a pas pu être enregistrée.");
      if (id) router.push(`/caisse/demandes/${id}`);
    } finally {
      setEnvoi(null);
      setProgression("");
    }
  };

  const qMotif = QUESTION_MOTIF[type];

  return (
    <div className="max-w-6xl pb-24 lg:pb-0">
      {/* En-tête */}
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Nouvelle demande de caisse</h1>
        <p className="text-sm text-slate-500 mt-1">Répondez aux questions : la pièce de caisse se remplit <span className="hidden lg:inline">à droite </span><span className="lg:hidden">en bas </span>au fur et à mesure.</p>
      </header>

      {/* Choix du type */}
      <div role="radiogroup" aria-label="Type de demande" className="grid sm:grid-cols-3 gap-3 mb-8">
        {TYPES.map(({ type: t, titre, texte, Icone }) => {
          const actif = t === type;
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={actif}
              onClick={() => choisirType(t)}
              className={`group relative text-left p-4 border-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#F0822A] ${
                actif ? "border-[#F0822A] bg-[#FFF6EE] shadow-[0_6px_0_-2px_rgba(240,130,42,0.35)]" : "border-slate-200 bg-white hover:border-slate-400"
              }`}
            >
              <span className="flex items-start gap-3 pr-6">
                <span className={`w-10 h-10 shrink-0 flex items-center justify-center ${actif ? "bg-[#F0822A] text-white" : "bg-slate-100 text-slate-600 group-hover:bg-slate-200"}`}>
                  <Icone taille={20} />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-slate-900">{titre}</span>
                  <span className="block text-xs text-slate-600 mt-0.5 leading-snug">{texte}</span>
                </span>
              </span>
              <span
                aria-hidden
                className={`absolute top-3 right-3 w-5 h-5 flex items-center justify-center text-[11px] font-bold ${actif ? "bg-[#F0822A] text-white" : "border border-slate-300 text-transparent"}`}
              >
                ✓
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
        {/* ── Les questions, une à la fois ── */}
        <div>
          <div className="flex items-center gap-3 mb-5" aria-live="polite">
            <span className="text-xs font-bold text-slate-500 whitespace-nowrap">{active === -1 ? "Tout est rempli" : `Question ${active + 1} sur 4`}</span>
            <span className="flex-1 h-1 bg-slate-200 overflow-hidden">
              <span className="block h-full bg-[#F0822A] transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${(nbFaites / 4) * 100}%` }} />
            </span>
          </div>

          <ol>
            <Question
              index={0}
              refLigne={(el) => { refQuestions.current[0] = el; }}
              etat={etat(0)}
              titre={QUESTION_MONTANT[type]}
              resume={`${grouper(chiffres)} FCFA`}
              valide={montantOk}
              onSuivant={() => suivant(0)}
              onModifier={() => modifier(0)}
            >
              <label className="block">
                <span className="sr-only">Montant en francs CFA</span>
                <span className="flex items-stretch bg-white border-2 border-slate-200 focus-within:border-[#F0822A] transition-colors">
                  <input
                    ref={refMontant}
                    autoFocus
                    className="flex-1 min-w-0 px-4 py-3 text-3xl font-extrabold text-slate-900 tabular-nums placeholder:text-slate-300 placeholder:font-bold focus:outline-none bg-transparent"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0"
                    value={grouper(chiffres)}
                    onChange={(e) => setChiffres(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); suivant(0); } }}
                  />
                  <span className="px-4 flex items-center text-sm font-bold text-slate-500 bg-slate-50 border-l border-slate-200">FCFA</span>
                </span>
              </label>
              <p className="text-sm text-slate-500 mt-2 min-h-5">
                {montantOk ? <>Soit <span className="text-slate-800 font-semibold">{montantEnLettres(montant)} francs CFA</span></> : "En chiffres, sans centimes."}
              </p>
            </Question>

            <Question
              index={1}
              refLigne={(el) => { refQuestions.current[1] = el; }}
              etat={etat(1)}
              titre={qMotif.titre}
              aide={qMotif.aide}
              resume={motif.trim()}
              valide={motifOk}
              raccourci="Ctrl + Entrée"
              onSuivant={() => suivant(1)}
              onModifier={() => modifier(1)}
            >
              <textarea
                ref={refMotif}
                className="w-full min-h-28 bg-white border-2 border-slate-200 px-4 py-3 text-[15px] leading-relaxed focus:outline-none focus:border-[#F0822A] transition-colors placeholder:text-slate-400"
                placeholder={qMotif.exemple}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); suivant(1); } }}
                maxLength={1000}
              />
              <p className="text-xs text-slate-400 mt-1 text-right tabular-nums">{motif.length} / 1000</p>
            </Question>

            <Question
              index={2}
              refLigne={(el) => { refQuestions.current[2] = el; }}
              etat={etat(2)}
              titre={remboursement ? "Qui est remboursé ?" : "Qui reçoit l’argent ?"}
              resume={nomBeneficiaire || "—"}
              valide={beneficiaireOk}
              onSuivant={() => suivant(2)}
              onModifier={() => modifier(2)}
            >
              {remboursement ? (
                <Personne nom={profil?.nom ?? "Vous"} detail="Vous : le remboursement est versé à la personne qui a payé." />
              ) : (
                <div className="flex flex-col gap-2">
                  <div role="radiogroup" aria-label="Qui reçoit l’argent" className="grid sm:grid-cols-2 gap-2">
                    <Option actif={!pourAutrui} onClick={() => setPourAutrui(false)} titre="Moi" texte={profil?.nom ?? "Vous"} />
                    <Option
                      actif={pourAutrui}
                      onClick={() => { setPourAutrui(true); window.setTimeout(() => refBeneficiaire.current?.focus(), 50); }}
                      titre="Une autre personne"
                      texte={type === "DEPENSE" ? "Le fournisseur, un prestataire…" : "Un collègue, un chauffeur…"}
                    />
                  </div>
                  <Repli ouvert={pourAutrui}>
                    <input
                      ref={refBeneficiaire}
                      className="w-full bg-white border-2 border-slate-200 px-4 py-2.5 text-[15px] focus:outline-none focus:border-[#F0822A] transition-colors"
                      placeholder="Nom de la personne ou de l’entreprise"
                      value={beneficiaire}
                      onChange={(e) => setBeneficiaire(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); suivant(2); } }}
                      maxLength={200}
                    />
                  </Repli>
                </div>
              )}
            </Question>

            <Question
              index={3}
              dernier
              refLigne={(el) => { refQuestions.current[3] = el; }}
              etat={etat(3)}
              optionnel={!justificatifObligatoire}
              titre={justificatifObligatoire ? (remboursement ? "Ajoutez le reçu ou la facture" : "Ajoutez la facture") : "Un document à joindre ?"}
              aide={justificatifObligatoire ? "Obligatoire : la demande ne peut pas partir sans." : "Devis, ordre de mission…"}
              resume={fichiers.length === 0 ? "Aucun document" : fichiers.length === 1 ? fichiers[0]!.name : `${fichiers.length} fichiers`}
              valide={justificatifOk}
              libelleSuivant={fichiers.length === 0 && !justificatifObligatoire ? "Continuer sans document" : "Terminer"}
              onSuivant={() => suivant(3)}
              onModifier={() => modifier(3)}
            >
              <label
                onDragOver={(e) => { e.preventDefault(); setSurvol(true); }}
                onDragLeave={() => setSurvol(false)}
                onDrop={(e) => { e.preventDefault(); setSurvol(false); ajouterFichiers(e.dataTransfer.files); }}
                className={`flex flex-col items-center justify-center gap-1 px-4 py-7 text-center cursor-pointer border-2 border-dashed transition-colors focus-within:ring-2 focus-within:ring-[#F0822A] ${
                  survol ? "border-[#F0822A] bg-[#FFF6EE]" : "border-slate-300 bg-white hover:border-slate-500"
                }`}
              >
                <span className="w-10 h-10 flex items-center justify-center bg-slate-100 text-slate-600 mb-1">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></svg>
                </span>
                <span className="text-sm font-bold text-slate-800">Glissez le fichier ici, ou cliquez pour le choisir</span>
                <span className="text-xs text-slate-500">PDF, JPG ou PNG, 5 Mo maximum. Sur téléphone, vous pouvez prendre une photo.</span>
                <input ref={refDepot} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => { ajouterFichiers(e.target.files); e.target.value = ""; }} />
              </label>
              {fichiers.length > 0 && (
                <ul className="mt-3 grid sm:grid-cols-2 gap-2">
                  {fichiers.map((f, i) => (
                    <Vignette key={`${f.name}-${f.size}-${i}`} fichier={f} retirer={() => setFichiers((a) => a.filter((_, j) => j !== i))} />
                  ))}
                </ul>
              )}
            </Question>
          </ol>

          {/* Tout est rempli : l'envoi apparaît à la place de la question suivante */}
          <Repli ouvert={active === -1 && pret}>
            <div className="ml-[3.25rem] bg-white border-2 border-emerald-200 p-5">
              <p className="font-bold text-slate-900 flex items-center gap-2">
                <span className="w-6 h-6 bg-emerald-600 text-white flex items-center justify-center text-xs">✓</span>
                Tout est prêt
              </p>
              <p className="text-sm text-slate-600 mt-1">Vérifiez la pièce, puis envoyez votre demande pour validation.</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <BoutonsEnvoi pret={pret} envoi={envoi} progression={progression} enregistrer={enregistrer} enLigne />
              </div>
            </div>
          </Repli>
        </div>

        {/* ── La pièce en direct, et juste dessous : envoyer ── */}
        <aside className="lg:sticky lg:top-4 flex flex-col">
          <ApercuPiece type={type} montant={montant} motif={motif.trim()} demandeur={profil?.nom ?? "Vous"} beneficiaire={nomBeneficiaire || "—"} pieces={fichiers.length} />

          <div className="bg-white border border-slate-200 border-t-0 px-5 pt-3 pb-5 -mt-px">
            <div className="hidden lg:flex flex-col gap-2">
              <BoutonsEnvoi pret={pret} envoi={envoi} progression={progression} enregistrer={enregistrer} />
            </div>
            <p className={`text-sm lg:mt-3 ${pret ? "text-emerald-700 font-semibold" : "text-slate-600"}`} aria-live="polite">
              {pret ? "Tout est prêt, vous pouvez envoyer." : <>Il manque : <span className="font-semibold text-slate-900">{manque.join(", ")}</span>.</>}
            </p>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Validation : {[profil?.superieur?.nom, "Trésorerie", "DFC", "DG"].filter(Boolean).join(" → ")}. Vous êtes prévenu à chaque étape.
            </p>
          </div>
        </aside>
      </div>

      {/* Barre d'envoi fixe sur mobile et tablette */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-4 py-3 flex gap-2 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)]">
        <BoutonsEnvoi pret={pret} envoi={envoi} progression={progression} enregistrer={enregistrer} enLigne />
      </div>
    </div>
  );
}

/* ── Dépliage en douceur (hauteur + fondu), sans hauteur fixe ── */
function Repli({ ouvert, children }: { ouvert: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={!ouvert}
      inert={!ouvert}
      className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
        ouvert ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      {/* la marge intérieure évite de rogner l'anneau de focus des champs */}
      <div className="min-h-0 overflow-hidden -m-1 p-1">{children}</div>
    </div>
  );
}

/* ── Une question : dépliée quand c'est son tour, repliée en une ligne une fois répondue ── */
type EtatQuestion = "fait" | "actif" | "avenir";

function Question({
  index,
  titre,
  aide,
  etat,
  resume,
  valide,
  optionnel,
  dernier,
  raccourci = "Entrée",
  libelleSuivant = "Suivant",
  onSuivant,
  onModifier,
  refLigne,
  children,
}: {
  index: number;
  titre: string;
  aide?: string;
  etat: EtatQuestion;
  resume: string;
  valide: boolean;
  optionnel?: boolean;
  dernier?: boolean;
  raccourci?: string;
  libelleSuivant?: string;
  onSuivant: () => void;
  onModifier: () => void;
  refLigne?: React.Ref<HTMLLIElement>;
  children: React.ReactNode;
}) {
  const fait = etat === "fait";
  const actif = etat === "actif";
  return (
    <li ref={refLigne} tabIndex={-1} className="focus:outline-none">
      <Repli ouvert={etat !== "avenir"}>
        <div className={`relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-4 ${actif ? "pb-8" : "pb-5"} transition-[padding] duration-500`}>
          {!dernier && (
            <span aria-hidden className={`absolute left-[1.06rem] top-10 bottom-1 w-0.5 overflow-hidden transition-opacity duration-300 ${fait ? "opacity-100" : "opacity-0"}`}>
              <span className={`absolute inset-0 bg-[#F0822A] origin-top transition-transform duration-500 ease-out motion-reduce:transition-none ${fait ? "scale-y-100" : "scale-y-0"}`} />
            </span>
          )}
          <span
            aria-hidden
            key={etat /* rejoue l'animation à chaque changement d'état */}
            className={`relative z-10 w-9 h-9 flex items-center justify-center text-sm font-extrabold transition-colors duration-300 ${
              fait
                ? "bg-[#F0822A] text-white motion-safe:animate-[caisse-pop_420ms_cubic-bezier(.2,.9,.3,1.3)]"
                : "bg-white border-2 border-[#F0822A] text-[#C25E00] motion-safe:animate-[caisse-halo_1.8s_ease-out_600ms_infinite]"
            }`}
          >
            {fait ? "✓" : index + 1}
          </span>

          <div className="min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className={`font-bold leading-tight pt-1.5 transition-all duration-300 ${actif ? "text-lg text-slate-900" : "text-sm text-slate-500"}`}>
                  {titre}
                  {optionnel && actif && <span className="ml-2 text-xs font-semibold text-slate-400 align-middle">facultatif</span>}
                </h2>
                {/* Réponse, une fois la question repliée */}
                <Repli ouvert={fait}>
                  <p className="font-bold text-slate-900 truncate">{resume}</p>
                </Repli>
              </div>
              {fait && (
                <button
                  type="button"
                  onClick={onModifier}
                  className="shrink-0 mt-1 text-xs font-bold text-[#C25E00] px-2 py-1 hover:bg-orange-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A]"
                >
                  Modifier
                </button>
              )}
            </div>

            <Repli ouvert={actif}>
              {aide && <p className="text-sm text-slate-500 mt-0.5">{aide}</p>}
              <div className="mt-3">{children}</div>
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <button
                  type="button"
                  disabled={!valide}
                  onClick={onSuivant}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
                >
                  {libelleSuivant}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M5 12l7 7 7-7" /></svg>
                </button>
                {valide && <span className="text-xs text-slate-400">ou appuyez sur {raccourci}</span>}
              </div>
            </Repli>
          </div>
        </div>
      </Repli>
    </li>
  );
}

function Option({ actif, onClick, titre, texte }: { actif: boolean; onClick: () => void; titre: string; texte: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={actif}
      onClick={onClick}
      className={`flex items-center gap-3 text-left px-4 py-3 border-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F0822A] ${
        actif ? "border-[#F0822A] bg-[#FFF6EE]" : "border-slate-200 bg-white hover:border-slate-400"
      }`}
    >
      <span className={`w-4 h-4 shrink-0 border-2 flex items-center justify-center ${actif ? "border-[#F0822A]" : "border-slate-300"}`}>
        {actif && <span className="w-2 h-2 bg-[#F0822A]" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-slate-900">{titre}</span>
        <span className="block text-xs text-slate-500 truncate">{texte}</span>
      </span>
    </button>
  );
}

function Personne({ nom, detail }: { nom: string; detail: string }) {
  return (
    <div className="flex items-center gap-3 bg-white border-2 border-slate-200 px-4 py-3">
      <span className="w-9 h-9 shrink-0 bg-slate-900 text-white text-xs font-bold flex items-center justify-center">{initiales(nom)}</span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-slate-900">{nom}</span>
        <span className="block text-xs text-slate-500">{detail}</span>
      </span>
    </div>
  );
}

function Vignette({ fichier, retirer }: { fichier: File; retirer: () => void }) {
  const image = fichier.type.startsWith("image/");
  const url = useMemo(() => (image ? URL.createObjectURL(fichier) : null), [fichier, image]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <li className="flex items-center gap-3 bg-white border border-slate-200 p-2">
      <span className="w-12 h-12 shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-[10px] font-extrabold text-white bg-red-600 px-1.5 py-0.5">PDF</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-900 truncate">{fichier.name}</span>
        <span className="block text-xs text-slate-500">{tailleLisible(fichier.size)}</span>
      </span>
      <button type="button" onClick={retirer} className="text-xs font-bold text-slate-500 hover:text-red-600 px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500" aria-label={`Retirer ${fichier.name}`}>
        Retirer
      </button>
    </li>
  );
}

/* ── La pièce de caisse, telle qu'elle sera éditée, remplie en direct ── */
function ApercuPiece({ type, montant, motif, demandeur, beneficiaire, pieces }: { type: TypeCaisse; montant: number; motif: string; demandeur: string; beneficiaire: string; pieces: number }) {
  const aujourdhui = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
  const bordDecoupe = "radial-gradient(circle at 8px 100%, transparent 6px, #000 6.5px)";
  return (
    <div className="drop-shadow-[0_14px_22px_rgba(15,23,42,0.16)]">
      <div className="bg-white" style={{ WebkitMaskImage: bordDecoupe, WebkitMaskSize: "16px 100%", maskImage: bordDecoupe, maskSize: "16px 100%" }}>
        <div className="h-1.5" style={{ background: ORANGE }} />
        <div className="px-5 pt-4 pb-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold tracking-wide text-slate-900">AGILLY</p>
              <p className="text-base font-extrabold text-slate-900 leading-tight mt-0.5">Pièce de caisse</p>
              <p className="text-xs text-slate-500">{NOM_PIECE[type]}</p>
            </div>
            <span className="text-[10px] font-bold text-[#C25E00] border border-[#F0822A] px-1.5 py-0.5 whitespace-nowrap">Brouillon</span>
          </div>

          <div className="mt-4 py-3 border-y border-dashed border-slate-300">
            <p className={`text-3xl font-extrabold tabular-nums leading-none ${montant > 0 ? "text-slate-900" : "text-slate-300"}`}>
              {grouper(String(montant))} <span className="text-base font-bold text-slate-500">FCFA</span>
            </p>
            <p className="text-xs text-slate-500 mt-1.5 leading-snug min-h-4">{montant > 0 ? `${montantEnLettres(montant)} francs CFA` : "Le montant s’affiche ici"}</p>
          </div>

          <dl className="mt-3 text-sm grid grid-cols-[6.5rem_minmax(0,1fr)] gap-y-1.5">
            <dt className="text-slate-500">Demandeur</dt>
            <dd className="font-semibold text-slate-900 truncate">{demandeur}</dd>
            <dt className="text-slate-500">{type === "REMBOURSEMENT" ? "Remboursé à" : "Bénéficiaire"}</dt>
            <dd className="font-semibold text-slate-900 truncate">{beneficiaire}</dd>
            <dt className="text-slate-500">Motif</dt>
            <dd className={`line-clamp-3 break-words ${motif ? "text-slate-900" : "text-slate-300"}`}>{motif || "Le motif s’affiche ici"}</dd>
            <dt className="text-slate-500">Justificatifs</dt>
            <dd className="text-slate-900">{pieces === 0 ? <span className="text-slate-400">Aucun</span> : `${pieces} fichier${pieces > 1 ? "s" : ""}`}</dd>
            <dt className="text-slate-500">Date</dt>
            <dd className="text-slate-900">{aujourdhui}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

function BoutonsEnvoi({
  pret,
  envoi,
  progression,
  enregistrer,
  enLigne,
}: {
  pret: boolean;
  envoi: null | "brouillon" | "envoi";
  progression: string;
  enregistrer: (soumettre: boolean) => void;
  enLigne?: boolean;
}) {
  return (
    <>
      <button
        type="button"
        disabled={!pret || envoi !== null}
        aria-busy={envoi === "envoi" || undefined}
        onClick={() => enregistrer(true)}
        className={`${enLigne ? "flex-1 min-w-0" : "w-full"} inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#F0822A] hover:bg-[#D96F1D] disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#F0822A] ${
          envoi === "envoi" ? "cursor-progress" : "disabled:bg-slate-300"
        }`}
      >
        {envoi === "envoi" && <Rouet />}
        <span className="truncate">{envoi === "envoi" ? progression : "Envoyer ma demande"}</span>
      </button>
      <button
        type="button"
        disabled={envoi !== null}
        aria-busy={envoi === "brouillon" || undefined}
        onClick={() => enregistrer(false)}
        className={`${enLigne ? "" : "w-full"} inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400`}
      >
        {envoi === "brouillon" && <Rouet />}
        {envoi === "brouillon" ? "Enregistrement…" : enLigne ? "Brouillon" : "Enregistrer en brouillon"}
      </button>
    </>
  );
}
