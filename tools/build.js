// Builds the site into dist/: every page of config.js in every language.
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import {
  API_SPEC, CONTENT, DIST, GUIDE_SECTIONS, LANGS, OLD_ANCHORS, PAGES, PUBLIC, ROOT, SRC,
  outputFile, read, readJson, write,
} from "./config.js";
import { escapeHtml } from "./html.js";
import { copyButton, getOperations, renderBody, renderOperation, renderRequest } from "./reference.js";
import { renderRobots, renderSeo, renderSitemap } from "./seo.js";
import { icon, renderPage } from "./templates.js";

// The folder is erased below, so it can never contain the sources.
if (path.dirname(DIST) !== ROOT) throw new Error(`Unsafe build output directory: ${DIST}`);
if ([API_SPEC, CONTENT, PUBLIC, SRC].includes(DIST)) throw new Error(`Unsafe build output directory: ${DIST}`);

const stats = readJson(path.join(CONTENT, "stats.json"));
const openApi = readJson(path.join(API_SPEC, "openapi.json"));
const responses = readJson(path.join(API_SPEC, "responses.json"));
const operations = Object.fromEntries(getOperations(openApi).map((operation) => [operation.operationId, operation]));
const server = openApi.servers[0].url;
const endpointPages = PAGES.filter((page) => page.operation);

for (const id of Object.keys(operations)) {
  if (!endpointPages.some((page) => page.operation === id)) throw new Error(`Add a page for ${id} in tools/config.js`);
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(PUBLIC, DIST, { recursive: true });
for (const folder of ["styles", "scripts"]) {
  fs.cpSync(path.join(SRC, folder), path.join(DIST, folder), { recursive: true });
}
const FONTS = {
  "archivo.woff2": "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  "geist-mono.woff2": "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
};
fs.mkdirSync(path.join(DIST, "fonts"));
for (const [name, source] of Object.entries(FONTS)) {
  fs.copyFileSync(path.join(ROOT, "node_modules", source), path.join(DIST, "fonts", name));
}

const HOME_FIELDS = ["_id", "name", "level", "equipment", "primaryMuscles", "secondaryMuscles", "images"];

for (const lang of LANGS) {
  const folder = path.join(CONTENT, lang);
  const ui = readJson(path.join(folder, "ui.json"));
  const texts = readJson(path.join(folder, "reference.json"));
  const summary = (page) => escapeHtml(texts.summaries[page.operation]);
  const example = responses[lang].getExercise["200"];
  const homeRequest = `/api/exercises/${example.id}?lang=${lang}&fields=${HOME_FIELDS.slice(2).join(",")}`;

  const shared = {
    lang,
    github_url: "https://github.com/MuscleLib",
    issues_url: "https://github.com/MuscleLib/musclelib-api/issues",
    year: new Date().getFullYear(),
    server,
    stats_exercises: new Intl.NumberFormat(lang).format(stats.exercises),
    copy_button: copyButton(ui),
    old_anchors: JSON.stringify(Object.fromEntries(
      Object.entries(OLD_ANCHORS).map(([id, target]) => [id, `/${lang}/${target}`]),
    )),
    endpoint_list: endpointPages.map((page) => `
          <li><a href="/${lang}/${page.slug}">${icon(page.icon)}<strong>${summary(page)}</strong><code>${escapeHtml(operations[page.operation].path)}</code></a></li>`).join(""),
    guide_request: renderRequest(operations.getExercise, `${server}/api/exercises/${example.id}?lang=${lang}`, ui),
    home_exercise_id: example.id,
    home_exercise_name: escapeHtml(example.name),
    home_request: escapeHtml(homeRequest),
    home_json: renderBody(Object.fromEntries(HOME_FIELDS.map((field) => [field, example[field]]))),
    error_sample: renderBody(responses[lang].getExercise["404"]),
  };

  for (const page of PAGES) {
    const index = endpointPages.indexOf(page);
    const link = (target, label, rel) => target
      ? `<a rel="${rel}" href="/${lang}/${target.slug}"><span>${label}</span><strong>${target.operation ? summary(target) : ui["docs.title"]}</strong></a>`
      : "<span></span>";
    const current = (slug) => (slug === page.slug ? ' aria-current="page"' : "");
    const seoTexts = page.operation
      ? { title: `${texts.summaries[page.operation]} | MuscleLib API`, description: `${texts.descriptions[page.operation]} GET ${operations[page.operation].path}` }
      : { title: page.markdown ? `${ui[page.title]} | MuscleLib` : ui[page.title], description: ui[page.description] };

    const html = renderPage(page.template, {
      ...shared,
      slug: page.slug,
      title: escapeHtml(seoTexts.title),
      seo: renderSeo(lang, page, seoTexts),
      is_docs: page.slug.startsWith("docs"),
      navigation: `
        <p>${ui["docs.guide"]}</p>
        <ul>
          <li><a href="/${lang}/docs"${current("docs")}>${ui["docs.title"]}</a></li>${GUIDE_SECTIONS.map((id) => `
          <li><a href="/${lang}/docs#${id}">${ui[`docs.${id}`]}</a></li>`).join("")}
        </ul>
        <p>${ui["docs.endpoints"]}</p>
        <ul>${endpointPages.map((item) => `
          <li><a href="/${lang}/${item.slug}"${current(item.slug)}>${summary(item)}</a></li>`).join("")}
        </ul>`,
      pager: page.operation && link(index ? endpointPages[index - 1] : PAGES.find(({ slug }) => slug === "docs"), ui["docs.previous"], "prev")
        + link(endpointPages[index + 1], ui["docs.next"], "next"),
      legal_content: page.markdown ? marked.parse(read(path.join(folder, page.markdown))) : "",
      ...(page.operation && renderOperation({ openApi, operation: operations[page.operation], responses, texts, ui, lang })),
    }, ui);
    write(path.join(DIST, outputFile(lang, page.slug)), html);
  }

  // Data for the search box of the documentation.
  const plain = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
  write(path.join(DIST, "search", `${lang}.json`), JSON.stringify([
    { title: ui["docs.title"], url: `/${lang}/docs`, text: plain(ui["docs.lead"]) },
    ...GUIDE_SECTIONS.map((id) => ({
      title: ui[`docs.${id}`], url: `/${lang}/docs#${id}`, text: plain(ui[`docs.${id}_text`]),
    })),
    ...endpointPages.flatMap((page) => {
      const operation = operations[page.operation];
      return [
        { title: texts.summaries[page.operation], url: `/${lang}/${page.slug}`, text: operation.path, more: texts.descriptions[page.operation] },
        ...operation.parameters.map(({ name }) => ({
          title: name, url: `/${lang}/${page.slug}#${name}`, text: texts.summaries[page.operation], more: texts.parameters[name], code: true,
        })),
      ];
    }),
  ]));
}

const notFound = LANGS.map((lang) => {
  const ui = readJson(path.join(CONTENT, lang, "ui.json"));
  return `<section lang="${lang}"${lang === "en" ? "" : " hidden"}><h1>${ui["not_found.title"]}</h1><p>${ui["not_found.message"]}</p><p><a class="button" href="/${lang}/docs">${ui["home.docs"]}</a></p></section>`;
}).join("\n    ");
write(path.join(DIST, "404.html"), renderPage("not-found", { sections: notFound }, {}));
write(path.join(DIST, "sitemap.xml"), renderSitemap());
write(path.join(DIST, "robots.txt"), renderRobots());

console.log(`Built ${LANGS.length * PAGES.length} pages into ${path.relative(ROOT, DIST)}/`);
