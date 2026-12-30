// Checks the texts and the built site. Runs after every build and stops it on error.
import fs from "node:fs";
import path from "node:path";
import { CONTENT, DIST, LANGS, PAGES, outputFile, read, readJson, resolveRoute } from "./config.js";

// Links published before still have to open the right place in the reference.
const REQUIRED_SECTIONS = [
  "overview", "item-1", "item-1-1", "item-1-2", "item-1-3", "item-1-4", "item-1-5", "item-1-6",
  "item-1-7", "item-2", "item-3", "item-3-1", "item-4", "item-5", "item-6",
];

// What each privacy policy must say about the data the site really uses.
const PRIVACY_TERMS = ["localStorage", "theme", "activeLink", "jsDelivr", "Vercel Blob"];
const PRIVACY_NOT_COOKIES = { en: "not cookies", pt: "não são cookies", es: "no son cookies" };

// Old claims that were wrong and must not come back.
const PRIVACY_OUTDATED = {
  en: ["Cookies are used only to store", "No data is shared with third parties"],
  pt: ["Os cookies são utilizados exclusivamente para armazenar", "Nenhuma informação é compartilhada com terceiros"],
  es: ["Las cookies se utilizan únicamente para almacenar", "No se comparten datos con terceros"],
};

const errors = [];
const check = (condition, message) => condition || errors.push(message);
const idsOf = (html) => [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);

function checkTexts(file) {
  const [reference, ...others] = LANGS.map((lang) => readJson(path.join(CONTENT, lang, file)));
  const flatten = (value, prefix = "") => Object.entries(value).flatMap(([key, item]) =>
    typeof item === "object" ? flatten(item, `${prefix}${key} > `) : [[prefix + key, item]]);
  const keys = flatten(reference).map(([key]) => key);

  [reference, ...others].forEach((data, index) => {
    const entries = new Map(flatten(data));
    const name = `content/${LANGS[index]}/${file}`;
    for (const key of keys) check(entries.has(key), `${name}: missing "${key}"`);
    for (const [key, value] of entries) {
      check(keys.includes(key), `${name}: "${key}" does not exist in ${LANGS[0]}`);
      check(typeof value === "string" && value.trim(), `${name}: "${key}" is empty`);
    }
  });
}

function checkPage(file, lang) {
  const html = read(path.join(DIST, file));
  const ids = idsOf(html);

  check(html.includes(`<html lang="${lang}">`), `${file}: wrong lang attribute`);
  check(!/\{\{|\}\}/.test(html), `${file}: unresolved template placeholder`);
  for (const id of new Set(ids.filter((id, index) => ids.indexOf(id) !== index))) {
    check(false, `${file}: duplicate id "${id}"`);
  }

  // Links, styles, scripts and images of the site itself.
  for (const [, , url] of html.matchAll(/\b(?:href|src)=(["'])(.*?)\1/gi)) {
    const target = new URL(url.replace(/&amp;/g, "&"), `https://site.local/${file}`);
    if (target.origin !== "https://site.local") continue;
    const targetFile = path.join(DIST, resolveRoute(url.startsWith("#") ? `/${file}` : decodeURIComponent(target.pathname)));
    if (!fs.existsSync(targetFile) || !fs.statSync(targetFile).isFile()) {
      check(false, `${file}: broken link ${url}`);
    } else if (target.hash) {
      check(idsOf(read(targetFile)).includes(decodeURIComponent(target.hash.slice(1))), `${file}: broken anchor ${url}`);
    }
  }
  return ids;
}

checkTexts("ui.json");
checkTexts("reference.json");

for (const lang of LANGS) {
  for (const { slug, template } of PAGES) {
    const file = outputFile(lang, slug);
    const ids = checkPage(file, lang);
    if (template !== "reference") continue;
    for (const id of REQUIRED_SECTIONS) check(ids.includes(id), `${file}: missing section #${id}`);
  }
  const privacy = read(path.join(CONTENT, lang, "privacy.md"));
  for (const term of [...PRIVACY_TERMS, PRIVACY_NOT_COOKIES[lang]]) {
    check(privacy.includes(term), `content/${lang}/privacy.md: must mention "${term}"`);
  }
  for (const claim of PRIVACY_OUTDATED[lang]) {
    check(!privacy.includes(claim), `content/${lang}/privacy.md: outdated claim "${claim}"`);
  }
}
checkPage("404.html", "en");

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Texts, links and pages checked.");
