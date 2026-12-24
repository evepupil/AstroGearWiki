export const THEME_STORAGE_KEY = "agw_theme";
export const UNIT_STORAGE_KEY = "agw_unit_system";
export const REGION_STORAGE_KEY = "agw_region";

const THEME_INIT_INLINE_SCRIPT = `
(function(){
  try {
    var stored = window.localStorage.getItem("${THEME_STORAGE_KEY}");
    var theme = (stored === "light" || stored === "dark" || stored === "red-night")
      ? stored
      : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
`.trim();

export function ThemeInitScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_INIT_INLINE_SCRIPT }} />;
}
