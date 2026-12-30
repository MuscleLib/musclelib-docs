// Folders, languages and pages. To add a page, add an entry to PAGES.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const API_SPEC = path.join(ROOT, "api-spec");
export const CONTENT = path.join(ROOT, "content");
export const PUBLIC = path.join(ROOT, "public");
export const SRC = path.join(ROOT, "src");
export const DIST = path.resolve(process.env.DIST_DIR || path.join(ROOT, "dist"));

export const SITE_URL = "https://musclelib-docs.vercel.app";
export const LANGS = ["en", "pt", "es"];

// slug: address after the language. template: file in src/pages.
// title and description: keys in content/<language>/ui.json.
export const PAGES = [
  { slug: "", template: "home", title: "seo.home_title", description: "seo.home_description" },
  { slug: "docs", template: "reference", title: "page.title", description: "seo.docs_description" },
  { slug: "terms", template: "legal", title: "terms.title", description: "seo.terms_description", markdown: "terms.md" },
  { slug: "privacy", template: "legal", title: "privacy.title", description: "seo.privacy_description", markdown: "privacy.md" },
];

export const outputFile = (lang, slug) => `${lang}/${slug || "index"}.html`;

export const read = (file) => fs.readFileSync(file, "utf8");
export const readJson = (file) => JSON.parse(read(file));

export function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// Same addresses as vercel.json, for the local preview and the link checks.
export function resolveRoute(pathname) {
  const route = pathname.replace(/\/+$/, "");
  if (route === "") return outputFile("en", "");
  if (route === "/docs") return outputFile("en", "docs");
  if (route === "/404") return "404.html";
  const [, lang, slug = ""] = route.match(/^\/([^/]+)(?:\/([^/]+))?$/) || [];
  if (LANGS.includes(lang) && PAGES.some((page) => page.slug === slug)) return outputFile(lang, slug);
  return route.slice(1);
}
