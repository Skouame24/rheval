"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { caisseApi, type TypeCaisse } from "@/lib/api/caisse.api";
import { toast } from "@/lib/ui/toast";
import { signalerMajCaisse, useCaisse } from "@/features/caisse/CaisseContext";
import { JUSTIFICATIF_OBLIGATOIRE, montantEnLettres } from "@/features/caisse/utils";
import { IconeBillets, IconeFacture, IconeRemboursement } from "@/features/caisse/components/Icones";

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
    let id: string | null = null;
    try {
      const d = await caisseApi.creer({
        type,
        montant: String(montant),
        motif: motif.trim(),
        beneficiaire: !remboursement && pourAutrui ? beneficiaire.trim() : undefined,
      });
      id = d.id;
      for (const f of fichiers) await caisseApi.joindre(d.id, f);
      if (soumettre) {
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
        {/* ── Les questions ── */}
        <ol className="relative">
          <Question numero={1} fait={montantOk} titre={QUESTION_MONTANT[type]}>
            <label className="block">
              <span className="sr-only">Montant en francs CFA</span>
              <span className="flex items-stretch bg-white border-2 border-slate-200 focus-within:border-[#F0822A] transition-colors">
                <input
                  className="flex-1 min-w-0 px-4 py-3 text-3xl font-extrabold text-slate-900 tabular-nums placeholder:text-slate-300 placeholder:font-bold focus:outline-none bg-transparent"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={grouper(chiffres)}
                  onChange={(e) => setChiffres(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12))}
                />
                <span className="px-4 flex items-center text-sm font-bold text-slate-500 bg-slate-50 border-l border-slate-200">FCFA</span>
              </span>
            </label>
            <p className="text-sm text-slate-500 mt-2 min-h-5">
              {montantOk ? <>Soit <span className="text-slate-800 font-semibold">{montantEnLettres(montant)} francs CFA</span></> : "En chiffres, sans centimes."}
            </p>
          </Question>

          <Question numero={2} fait={motifOk} titre={qMotif.titre} aide={qMotif.aide}>
            <textarea
              className="w-full min-h-28 bg-white border-2 border-slate-200 px-4 py-3 text-[15px] leading-relaxed focus:outline-none focus:border-[#F0822A] transition-colors placeholder:text-slate-400"
              placeholder={qMotif.exemple}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              maxLength={1000}
            />
            <p className="text-xs text-slate-400 mt-1 text-right tabular-nums">{motif.length} / 1000</p>
          </Question>

          <Question numero={3} fait={beneficiaireOk} titre={remboursement ? "Qui est remboursé ?" : "Qui reçoit l’argent ?"}>
            {remboursement ? (
              <Personne nom={profil?.nom ?? "Vous"} detail="Vous : le remboursement est versé à la personne qui a payé." />
            ) : (
              <div className="flex flex-col gap-2">
                <div role="radiogroup" aria-label="Qui reçoit l’argent" className="grid sm:grid-cols-2 gap-2">
                  <Option actif={!pourAutrui} onClick={() => setPourAutrui(false)} titre="Moi" texte={profil?.nom ?? "Vous"} />
                  <Option actif={pourAutrui} onClick={() => setPourAutrui(true)} titre="Une autre personne" texte={type === "DEPENSE" ? "Le fournisseur, un prestataire…" : "Un collègue, un chauffeur…"} />
                </div>
                {pourAutrui && (
                  <input
                    className="w-full bg-white border-2 border-slate-200 px-4 py-2.5 text-[15px] focus:outline-none focus:border-[#F0822A] transition-colors"
                    placeholder="Nom de la personne ou de l’entreprise"
                    value={beneficiaire}
                    onChange={(e) => setBeneficiaire(e.target.value)}
                    maxLength={200}
                  />
                )}
              </div>
            )}
          </Question>

          <Question
            numero={4}
            dernier
            fait={fichiers.length > 0}
            optionnel={!justificatifObligatoire}
            titre={justificatifObligatoire ? (remboursement ? "Ajoutez le reçu ou la facture" : "Ajoutez la facture") : "Un document à joindre ?"}
            aide={justificatifObligatoire ? "Obligatoire : la demande ne peut pas partir sans." : "Devis, ordre de mission…"}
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
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => { ajouterFichiers(e.target.files); e.target.value = ""; }} />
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

        {/* ── La pièce en direct + qui valide + envoi ── */}
        <aside className="lg:sticky lg:top-4 flex flex-col gap-5">
          <ApercuPiece type={type} montant={montant} motif={motif.trim()} demandeur={profil?.nom ?? "Vous"} beneficiaire={nomBeneficiaire || "—"} pieces={fichiers.length} />

          <QuiValide superieur={profil?.superieur?.nom ?? null} type={type} />

          <div className="bg-white border border-slate-200 p-4">
            {pret ? (
              <p className="text-sm text-emerald-700 font-semibold flex items-center gap-2">
                <span className="w-5 h-5 bg-emerald-600 text-white flex items-center justify-center text-[11px]">✓</span>
                Tout est prêt, vous pouvez envoyer.
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                Pour envoyer, il manque : <span className="font-semibold text-slate-900">{manque.join(", ")}</span>.
              </p>
            )}
            <div className="hidden lg:flex flex-col gap-2 mt-4">
              <BoutonsEnvoi pret={pret} envoi={envoi} enregistrer={enregistrer} />
            </div>
          </div>
        </aside>
      </div>

      {/* Barre d'envoi fixe sur mobile et tablette */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-4 py-3 flex gap-2 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)]">
        <BoutonsEnvoi pret={pret} envoi={envoi} enregistrer={enregistrer} enLigne />
      </div>
    </div>
  );
}

