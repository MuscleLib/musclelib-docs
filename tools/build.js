// Builds the site into dist/: every page of config.js in every language.
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import {
  API_SPEC, CONTENT, DIST, LANGS, PAGES, PUBLIC, ROOT, SRC, outputFile, read, readJson, write,
} from "./config.js";
import { renderOperations } from "./reference.js";
import { renderRobots, renderSeo, renderSitemap } from "./seo.js";
import { renderPage } from "./templates.js";

// The folder is erased below, so it can never contain the sources.
if (path.dirname(DIST) !== ROOT) throw new Error(`Unsafe build output directory: ${DIST}`);
if ([API_SPEC, CONTENT, PUBLIC, SRC].includes(DIST)) throw new Error(`Unsafe build output directory: ${DIST}`);

const stats = readJson(path.join(CONTENT, "stats.json"));
const openApi = readJson(path.join(API_SPEC, "openapi.json"));
const responses = readJson(path.join(API_SPEC, "responses.json"));

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(PUBLIC, DIST, { recursive: true });
for (const folder of ["styles", "scripts"]) {
  fs.cpSync(path.join(SRC, folder), path.join(DIST, folder), { recursive: true });
}

for (const lang of LANGS) {
  const folder = path.join(CONTENT, lang);
  const ui = readJson(path.join(folder, "ui.json"));
  const number = new Intl.NumberFormat(lang);
  const shared = {
    lang,
    github_url: "https://github.com/MuscleLib",
    issues_url: "https://github.com/MuscleLib/musclelib-api/issues",
    stats_exercises: number.format(stats.exercises),
    stats_images: number.format(stats.images),
    ...renderOperations({
      openApi, responses, ui, lang, texts: readJson(path.join(folder, "reference.json")),
    }),
  };

  for (const page of PAGES) {
    const html = renderPage(page.template, {
      ...shared,
      slug: page.slug,
      title: page.markdown ? `${ui[page.title]} | MuscleLib` : ui[page.title],
      seo: renderSeo(lang, page, ui),
      has_sidebar: page.template === "reference",
      legal_content: page.markdown ? marked.parse(read(path.join(folder, page.markdown))) : "",
    }, ui);
    write(path.join(DIST, outputFile(lang, page.slug)), html);
  }
}

write(path.join(DIST, "404.html"), renderPage("not-found", {}, readJson(path.join(CONTENT, "en", "ui.json"))));
write(path.join(DIST, "sitemap.xml"), renderSitemap());
write(path.join(DIST, "robots.txt"), renderRobots());

console.log(`Built ${LANGS.length * PAGES.length} pages into ${path.relative(ROOT, DIST)}/`);
