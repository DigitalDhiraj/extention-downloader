import type { Store } from "@/lib/stores";

/** The twelve extensions in the puzzle on the home page. Swap any of them; keep it at twelve. */
export const PICKS: { store: Store; id: string; label: string }[] = [
  { store: "firefox", id: "ublock-origin", label: "uBlock Origin" },
  { store: "chrome", id: "eimadpbcbfnmbkopoojfekhnkhdbieeh", label: "Dark Reader" },
  { store: "chrome", id: "nngceckbapebfimnlniiiahkandclblb", label: "Bitwarden" },
  { store: "chrome", id: "mnjggcdmjocbbbhaepdhchncahnbgone", label: "SponsorBlock" },
  { store: "chrome", id: "fmkadmapgofadopljbjfkapdkoienihi", label: "React DevTools" },
  { store: "edge", id: "iikmkjmpaadaobahmlepeloendndfphd", label: "Tampermonkey" },
  { store: "chrome", id: "dbepggeogbaibhgnhhndojpepiihcmeb", label: "Vimium" },
  { store: "chrome", id: "aapbdbdomjkkjkaonfhkkikfgjllcleb", label: "Google Translate" },
  { store: "firefox", id: "privacy-badger17", label: "Privacy Badger" },
  { store: "chrome", id: "gppongmhjkpfnbhagpmjfkannfbllamg", label: "Wappalyzer" },
  { store: "chrome", id: "bhlhnicpbhignbdhedgjhgdocnmhomnp", label: "ColorZilla" },
  { store: "chrome", id: "clngdbkpkpeebahjckkjfobafhncgmne", label: "Stylus" },
];

/** Shown on the home page as the example access report. */
export const EXAMPLE = PICKS[1];