/* ── Une question numérotée, reliée à la suivante par un trait ── */
function Question({
  numero,
  titre,
  aide,
  fait,
  optionnel,
  dernier,
  children,
}: {
  numero: number;
  titre: string;
  aide?: string;
  fait: boolean;
  optionnel?: boolean;
  dernier?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-4 pb-8">
      {!dernier && <span aria-hidden className={`absolute left-[1.06rem] top-10 bottom-1 w-0.5 transition-colors ${fait ? "bg-[#F0822A]" : "bg-slate-200"}`} />}
      <span
        aria-hidden
        className={`relative z-10 w-9 h-9 flex items-center justify-center text-sm font-extrabold transition-colors ${
          fait ? "bg-[#F0822A] text-white" : "bg-white border-2 border-slate-300 text-slate-500"
        }`}
      >
        {fait ? "✓" : numero}
      </span>
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-slate-900 leading-tight pt-1.5">
          {titre}
          {optionnel && <span className="ml-2 text-xs font-semibold text-slate-400 align-middle">facultatif</span>}
        </h2>
        {aide && <p className="text-sm text-slate-500 mt-0.5">{aide}</p>}
        <div className="mt-3">{children}</div>
      </div>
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
        <div className="px-5 pt-4 pb-8">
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
          <p className="text-[11px] text-slate-400 mt-3">Le numéro de pièce est attribué par la caisse une fois la demande accordée.</p>
        </div>
      </div>
    </div>
  );
}

/* ── Qui va valider, dans l'ordre du schéma de la DFC ── */
function QuiValide({ superieur, type }: { superieur: string | null; type: TypeCaisse }) {
  const etapes: { nom: string; role: string; sigle: string }[] = [
    ...(superieur ? [{ nom: superieur, role: "Votre supérieur hiérarchique", sigle: initiales(superieur) }] : []),
    { nom: "Trésorerie", role: "Vérifie la disponibilité des fonds", sigle: "TR" },
    { nom: "DFC", role: "Direction financière et comptable", sigle: "DFC" },
    { nom: "DG", role: "Direction générale", sigle: "DG" },
  ];
  return (
    <div className="bg-white border border-slate-200 p-4">
      <h3 className="text-sm font-bold text-slate-900">Qui va valider</h3>
      <p className="text-xs text-slate-500 mt-0.5">Dans cet ordre. Vous êtes prévenu à chaque étape ; si quelqu’un refuse, la demande vous revient.</p>
      {!superieur && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1.5 mt-2">Aucun supérieur n’est enregistré pour vous : la Trésorerie valide en premier.</p>}
      <ol className="mt-3 flex flex-col">
        {etapes.map((e, i) => (
          <li key={e.nom} className="relative flex items-center gap-3 pb-3 last:pb-0">
            {i < etapes.length - 1 && <span aria-hidden className="absolute left-[0.94rem] top-8 bottom-0 w-px bg-slate-200" />}
            <span className="relative z-10 w-8 h-8 shrink-0 bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center">{e.sigle}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-900 truncate">{e.nom}</span>
              <span className="block text-xs text-slate-500">{e.role}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-600 mt-3 pt-3 border-t border-slate-100">
        Ensuite : {type === "AVANCE" ? "le caissier" : "la comptabilité"} édite la pièce, l’argent est remis contre signature d’un bon, puis l’opération est comptabilisée.
      </p>
    </div>
  );
}

function BoutonsEnvoi({ pret, envoi, enregistrer, enLigne }: { pret: boolean; envoi: null | "brouillon" | "envoi"; enregistrer: (soumettre: boolean) => void; enLigne?: boolean }) {
  return (
    <>
      <button
        type="button"
        disabled={!pret || envoi !== null}
        onClick={() => enregistrer(true)}
        className={`${enLigne ? "flex-1" : "w-full"} px-5 py-3 text-sm font-bold text-white bg-[#F0822A] hover:bg-[#D96F1D] disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#F0822A]`}
      >
        {envoi === "envoi" ? "Envoi en cours…" : "Envoyer ma demande"}
      </button>
      <button
        type="button"
        disabled={envoi !== null}
        onClick={() => enregistrer(false)}
        className={`${enLigne ? "" : "w-full"} px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400`}
      >
        {envoi === "brouillon" ? "Enregistrement…" : enLigne ? "Brouillon" : "Enregistrer en brouillon"}
      </button>
    </>
  );
}
