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
// operation: operationId in api-spec/openapi.json, for the pages of the endpoints.
export const PAGES = [
  { slug: "", template: "home", title: "seo.home_title", description: "seo.home_description" },
  { slug: "docs", template: "guide", title: "seo.docs_title", description: "seo.docs_description" },
  { slug: "docs/list-exercises", template: "endpoint", operation: "listExercises", icon: "list-ul", color: "teal" },
  { slug: "docs/get-exercise", template: "endpoint", operation: "getExercise", icon: "file-text", color: "blue" },
  { slug: "docs/search-exercises", template: "endpoint", operation: "searchExercises", icon: "search", color: "purple" },
  { slug: "docs/list-filters", template: "endpoint", operation: "listFilters", icon: "funnel", color: "orange" },
  { slug: "docs/exercise-image", template: "endpoint", operation: "getExerciseImage", icon: "image", color: "red" },
  { slug: "docs/exercise-animation", template: "endpoint", operation: "getExerciseAnimation", icon: "play-btn", color: "pink" },
  { slug: "docs/stats", template: "endpoint", operation: "getStats", icon: "bar-chart", color: "cyan" },
  { slug: "docs/ping", template: "endpoint", operation: "ping", icon: "activity", color: "green" },
  { slug: "terms", template: "legal", title: "site.terms", description: "seo.terms_description", markdown: "terms.md" },
  { slug: "privacy", template: "legal", title: "site.privacy", description: "seo.privacy_description", markdown: "privacy.md" },
];

// Sections of the guide page, in order: id in src/pages/guide.html, text in ui.json.
export const GUIDE_SECTIONS = [
  { id: "language", icon: "translate" },
  { id: "pagination", icon: "files" },
  { id: "fields", icon: "ui-checks" },
  { id: "filters", icon: "funnel" },
  { id: "images", icon: "images" },
  { id: "animations", icon: "play-btn" },
  { id: "errors", icon: "bug" },
];

// The reference used to be one page. Links to its sections still open the right place.
export const OLD_ANCHORS = {
  "item-1-1": "docs/list-exercises",
  "item-1-2": "docs#language",
  "item-1-3": "docs#fields",
  "item-1-4": "docs#pagination",
  "item-1-5": "docs#pagination",
  "item-1-6": "docs#filters",
  "item-1-7": "docs/get-exercise",
  "item-2": "docs/search-exercises",
  "item-3": "docs/exercise-image",
  "item-3-1": "docs#images",
  "item-4": "docs/list-filters",
  "item-5": "docs/stats",
  "item-6": "docs/ping",
};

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
  const [, lang, slug = ""] = route.match(/^\/([^/]+)(?:\/(.+))?$/) || [];
  if (LANGS.includes(lang) && PAGES.some((page) => page.slug === slug)) return outputFile(lang, slug);
  return route.slice(1);
}
