// Endpoint pages: the form that sends real requests.
import { colorJson } from "./code.js";

const form = document.querySelector(".try");
const button = form.querySelector('[type="submit"]');
const panel = document.querySelector("[data-response]");
const title = panel.querySelector("h2");
const info = panel.querySelector(".code-bar p");
const body = panel.querySelector(".response-body");
const fields = [...form.querySelectorAll("[name]")];
const filterSelects = [...form.querySelectorAll("[data-filter]")];
const filterValues = new Map();
let filterLanguage;

function buildUrl() {
  const valueOf = (field) => encodeURIComponent(field.value.trim());
  const pathname = fields
    .filter((field) => field.dataset.in === "path")
    .reduce((path, field) => path.replace(`{${field.name}}`, valueOf(field)), form.dataset.path);
  const query = fields
    .filter((field) => field.dataset.in === "query" && field.value.trim())
    .map((field) => `${field.name}=${valueOf(field).replace(/%2C/g, ",")}`);
  return form.dataset.server + pathname + (query.length ? `?${query.join("&")}` : "");
}

const updateSnippets = () => {
  const url = buildUrl();
  document.querySelectorAll("[data-url]").forEach((element) => { element.textContent = url; });
};

// Filter values change with the language, so they come from the API when needed.
async function loadFilters() {
  const lang = form.elements.lang?.value || "en";
  if (!filterSelects.length || filterLanguage === lang) return;
  filterLanguage = lang;
  try {
    if (!filterValues.has(lang)) {
      const response = await fetch(`${form.dataset.server}/api/exercises/filters?lang=${lang}`);
      if (!response.ok) throw new Error(String(response.status));
      filterValues.set(lang, await response.json());
    }
    if (filterLanguage !== lang) return;
    filterSelects.forEach((select) => {
      select.length = 1;
      filterValues.get(lang)[select.name].forEach((value) => select.add(new Option(value, value)));
    });
    updateSnippets();
  } catch {
    filterLanguage = undefined;
  }
}

const showMessage = (text) => {
  info.replaceChildren();
  body.replaceChildren(Object.assign(document.createElement("p"), { textContent: text }));
};

async function send(url) {
  const startedAt = performance.now();
  const response = await fetch(url);
  const type = response.headers.get("content-type") || "";
  const data = type.startsWith("image/") ? await response.blob() : type.includes("json") ? await response.json() : await response.text();
  const elapsed = Math.round(performance.now() - startedAt);

  const status = Object.assign(document.createElement("span"), { className: "status", textContent: `${response.status} ${JSON.parse(panel.dataset.names)[response.status] || ""}`.trim() });
  status.dataset.kind = String(response.status)[0];
  info.replaceChildren(status, `${elapsed} ms`);

  if (data instanceof Blob) {
    const image = type.includes("webp") ? new Image(320, 320) : new Image(850, 567);
    image.alt = "";
    image.src = URL.createObjectURL(data);
    image.onload = () => URL.revokeObjectURL(image.src);
    body.replaceChildren(image);
    return;
  }
  const code = document.createElement("code");
  code.append(typeof data === "string" ? data : colorJson(data));
  const pre = document.createElement("pre");
  pre.tabIndex = 0;
  pre.append(code);
  body.replaceChildren(pre);
  body.scrollTop = 0;
}

// Buttons that open the structure of each response, one at a time.
const statusButtons = [...document.querySelectorAll("[data-responses] .status")];
statusButtons.forEach((statusButton) => statusButton.addEventListener("click", () => {
  const willOpen = statusButton.getAttribute("aria-expanded") === "false";
  statusButtons.forEach((item) => {
    const isOpen = item === statusButton && willOpen;
    item.setAttribute("aria-expanded", String(isOpen));
    document.getElementById(item.getAttribute("aria-controls")).hidden = !isOpen;
  });
}));

form.querySelector("details")?.addEventListener("toggle", loadFilters);

form.addEventListener("input", (event) => {
  if (event.target.name === "lang") {
    // Values in the previous language would be rejected.
    filterSelects.forEach((select) => { select.length = 1; });
    loadFilters();
  }
  updateSnippets();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const missing = fields.find((field) => field.required && !field.value.trim());
  title.textContent = panel.dataset.live;
  if (missing) {
    form.querySelector("details").open = true;
    showMessage(panel.dataset.missing + missing.name);
    missing.focus();
    return;
  }

  button.disabled = true;
  showMessage(panel.dataset.loading);
  try {
    await send(buildUrl());
  } catch {
    showMessage(panel.dataset.failed);
  } finally {
    button.disabled = false;
  }
});
