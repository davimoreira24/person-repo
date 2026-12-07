export const THEME_STORAGE_KEY = "pdc-theme";

export type ThemeChoice = "light" | "dark";

/** Roda no <head> antes da pintura: evita piscar o tema errado. */
export const themeInitScript = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var s=localStorage.getItem(k);var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
