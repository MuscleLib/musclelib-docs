// Every page with a top bar: footer year and current language.
document.addEventListener("DOMContentLoaded", () => {
  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const currentLanguage = document.documentElement.lang;
  const countryFlagClass = { en: "fi-us", es: "fi-es", pt: "fi-br" };

  document.querySelectorAll(".language-menu [data-lang]").forEach((link) => {
    if (link.dataset.lang === currentLanguage) {
      link.setAttribute("aria-current", "page");
    }
  });

  document.querySelectorAll("[data-current-country-flag]").forEach((flag) => {
    flag.classList.add(countryFlagClass[currentLanguage] || "fi-us");
  });
});
