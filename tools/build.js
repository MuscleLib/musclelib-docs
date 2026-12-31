// Builds the site into dist/: every page of config.js in every language.
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import {
  API_SPEC, CONTENT, DIST, GUIDE_SECTIONS, LANGS, OLD_ANCHORS, PAGES, PUBLIC, ROOT, SRC,
  outputFile, read, readJson, write,
} from "./config.js";
import { escapeHtml, highlight } from "./html.js";
import { copyButton, getOperations, renderBody, renderOperation, renderRequest } from "./reference.js";
import { renderRobots, renderSeo, renderSitemap } from "./seo.js";
import { icon, renderPage } from "./templates.js";

// The folder is erased below, so it can never contain the sources.
if (path.dirname(DIST) !== ROOT) throw new Error(`Unsafe build output directory: ${DIST}`);
if ([API_SPEC, CONTENT, PUBLIC, SRC].includes(DIST)) throw new Error(`Unsafe build output directory: ${DIST}`);

const stats = readJson(path.join(CONTENT, "stats.json"));
const openApi = readJson(path.join(API_SPEC, "openapi.json"));
const responses = readJson(path.join(API_SPEC, "responses.json"));
const typos = readJson(path.join(API_SPEC, "typos.json"));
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
  "geist.woff2": "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  "geist-mono.woff2": "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
};
fs.mkdirSync(path.join(DIST, "fonts"));
for (const [name, source] of Object.entries(FONTS)) {
  fs.copyFileSync(path.join(ROOT, "node_modules", source), path.join(DIST, "fonts", name));
}

fs.mkdirSync(path.join(DIST, "images/flags"));
for (const country of ["us", "es", "br"]) {
  fs.copyFileSync(path.join(ROOT, "node_modules/flag-icons/flags/1x1", `${country}.svg`), path.join(DIST, `images/flags/${country}.svg`));
}

const FLAGS = { en: "us", es: "es", pt: "br" };

// Photos of the strip on the home page.
const STRIP = [
  "Barbell_Deadlift", "Pullups", "Kettlebell_Thruster", "Leg_Press", "Battling_Ropes", "Dumbbell_Bicep_Curl", "Atlas_Stones",
  "Box_Jump_Multiple_Response", "Cable_Crossover", "Standing_Military_Press", "Plank", "Wide-Grip_Lat_Pulldown", "Dumbbell_Lunges", "Rowing_Stationary",
];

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
    flag: FLAGS[lang],
    github_url: "https://github.com/MuscleLib",
    site_url: "https://musclelib.vercel.app",
    issues_url: "https://github.com/MuscleLib/musclelib-api/issues",
    year: new Date().getFullYear(),
    server,
    stats_exercises: new Intl.NumberFormat(lang).format(stats.exercises),
    copy_button: copyButton(ui),
    old_anchors: JSON.stringify(Object.fromEntries(
      Object.entries(OLD_ANCHORS).map(([id, target]) => [id, `/${lang}/${target}`]),
    )),
    endpoint_list: endpointPages.map((page) => `
          <li><a href="/${lang}/${page.slug}"><span class="tile" data-color="${page.color}">${icon(page.icon)}</span><strong>${summary(page)}</strong><code>${escapeHtml(operations[page.operation].path)}</code></a></li>`).join(""),
    guide_request: renderRequest(operations.getExercise, `${server}/api/exercises/${example.id}?lang=${lang}`, ui),
    home_exercise_id: example.id,
    home_exercise_name: escapeHtml(example.name),
    home_request: escapeHtml(homeRequest),
    home_json: renderBody(Object.fromEntries(HOME_FIELDS.map((field) => [field, example[field]]))),
    base_request: highlight(`curl "${server}/api/exercises"`, "bash"),
    stats_animations: new Intl.NumberFormat(lang).format(stats.animations),
    stats_images: new Intl.NumberFormat(lang).format(stats.images),
    translations: LANGS.map((code) =>
      `<li lang="${code}"><img class="flag" src="/images/flags/${FLAGS[code]}.svg" alt="" width="22" height="22"><code>lang=${code}</code><span>${escapeHtml(responses[code].getExercise["200"].name)}</span></li>`).join(""),
    filter_chips: ["primaryMuscles", "equipment", "level"].flatMap((name) =>
      responses[lang].listFilters["200"][name].slice(0, 7).map((value) => `<li data-filter-name="${name}">${escapeHtml(value)}</li>`)).join(""),
    typo_results: typos[lang].map(({ id, name, primaryMuscles }) =>
      `<li><img src="${server}/api/exercises/${id}/0.jpg" alt="" width="850" height="567" loading="lazy"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(primaryMuscles.join(", "))}</span></li>`).join(""),
    fields_sample: renderBody({ _id: example._id, name: example.name, level: example.level }),
    // Two copies, so the strip can restart without a jump.
    photo_strip: ["", ' aria-hidden="true"'].map((attributes) =>
      `<ul${attributes}>${STRIP.map((id) => `<li><img src="${server}/api/exercises/${id}/0.jpg" alt="" width="850" height="567" loading="lazy" decoding="async"></li>`).join("")}</ul>`).join(""),
    guide_toc: GUIDE_SECTIONS.map(({ id }) => `<li><a href="#${id}">${ui[`docs.${id}`]}</a></li>`).join(""),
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

    const guideIcons = Object.fromEntries(GUIDE_SECTIONS.map(({ id, icon: name }) => [`icon_${id}`, icon(name)]));
    const html = renderPage(page.template, {
      ...shared,
      ...guideIcons,
      slug: page.slug,
      page_icon: page.icon && `<span class="tile" data-color="${page.color}">${icon(page.icon)}</span>`,
      title: escapeHtml(seoTexts.title),
      seo: renderSeo(lang, page, seoTexts),
      guide_current: current("docs"),
      endpoints_current: page.operation ? ' aria-current="true"' : "",
      navigation: `
        <p>${icon("book")}${ui["docs.guide"]}</p>
        <ul>
          <li><a href="/${lang}/docs"${current("docs")}>${icon("rocket-takeoff")}${ui["docs.title"]}</a></li>${GUIDE_SECTIONS.map(({ id, icon: name }) => `
          <li><a href="/${lang}/docs#${id}">${icon(name)}${ui[`docs.${id}`]}</a></li>`).join("")}
        </ul>
        <p>${icon("braces")}${ui["docs.endpoints"]}</p>
        <ul>${endpointPages.map((item) => `
          <li><a href="/${lang}/${item.slug}"${current(item.slug)}>${icon(item.icon)}${summary(item)}</a></li>`).join("")}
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
    ...GUIDE_SECTIONS.map(({ id }) => ({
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

write(path.join(DIST, "404.html"), renderPage("not-found", {}, readJson(path.join(CONTENT, "en", "ui.json"))));
write(path.join(DIST, "sitemap.xml"), renderSitemap());
write(path.join(DIST, "robots.txt"), renderRobots());

console.log(`Built ${LANGS.length * PAGES.length} pages into ${path.relative(ROOT, DIST)}/`);
