// Renders the endpoint reference from the API's OpenAPI document.
export const LANGS = ["en", "pt", "es"];

export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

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
  curl: { label: "cURL", language: "bash", icon: "bi-terminal" },
  javascript: { label: "JavaScript", language: "javascript", icon: "bi-filetype-js" },
  python: { label: "Python", language: "python", icon: "bi-filetype-py" },
};

// %URL% is replaced here and by script.js when the reader edits the request.
function snippetTemplate(name, operation) {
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

// Long lists are shortened in the page; the reader gets the full body with the request button.
function sampleBody(body) {
  if (typeof body === "string") return body;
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
  return JSON.stringify(shorten(body), null, 2);
}

export function renderOperations({ openApi, responses, texts, ui, lang }) {
  const t = (key) => {
    if (!ui[key]) throw new Error(`Missing ${lang} text: ${key}`);
    return ui[key];
  };
  const text = (group, key) => {
    const value = texts[lang]?.[group]?.[key];
    if (!value) throw new Error(`Missing ${lang} reference text: ${group}.${key}`);
    return escapeHtml(value);
  };
  const server = openApi.servers[0].url;

  return Object.fromEntries(
    getOperations(openApi).map((operation) => {
      const id = operation.operationId;
      const values = exampleValues(operation, lang);
      const url = server + buildUrl(operation, values);

      const parameters = operation.parameters.map((parameter) => {
        const { name, schema, required } = parameter;
        const notes = [
          text("parameters", name),
          schema.enum && schema.enum.length < 5 ? schema.enum.map((value) => `<code>${escapeHtml(value)}</code>`).join(", ") + "." : "",
          schema.default !== undefined ? `${t("reference.default")}: <code>${escapeHtml(schema.default)}</code>.` : "",
          schema.maximum ? `${t("reference.maximum")}: <code>${schema.maximum}</code>.` : "",
        ].filter(Boolean);
        return `
          <div class="reference-parameter">
            <dt><code>${name}</code> <span>${escapeHtml(describeType(schema))}</span>${required ? ` <strong>${t("reference.required")}</strong>` : ""}</dt>
            <dd>${notes.join(" ")}</dd>
          </div>`;
      }).join("");

      const field = ({ name, in: location, schema, required }) => {
        const attributes = `id="${id}-${name}" name="${name}" data-in="${location}"${required ? " required" : ""}`;
        const value = values[name] ?? "";
        const isFilter = name in openApi.components.schemas.Filters.properties;
        const control = schema.enum || isFilter
          ? `<select class="form-select" ${attributes}${isFilter ? " data-filter" : ""}>${required ? "" : `<option value="">${t("reference.any")}</option>`}${(schema.enum || []).map((option) => `<option${String(option) === String(value) ? " selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>`
          : `<input class="form-control" ${attributes} value="${escapeHtml(value)}"${schema.type === "integer" ? ` type="number" min="${schema.minimum}"${schema.maximum ? ` max="${schema.maximum}"` : ""}` : ' type="text" autocapitalize="off" autocorrect="off" spellcheck="false"'}>`;
        return `<div><label for="${id}-${name}">${name}</label>${control}</div>`;
      };

      const tabs = Object.entries(SNIPPETS).map(([name, { label, icon }], index) =>
        `<li class="nav-item" role="presentation"><button class="nav-link${index ? "" : " active"}" id="${id}-${name}-tab" type="button" role="tab" data-bs-toggle="tab" data-bs-target="#${id}-${name}" aria-controls="${id}-${name}" aria-selected="${!index}"><i class="bi ${icon}" aria-hidden="true"></i> ${label}</button></li>`).join("");
      const panes = Object.entries(SNIPPETS).map(([name, { language }], index) => {
        const template = snippetTemplate(name, operation);
        return `<div class="tab-pane${index ? "" : " show active"}" id="${id}-${name}" role="tabpanel" aria-labelledby="${id}-${name}-tab" tabindex="0"><pre><button class="copy-button" type="button" aria-label="${t("reference.copy")}"><i class="fa-solid fa-copy" aria-hidden="true"></i></button><code class="language-${language}" data-snippet="${escapeHtml(template)}">${escapeHtml(template.replace("%URL%", url))}</code></pre></div>`;
      }).join("");

      const statuses = Object.entries(operation.responses).map(([status, response]) => {
        const sample = responses[lang]?.[id]?.[status];
        const description = text("responses", response.description);
        const badge = `<span class="reference-status status-${status[0]}">${status}</span> <span>${description}</span>`;
        return sample === undefined
          ? `<div class="reference-response">${badge}</div>`
          : `<details class="reference-response"${status === "200" ? " open" : ""}><summary>${badge}<i class="bi bi-chevron-right" aria-hidden="true"></i></summary><pre><code class="language-${typeof sample === "string" ? "plaintext" : "json"}">${escapeHtml(sampleBody(sample))}</code></pre></details>`;
      }).join("");

      return [`endpoint_${id}`, `
        <article class="reference" data-operation="${id}">
          <h3>${text("summaries", id)}</h3>
          <p class="description">${text("descriptions", id)}</p>
          <p class="reference-path"><strong>GET</strong> <code>${escapeHtml(operation.path)}</code></p>
          ${parameters ? `<h4>${t("reference.parameters")}</h4><dl class="reference-parameters">${parameters}</dl>` : ""}
          <h4>${t("reference.request")}</h4>
          <ul class="nav reference-tabs" role="tablist">${tabs}</ul>
          <div class="tab-content">${panes}</div>
          <form class="reference-try" data-server="${server}" data-path="${escapeHtml(operation.path)}" novalidate>
            ${parameters ? `<details><summary><i class="bi bi-sliders" aria-hidden="true"></i> ${t("reference.edit")}<i class="bi bi-chevron-right" aria-hidden="true"></i></summary><div class="reference-fields">${operation.parameters.map(field).join("")}</div></details>` : ""}
            <button class="btn btn-primary" type="submit"><i class="bi bi-play-fill" aria-hidden="true"></i> ${t("reference.try")}</button>
            <div class="reference-result" role="status" data-loading="${t("reference.loading")}" data-failed="${t("reference.failed")}" data-missing="${t("reference.missing")}" hidden></div>
          </form>
          <h4>${t("response.samples")}</h4>
          ${statuses}
        </article>`];
    }),
  );
}
