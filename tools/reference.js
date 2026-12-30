// Turns api-spec/openapi.json into the parts of each endpoint page.
import { escapeHtml, highlight } from "./html.js";
import { icon } from "./templates.js";

const resolve = (openApi, { $ref }) =>
  $ref.split("/").slice(1).reduce((node, key) => node[key], openApi);

export function getOperations(openApi) {
  return Object.entries(openApi.paths).map(([path, { get }]) => ({
    ...get,
    path,
    parameters: (get.parameters || []).map((parameter) => resolve(openApi, parameter)),
  }));
}

// Values used in the documented request. Filters start empty.
const exampleValues = (operation, lang) =>
  Object.fromEntries(
    operation.parameters
      .filter(({ name, example }) =>
        example !== undefined &&
        !(operation.operationId === "listExercises" && name === "id") &&
        !(operation.operationId !== "listExercises" && ["fields", "page"].includes(name)),
      )
      .map(({ name, example }) => [name, name === "lang" ? lang : [example].flat().join(",")]),
  );

export function buildUrl(operation, values) {
  const pathname = operation.path.replace(/\{(\w+)\}/g, (_, name) => encodeURIComponent(values[name]));
  const query = operation.parameters
    .filter((parameter) => parameter.in === "query" && values[parameter.name])
    .map(({ name }) => `${name}=${encodeURIComponent(values[name]).replace(/%2C/g, ",")}`);
  return pathname + (query.length ? `?${query.join("&")}` : "");
}

// Requests whose real responses are stored as samples: one success and, where
// the operation can fail because of the caller, one error.
export function sampleRequests(openApi, lang) {
  const errors = {
    listExercises: [400, { limit: "101" }],
    getExercise: [404, { exerciseId: "Barbel_Squat" }],
    searchExercises: [400, { level: "unknown" }],
    getExerciseImage: [400, { exerciseId: "Barbel_Squat" }],
  };
  return getOperations(openApi).flatMap((operation) => {
    const values = exampleValues(operation, lang);
    const id = operation.operationId;
    const samples = id === "getExerciseImage" ? [] : [{ id, status: 200, url: buildUrl(operation, values) }];
    if (errors[id]) samples.push({ id, status: errors[id][0], url: buildUrl(operation, { ...values, ...errors[id][1] }) });
    return samples;
  });
}

const SNIPPETS = {
  curl: { label: "cURL", language: "bash" },
  javascript: { label: "JavaScript", language: "javascript" },
  python: { label: "Python", language: "python" },
};

function snippet(name, operation) {
  const type = Object.keys(operation.responses["200"].content)[0];
  const binary = type.startsWith("image/");
  const text = type === "text/plain";
  if (name === "curl") return `curl ${binary ? "-o image.jpg " : ""}"%URL%"`;
  if (name === "javascript") {
    const method = binary ? "blob" : text ? "text" : "json";
    return `const response = await fetch("%URL%");\nconst data = await response.${method}();\n${binary ? "const src = URL.createObjectURL(data);" : "console.log(data);"}`;
  }
  const result = binary
    ? 'with open("image.jpg", "wb") as file:\n    file.write(response.content)'
    : `print(response.${text ? "text" : "json()"})`;
  return `import requests\n\nresponse = requests.get("%URL%")\n${result}`;
}

const describeType = ({ type, items }) =>
  [type].flat().filter((name) => name !== "null").join(", ") + (items ? `<${items.type}>` : "");

// Long lists are shortened in the page; the reader gets the full body by sending the request.
const shorten = (value) => {
  if (Array.isArray(value)) {
    const items = value.slice(0, 4).map(shorten);
    return value.length > 4 ? [...items, "..."] : items;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shorten(item)]));
  }
  return value;
};

export const renderBody = (body) =>
  typeof body === "string" ? escapeHtml(body) : highlight(JSON.stringify(shorten(body), null, 2), "json");

export const copyButton = (ui) =>
  `<button class="copy" type="button" data-copy data-copied="${ui["reference.copied"]}">${icon("copy")}<span>${ui["reference.copy"]}</span></button>`;

export const renderRequest = (operation, url, ui) => {
  const id = operation.operationId;
  const names = Object.keys(SNIPPETS);
  return `
    <div class="code" data-tabs>
      <div class="code-bar">
        <div role="tablist" aria-label="${ui["reference.languages"]}">${names.map((name, index) =>
          `<button role="tab" type="button" id="${id}-${name}-tab" aria-controls="${id}-${name}" aria-selected="${!index}"${index ? ' tabindex="-1"' : ""}>${SNIPPETS[name].label}</button>`).join("")}</div>
        ${copyButton(ui)}
      </div>${names.map((name, index) =>
        `<pre role="tabpanel" id="${id}-${name}" aria-labelledby="${id}-${name}-tab" tabindex="0"${index ? " hidden" : ""}><code>${highlight(snippet(name, operation), SNIPPETS[name].language).replace("%URL%", `<span data-url>${escapeHtml(url)}</span>`)}</code></pre>`).join("")}
    </div>`;
};

