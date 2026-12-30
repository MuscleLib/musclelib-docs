import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { marked } from "marked";
import { escapeHtml, renderOperations } from "./reference.js";

// ===== FIX __dirname EM ESM =====
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===== CONFIG =====
const ROOT = path.resolve(__dirname, "..");
const DOCS = path.join(ROOT, "docs");
const DIST = path.resolve(process.env.DIST_DIR || path.join(ROOT, "dist"));

if (
  DIST === ROOT ||
  DIST === DOCS ||
  DIST.startsWith(`${DOCS}${path.sep}`) ||
  ROOT.startsWith(`${DIST}${path.sep}`)
) {
  throw new Error(`Unsafe build output directory: ${DIST}`);
}

const LANGS = ["en", "pt", "es"];

const TEMPLATES_DIR = path.join(DOCS, "templates");
const CONTENT_DIR = path.join(DOCS, "content");
const ASSETS_DIR = path.join(DOCS, "assets");
const STATS_FILE = path.join(CONTENT_DIR, "stats.json");

const REFERENCE_DIR = path.join(CONTENT_DIR, "reference");
const SITE_URL = "https://musclelib-docs.vercel.app";
const PAGES = [
  { slug: "", description: "seo.home_description", title: "seo.home_title" },
  { slug: "docs", description: "seo.docs_description", title: "page.title" },
  { slug: "terms", description: "seo.terms_description", title: "terms.title" },
  { slug: "privacy", description: "seo.privacy_description", title: "privacy.title" },
];

// ===== UTILS =====
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function read(file) {
  return fs.readFileSync(file, "utf-8");
}

function write(file, content) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content, "utf-8");
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;

  const stats = fs.statSync(src);

  if (stats.isDirectory()) {
    ensureDir(dest);
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
  }
}

function loadStats() {
  const stats = JSON.parse(read(STATS_FILE));

  for (const key of ["exercises", "images"]) {
    if (!Number.isSafeInteger(stats[key]) || stats[key] < 0) {
      throw new Error(`Invalid homepage statistic: ${key}`);
    }
  }

  if (
    typeof stats.verifiedAt !== "string" ||
    typeof stats.sourceRepository !== "string" ||
    typeof stats.sourceCommit !== "string"
  ) {
    throw new Error("Homepage statistics must include verification metadata.");
  }

  return stats;
}

// ===== SEO =====
const pageUrl = (lang, slug) => `${SITE_URL}/${lang}${slug ? `/${slug}` : ""}`;

// English is also served at / and /docs, so it is the default for other languages.
const alternateUrls = (slug) => [
  ...LANGS.map((lang) => ({ lang, url: pageUrl(lang, slug) })),
  { lang: "x-default", url: pageUrl("en", slug) },
];

function renderSeo(lang, slug, ui) {
  const page = PAGES.find((item) => item.slug === slug);
  const title = escapeHtml(ui[page.title]);
  const description = escapeHtml(ui[page.description]);
  const locales = { en: "en_US", pt: "pt_BR", es: "es_ES" };

  return [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${pageUrl(lang, slug)}">`,
    ...alternateUrls(slug).map(
      (item) => `<link rel="alternate" hreflang="${item.lang}" href="${item.url}">`,
    ),
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="MuscleLib">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${pageUrl(lang, slug)}">`,
    `<meta property="og:locale" content="${locales[lang]}">`,
    `<meta property="og:image" content="${SITE_URL}/page/img/og.png">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join("\n  ");
}

function renderSitemap() {
  const urls = PAGES.flatMap(({ slug }) =>
    LANGS.map((lang) => {
      const alternates = alternateUrls(slug)
        .map((item) => `<xhtml:link rel="alternate" hreflang="${item.lang}" href="${item.url}"/>`)
        .join("");
      return `  <url><loc>${pageUrl(lang, slug)}</loc>${alternates}</url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

// ===== TEMPLATE ENGINE =====
function applyTemplate(template, ctx) {
  let output = template;

  output = output.replace(/\{\{\{(\w+)\}\}\}/g, (_, key) => {
    return ctx[key] ?? "";
  });

  output = output.replace(/\{\{t:([\w.]+)\}\}/g, (_, key) => {
    return ctx.ui[key] ?? `[[${key}]]`;
  });

  output = output.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return ctx[key] ?? "";
  });

  return output;
}

// ===== BUILD =====
console.log("Building MuscleLib Docs...\n");

