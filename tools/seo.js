// Tags for search engines and link previews, sitemap.xml and robots.txt.
import { LANGS, PAGES, SITE_URL } from "./config.js";
import { escapeHtml } from "./reference.js";

const pageUrl = (lang, slug) => `${SITE_URL}/${lang}${slug ? `/${slug}` : ""}`;

// English is also served at / and /docs, so it is the default for other languages.
const alternateUrls = (slug) => [
  ...LANGS.map((lang) => ({ lang, url: pageUrl(lang, slug) })),
  { lang: "x-default", url: pageUrl("en", slug) },
];

export function renderSeo(lang, page, ui) {
  const { slug } = page;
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
    `<meta property="og:image" content="${SITE_URL}/images/og.png">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join("\n  ");
}

export function renderSitemap() {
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

export const renderRobots = () =>
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
