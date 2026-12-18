export interface CampoDato {
  slot: string;
  label: string;
  placeholder: string;
}

export interface Sezione {
  id: string;
  sezione: string;
  sezioneLabel: string;
  titolo: string;
  quandoUsarla: string;
  struttura: string;
  stiliAdatti: string[];
  microInterazioni: string[];
  cosaEvitare: string;
  campiDati: CampoDato[];
  files: { html: string; css: string; js: string | null };
}

export interface StyleDna {
  id: string;
  nome: string;
  descrizione: string;
  settoriIdeali: string[];
  motionDefault: string;
  tokens: Record<string, string>;
  contrastiWcag: {
    minimo: number;
    conformeAA: boolean;
    coppie: Record<string, number>;
  };
}

export interface Tecnica {
  id: string;
  numero: number;
  titolo: string;
  categoria: string;
  autore: string;
  fonteUrl: string;
  data: string;
  cosaMostra: string | null;
  percheFunziona: string | null;
  quandoUsarla: string | null;
  quandoEvitarla: string | null;
  compatibilita: {
    benessereZen: string | null;
    dontMindTheGap: string | null;
  };
  codiceFile: string | null;
  hasCodiceInline: boolean;
}

export type BoardView = "sezioni" | "tecniche" | "dna" | "craft" | "signature";
export type StageMode = "anteprima" | "codice" | "scheda";
export type CodeTab = "html" | "css" | "js" | "bundle";
export type ViewportId = "320" | "430" | "desktop";
export type MotionId = "snappy" | "morbido" | "fermo";
export type BoardTheme = "scuro" | "chiaro";

export const CATEGORIE_SEZIONE: { id: string; label: string }[] = [
  { id: "tutte", label: "Tutte" },
  { id: "hero", label: "Hero" },
  { id: "trust", label: "Trust" },
  { id: "servizi", label: "Servizi" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
  { id: "contatti", label: "Contatti" },
  { id: "footer", label: "Footer" },
  { id: "navigazione", label: "Navigazione" },
];

export const ORDINE_TECNICHE = [
  "Feedback e conferma",
  "Origine e continuità",
  "Ingressi e sequenza",
  "Fisica del movimento",
  "Tempo e frequenza",
  "Bersagli e numero di scelte",
  "Gerarchia e attenzione",
  "Profondità",
];

export const COPPIE_CONTRASTO: { id: string; label: string }[] = [
  { id: "ink_su_bg", label: "Inchiostro su fondo" },
  { id: "ink_su_surface", label: "Inchiostro su superficie" },
  { id: "ink_su_surface_alt", label: "Inchiostro su superficie alternativa" },
  { id: "muted_su_bg", label: "Testo secondario su fondo" },
  { id: "muted_su_surface", label: "Testo secondario su superficie" },
  { id: "muted_su_surface_alt", label: "Testo secondario su superficie alternativa" },
  { id: "accent_ink_su_accent", label: "Testo dell'accento sull'accento" },
];

export const TOKEN_COLORE: { id: string; label: string }[] = [
  { id: "--bg", label: "Fondo" },
  { id: "--surface", label: "Superficie" },
  { id: "--surface-alt", label: "Superficie alt." },
  { id: "--ink", label: "Inchiostro" },
  { id: "--muted", label: "Secondario" },
  { id: "--accent", label: "Accento" },
  { id: "--accent-ink", label: "Testo accento" },
  { id: "--border", label: "Bordo" },
];

export const MOTION_LABEL: Record<string, string> = {
  snappy: "Snappy",
  morbido: "Morbido",
  fermo: "Fermo",
};