export function renderOperation({ openApi, operation, responses, texts, ui, lang }) {
  const id = operation.operationId;
  const text = (group, key) => {
    const value = texts[group]?.[key];
    if (!value) throw new Error(`Missing ${lang} reference text: ${group}.${key}`);
    // Addresses and field names inside the sentences read as code.
    return escapeHtml(value).replace(/(\/api\/[\w/]+|Accept-Language|X-Total-Count|availableOptions|\b_id\b)/g, "<code>$1</code>");
  };
  const server = openApi.servers[0].url;
  const values = exampleValues(operation, lang);
  const url = server + buildUrl(operation, values);
  const samples = responses[lang]?.[id] || {};

  const parameters = operation.parameters.map(({ name, schema, required }) => {
    const notes = [
      text("parameters", name),
      schema.enum && schema.enum.length < 5 ? `${schema.enum.map((value) => `<code>${escapeHtml(value)}</code>`).join(", ")}.` : "",
      schema.default !== undefined ? `${ui["reference.default"]}: <code>${escapeHtml(schema.default)}</code>.` : "",
      schema.maximum ? `${ui["reference.maximum"]}: <code>${schema.maximum}</code>.` : "",
    ].filter(Boolean);
    return `
          <div id="${name}">
            <dt><code>${name}</code> <span>${escapeHtml(describeType(schema))}</span>${required ? ` <strong>${ui["reference.required"]}</strong>` : ""}</dt>
            <dd>${notes.join(" ")}</dd>
          </div>`;
  }).join("");

  const field = ({ name, in: location, schema, required }) => {
    const attributes = `id="field-${name}" name="${name}" data-in="${location}"${required ? " required" : ""}`;
    const value = values[name] ?? "";
    const isFilter = name in openApi.components.schemas.Filters.properties;
    const control = schema.enum || isFilter
      ? `<select ${attributes}${isFilter ? " data-filter" : ""}>${required ? "" : `<option value="">${ui["reference.any"]}</option>`}${(schema.enum || []).map((option) => `<option${String(option) === String(value) ? " selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`
      : `<input ${attributes} value="${escapeHtml(value)}"${schema.type === "integer" ? ` type="number" inputmode="numeric" min="${schema.minimum}"${schema.maximum ? ` max="${schema.maximum}"` : ""}` : ' type="text" autocapitalize="off" autocorrect="off" spellcheck="false"'}>`;
    return `<div><label for="field-${name}">${name}</label>${control}</div>`;
  };

  const statuses = Object.entries(operation.responses).map(([status, response]) => {
    const label = `<span class="status" data-kind="${status[0]}">${status}</span> <span>${text("responses", response.description)}</span>`;
    return status === "200" || samples[status] === undefined
      ? `<li><div>${label}</div></li>`
      : `<li><details><summary>${label}${icon("chevron-down")}</summary><pre class="code" tabindex="0"><code>${renderBody(samples[status])}</code></pre></details></li>`;
  }).join("");

  const sample = id === "getExerciseImage"
    ? `<img src="${url}" alt="" width="850" height="567">`
    : `<pre tabindex="0"><code>${renderBody(samples["200"])}</code></pre>`;

  return {
    endpoint_title: text("summaries", id),
    endpoint_description: text("descriptions", id),
    endpoint_path: escapeHtml(operation.path).replace(/\{\w+\}/g, "<em>$&</em>"),
    endpoint_parameters: parameters && `
        <section aria-labelledby="parameters-title">
          <h2 id="parameters-title">${ui["reference.parameters"]}</h2>
          <dl class="parameters">${parameters}</dl>
        </section>`,
    endpoint_statuses: statuses,
    endpoint_request: renderRequest(operation, url, ui),
    endpoint_try: `
          <form class="try" data-server="${server}" data-path="${escapeHtml(operation.path)}" novalidate>
            ${parameters ? `<details><summary>${icon("sliders")}<span>${ui["reference.edit"]}</span>${icon("chevron-down")}</summary><div class="try-fields">${operation.parameters.map(field).join("")}</div></details>` : ""}
            <button class="button" type="submit">${icon("play-fill")}<span>${ui["reference.try"]}</span></button>
          </form>
          <section class="code response" data-response data-live="${ui["reference.live"]}" data-loading="${ui["reference.loading"]}" data-failed="${ui["reference.failed"]}" data-missing="${ui["reference.missing"]}" aria-live="polite">
            <div class="code-bar"><h2>${ui["reference.sample"]}</h2><p><span class="status" data-kind="2">200</span></p></div>
            <div class="response-body">${sample}</div>
          </section>`,
  };
}
