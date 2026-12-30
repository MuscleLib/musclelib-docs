// Refreshes api-spec/ from a running API:
//   npm run update-reference            (production)
//   API_URL=http://localhost:3000 npm run update-reference
import fs from "node:fs";
import path from "node:path";
import { API_SPEC, CONTENT, LANGS, readJson } from "./config.js";
import { sampleRequests } from "./reference.js";

const API_URL = (process.env.API_URL || "https://libapi.vercel.app").replace(/\/$/, "");

async function request(pathname, expectedStatus) {
  const response = await fetch(API_URL + pathname);
  if (response.status !== expectedStatus) {
    throw new Error(`${pathname}: expected ${expectedStatus}, received ${response.status}`);
  }
  return response.headers.get("content-type").includes("json") ? response.json() : response.text();
}

const save = (name, data) =>
  fs.writeFileSync(path.join(API_SPEC, name), `${JSON.stringify(data, null, 2)}\n`);

// Every request must succeed before a file changes.
const openApi = await request("/openapi.json", 200);
const responses = {};
for (const lang of LANGS) {
  responses[lang] = {};
  for (const { id, status, url } of sampleRequests(openApi, lang)) {
    (responses[lang][id] ??= {})[status] = await request(url, status);
  }
}

// The home page shows what the search answers to a misspelled word.
const typos = {};
for (const lang of LANGS) {
  const query = readJson(path.join(CONTENT, lang, "ui.json"))["home.typo"];
  const { exercises } = await request(`/api/exercises/search?lang=${lang}&query=${encodeURIComponent(query)}&limit=3&fields=id,name,primaryMuscles`, 200);
  typos[lang] = exercises;
}

save("typos.json", typos);
save("openapi.json", openApi);
save("responses.json", responses);
console.log(`Reference updated from ${API_URL} (API ${openApi.info.version}).`);
