// API reference: copy buttons and the form that sends real requests.
document.addEventListener("DOMContentLoaded", () => {
  // Copy code buttons
  document.querySelectorAll(".copy-button").forEach((button) => {
    button.addEventListener("click", () => {
      const code = button.nextElementSibling;
      if (!code) return;

      navigator.clipboard.writeText(code.textContent).then(() => {
        button.innerHTML = '<i class="fa-solid fa-check"></i>';
        setTimeout(() => {
          button.innerHTML = '<i class="fa-solid fa-copy"></i>';
        }, 1000);
      });
    });
  });

  const filterRequests = new Map();

  const highlight = (code) => {
    if (!window.hljs) return;
    delete code.dataset.highlighted;
    window.hljs.highlightElement(code);
  };

  const buildUrl = (form) => {
    const fields = [...form.querySelectorAll("[name]")];
    const valueOf = (field) => encodeURIComponent(field.value.trim());
    let pathname = form.dataset.path;
    fields
      .filter((field) => field.dataset.in === "path")
      .forEach((field) => { pathname = pathname.replace(`{${field.name}}`, valueOf(field)); });
    const query = fields
      .filter((field) => field.dataset.in === "query" && field.value.trim())
      .map((field) => `${field.name}=${valueOf(field).replace(/%2C/g, ",")}`);
    return form.dataset.server + pathname + (query.length ? `?${query.join("&")}` : "");
  };

  // Filter values change with the language, so they come from the API when needed.
  const loadFilters = async (form) => {
    const selects = [...form.querySelectorAll("[data-filter]")];
    if (!selects.length) return;
    const lang = form.elements.lang.value || "en";
    if (form.dataset.filterLanguage === lang) return;
    form.dataset.filterLanguage = lang;

    const url = `${form.dataset.server}/api/exercises/filters?lang=${lang}`;
    if (!filterRequests.has(url)) {
      filterRequests.set(url, fetch(url).then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      }));
    }
    try {
      const filters = await filterRequests.get(url);
      if (form.dataset.filterLanguage !== lang) return;
      selects.forEach((select) => {
        select.length = 1;
        filters[select.name].forEach((value) => select.add(new Option(value, value)));
      });
      updateSnippets(form);
    } catch {
      filterRequests.delete(url);
      delete form.dataset.filterLanguage;
    }
  };

  const updateSnippets = (form) => {
    const url = buildUrl(form);
    form.closest(".reference").querySelectorAll("[data-snippet]").forEach((code) => {
      code.textContent = code.dataset.snippet.replace("%URL%", () => url);
      highlight(code);
    });
  };

  const showMessage = (result, message) => {
    result.hidden = false;
    result.textContent = message;
  };

  const showResponse = async (result, url) => {
    const startedAt = performance.now();
    const response = await fetch(url);
    const type = response.headers.get("content-type") || "";
    const body = type.startsWith("image/") ? await response.blob() : await response.text();
    const elapsed = Math.round(performance.now() - startedAt);

    const summary = document.createElement("p");
    const status = document.createElement("span");
    status.className = `reference-status status-${String(response.status)[0]}`;
    status.textContent = response.status;
    summary.append(status, ` ${elapsed} ms`);

    let content;
    if (body instanceof Blob) {
      content = document.createElement("img");
      content.src = URL.createObjectURL(body);
      content.alt = "";
      content.onload = () => URL.revokeObjectURL(content.src);
    } else {
      const code = document.createElement("code");
      const isJson = type.includes("json");
      code.className = isJson ? "language-json" : "language-plaintext";
      code.textContent = isJson ? JSON.stringify(JSON.parse(body), null, 2) : body;
      highlight(code);
      content = document.createElement("pre");
      content.append(code);
    }
    result.replaceChildren(summary, content);
  };

  document.querySelectorAll(".reference-try").forEach((form) => {
    const result = form.querySelector(".reference-result");
    const button = form.querySelector('[type="submit"]');

    form.querySelector("details")?.addEventListener("toggle", () => loadFilters(form));
    form.addEventListener("input", (event) => {
      if (event.target.name === "lang") {
        // Values in the previous language would be rejected.
        form.querySelectorAll("[data-filter]").forEach((select) => { select.length = 1; });
        loadFilters(form);
      }
      updateSnippets(form);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const missing = [...form.querySelectorAll("[required]")].find((field) => !field.value.trim());
      if (missing) {
        form.querySelector("details").open = true;
        showMessage(result, result.dataset.missing);
        missing.focus();
        return;
      }

      button.disabled = true;
      showMessage(result, result.dataset.loading);
      try {
        await showResponse(result, buildUrl(form));
      } catch {
        showMessage(result, result.dataset.failed);
      } finally {
        button.disabled = false;
      }
    });
  });
});
