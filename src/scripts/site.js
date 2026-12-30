// Every page with a top bar: theme, language, side menu and documentation search.
import { createCombobox, optionText } from "./combobox.js";

// Theme
const themeButtons = document.querySelectorAll("[data-set-theme]");
const markTheme = () => themeButtons.forEach((button) =>
  button.setAttribute("aria-pressed", String(button.dataset.setTheme === document.documentElement.dataset.theme)));

const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  markTheme();
};

themeButtons.forEach((button) => button.addEventListener("click", () => {
  const theme = button.dataset.setTheme;
  try { localStorage.setItem("theme", theme); } catch {}
  document.getElementById("theme-menu").hidePopover();
  // The whole page fades from one theme to the other at once.
  if (document.startViewTransition) document.startViewTransition(() => setTheme(theme));
  else setTheme(theme);
}));
markTheme();

document.querySelector(`[data-language="${document.documentElement.lang}"]`)?.setAttribute("aria-current", "true");

// Side menu: links to the same page do not reload it, so close the drawer by hand.
const navigation = document.getElementById("navigation");
navigation?.addEventListener("click", (event) => {
  if (event.target.closest("a") && navigation.matches(":popover-open")) navigation.hidePopover();
});

// Documentation search
const dialog = document.getElementById("search");
const input = dialog.querySelector("input");
const normalize = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
let index;

const loadIndex = () => {
  index ??= fetch(dialog.dataset.index)
    .then((response) => response.json())
    .then((entries) => entries.map((entry) => ({
      ...entry, titleKey: normalize(entry.title), allKey: normalize(`${entry.title} ${entry.text} ${entry.more || ""}`),
    })))
    .catch(() => { index = undefined; return []; });
  return index;
};

const combobox = createCombobox({
  input,
  list: document.getElementById("search-results"),
  message: dialog.querySelector(".options-message"),
  async getOptions(query) {
    const words = normalize(query).split(/\s+/);
    const score = ({ titleKey }) => (titleKey === words[0] ? 0 : titleKey.startsWith(words[0]) ? 1 : titleKey.includes(words[0]) ? 2 : 3);
    const found = (await loadIndex())
      .filter(({ allKey }) => words.every((word) => allKey.includes(word)))
      .sort((first, second) => score(first) - score(second))
      .slice(0, 12);
    return found.length ? found : dialog.dataset.empty;
  },
  renderOption: ({ title, text, code }) => [optionText(title, text, code)],
  onSelect({ url }) {
    dialog.close();
    location.assign(url);
  },
});

const openSearch = () => {
  loadIndex();
  dialog.showModal();
  input.select();
};

document.querySelector("[data-search-open]").addEventListener("click", openSearch);
dialog.querySelector("[data-search-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener("close", () => { input.value = ""; combobox.close(); });

document.addEventListener("keydown", (event) => {
  const typing = event.target.closest?.("input, select, textarea, [contenteditable]");
  const isShortcut = (event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey));
  if (!isShortcut || dialog.open) return;
  event.preventDefault();
  openSearch();
});