if (fs.existsSync(DIST)) {
  fs.rmSync(DIST, { recursive: true, force: true });
}
ensureDir(DIST);

const homepageStats = loadStats();
const [openApi, responses, referenceTexts] = ["openapi", "responses", "texts"].map((name) =>
  JSON.parse(read(path.join(REFERENCE_DIR, `${name}.json`))),
);

write(path.join(DIST, "sitemap.xml"), renderSitemap());
write(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

copyRecursive(path.join(DOCS, "page"), path.join(DIST, "page"));

const notFoundContext = {
  ui: JSON.parse(read(path.join(CONTENT_DIR, "en", "ui.json"))),
};
const notFoundHtml = applyTemplate(
  read(path.join(TEMPLATES_DIR, "404.html")),
  notFoundContext,
);

write(path.join(DIST, "404.html"), notFoundHtml);
write(path.join(DIST, "page", "404.html"), notFoundHtml);

copyRecursive(
  path.join(ASSETS_DIR, "index.html"),
  path.join(DIST, "index.html"),
);

copyRecursive(path.join(ASSETS_DIR, "docs"), path.join(DIST, "docs"));

for (const lang of LANGS) {
  console.log(`Building language: ${lang}`);

  const outDir = path.join(DIST, lang);
  ensureDir(outDir);

  const ui = JSON.parse(read(path.join(CONTENT_DIR, lang, "ui.json")));
  const terms = marked.parse(read(path.join(CONTENT_DIR, lang, "terms.md")));
  const privacy = marked.parse(
    read(path.join(CONTENT_DIR, lang, "privacy.md")),
  );

  const context = {
    lang,
    ui,
    ...renderOperations({ openApi, responses, texts: referenceTexts, ui, lang }),
    github_url: "https://github.com/MuscleLib",
    issues_url: "https://github.com/MuscleLib/musclelib-api/issues",
    stats_exercises: new Intl.NumberFormat(lang).format(homepageStats.exercises),
    stats_images: new Intl.NumberFormat(lang).format(homepageStats.images),
  };

  const indexTpl = read(path.join(TEMPLATES_DIR, "index.html"));
  write(path.join(outDir, "index.html"), applyTemplate(indexTpl, { ...context, seo: renderSeo(lang, "", ui) }));

  const docsTpl = read(path.join(TEMPLATES_DIR, "docs.html"));
  write(path.join(outDir, "docs.html"), applyTemplate(docsTpl, { ...context, seo: renderSeo(lang, "docs", ui) }));

  const legalTpl = read(path.join(TEMPLATES_DIR, "legal.html"));
  const legalPages = [
    { slug: "terms", title: ui["terms.title"], content: terms },
    { slug: "privacy", title: ui["privacy.title"], content: privacy },
  ];

  for (const page of legalPages) {
    write(
      path.join(outDir, `${page.slug}.html`),
      applyTemplate(legalTpl, {
        ...context,
        seo: renderSeo(lang, page.slug, ui),
        legal_title: page.title,
        legal_path: page.slug,
        legal_content: page.content,
      }),
    );
  }
}

function validateGeneratedPages() {
  for (const lang of LANGS) {
    const outDir = path.join(DIST, lang);

    for (const page of ["index.html", "docs.html", "terms.html", "privacy.html"]) {
      const file = path.join(outDir, page);

      if (!fs.existsSync(file)) {
        throw new Error(`Missing generated page: ${lang}/${page}`);
      }

      const html = read(file);
      const languageAttribute = new RegExp(
        `<html\\b[^>]*\\blang=["']${lang}["']`,
        "i",
      );

      if (!languageAttribute.test(html)) {
        throw new Error(`Invalid or missing lang attribute in ${lang}/${page}`);
      }
    }

    const homepage = read(path.join(outDir, "index.html"));
    if (!homepage.includes(`href="/${lang}/docs"`)) {
      throw new Error(`Missing documentation navigation for language: ${lang}`);
    }

    if (
      !homepage.includes(`href="https://github.com/MuscleLib/musclelib-api/issues"`) ||
      !homepage.includes("rel=\"noopener noreferrer\"") ||
      !homepage.includes(new Intl.NumberFormat(lang).format(homepageStats.exercises)) ||
      !homepage.includes(new Intl.NumberFormat(lang).format(homepageStats.images))
    ) {
      throw new Error(`Homepage issue link or statistics validation failed for: ${lang}`);
    }
  }
}

validateGeneratedPages();

console.log("\nBuild finished successfully!");
console.log(`Output in ${DIST}`);
