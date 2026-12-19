let servicesData = [];
const collapsedServices = new Set();
let currentLang = "es";

const I18N = {
  es: {
    "common.save": "Guardar",
    "common.cancel": "Cancelar",
    "common.loading": "Cargando...",
    "header.active_port": "Puerto activo:",
    "header.preferred": "Preferido:",
    "tabs.board": "🎛️ Endpoints y Control",
    "tabs.config": "➕ Nuevo Servicio / Endpoint",
    "tabs.logs": "🕵️ Monitor de Tráfico",
    "board.search_placeholder":
      "🔍 Filtrar por microservicio, etiqueta (ej: AUTH, ORDERS), ruta o método...",
    "board.expand_all": "Expandir todos",
    "board.collapse_all": "Colapsar todos",
    "board.empty_services":
      "No hay servicios cargados. Ve a <strong>Nuevo Servicio / Endpoint</strong> para dar de alta tu primer mock.",
    "board.no_endpoints": "Sin endpoints configurados en este microservicio.",
    "board.col_endpoint": "Endpoint & Contrato Entrada",
    "board.col_mode": "Modo de Respuesta",
    "board.col_responses": "Respuestas Configuradas (Clic para activar)",
    "board.edit_info": "✏️ Info / Editar",
    "board.delete": "Eliminar",
    "board.edit_ep": "✏️ Editar Endpoint / Respuestas",
    "board.trash": "🗑️ Borrar",
    "board.mode_fixed": "🎯 Fijo",
    "board.mode_errors": "💥 Errores",
    "board.mode_random": "🎲 Random",
    "board.mode_fixed_hint": "Devuelve siempre el escenario con ✅",
    "board.mode_errors_hint": "Alterna solo entre status >= 400",
    "board.mode_random_hint": "Alterna aleatoriamente entre todos",
    "board.no_responses": "Sin respuestas. Haz clic en Editar para agregar.",
    "board.no_restrictions": "Sin restricciones de entrada",
    "board.del_response_title": "Eliminar respuesta",
    "board.schema_summary": "Schema: {total} campos ({req} req.)",
    "board.requires": "Exige:",
    "board.file_badge": "+ Archivo",
    "import.title": "⚡ Importación Masiva (Swagger / OpenAPI o Postman)",
    "import.url_label":
      "URL de Swagger UI o API Docs (ej: .../swagger-ui/index.html):",
    "import.svc_name_label": "Nombre del Microservicio (opcional):",
    "import.svc_name_ph": "ej: orders-service",
    "import.base_path_label": "Base Path / Prefijo (opcional):",
    "import.base_path_ph": "ej: /orders-api",
    "import.overwrite":
      "Sobreescribir endpoints existentes si coinciden método y ruta",
    "import.raw_json_label":
      "O pega aquí el JSON crudo (Swagger/OpenAPI o Colección Postman):",
    "import.btn": "🚀 Importar Endpoints Automáticamente",
    "svc.create_title": "1. Nuevo Microservicio",
    "svc.name_label": "Nombre (ej: auth-service):",
    "svc.desc_label": "Descripción:",
    "svc.desc_ph": "Servicio de autenticación OAuth2",
    "svc.save_btn": "💾 Guardar Microservicio",
    "ep.create_title": "2. Nuevo Endpoint y Contrato de Entrada (Estilo Postman)",
    "ep.svc_label": "Microservicio:",
    "ep.label_opt": "Etiqueta / Variante (opcional):",
    "ep.label_short": "Etiqueta / Variante:",
    "ep.label_ph": "ej: Token Cliente A o Token Interno",
    "ep.label_ph_short": "ej: Token Cliente A",
    "ep.method_label": "Método HTTP:",
    "ep.path_label": "Ruta Patrón (usa {param} para Path Variables):",
    "ep.path_short": "Ruta Patrón:",
    "ep.path_ph": "ej: /auth/oauth2/token  o  /api/v1/orders/{order_id}/items",
    "ep.query_label": "📌 Query Params obligatorios (separados por coma):",
    "ep.query_ph":
      "ej: company_id, status (dejar vacío si no exige Query Params)",
    "ep.body_type_label": "📦 Tipo de Body esperado:",
    "bt.any": "Cualquiera (Flexible)",
    "bt.none": "none (Sin body)",
    "ep.kv_hint":
      "🔑 Campos esperados en el Body / Params (y valor discriminador si hay rutas repetidas):",
    "ep.kv_short": "🔑 Campos esperados en el Body / Params:",
    "ep.add_field": "+ Agregar Campo",
    "kv.key": "Key (Nombre del campo)",
    "kv.required": "¿Obligatorio?",
    "kv.value_opt":
      "Valor exacto esperado (opcional, para diferenciar variantes)",
    "kv.value_short": "Valor exacto esperado (opcional)",
    "kv.remove": "Quitar",
    "kv.key_ph": "ej: usuario",
    "kv.val_ph": "vacío = cualquier valor",
    "ep.schema_hint":
      '📝 Esquema JSON esperado en el Body (usa "string", "integer", "long", "number", "double", "boolean", "date", "datetime", "uuid"; agrega <code>?</code> para opcionales):',
    "ep.req_file": "Exigir archivo adjunto (multipart/form-data)",
    "ep.save_btn": "💾 Guardar Endpoint",
    "sc.create_title": "3. Agregar Respuesta / Escenario (200, 400, 500...)",
    "sc.ep_label": "Endpoint:",
    "sc.name_label": "Nombre identificador:",
    "sc.name_ph": "ej: Respuesta OK 200 o Error Credenciales",
    "sc.body_label": "Payload JSON de Respuesta:",
    "sc.save_btn": "💾 Guardar Respuesta",
    "logs.title": "📥 Últimas Peticiones Recibidas",
    "logs.refresh": "Refrescar",
    "logs.empty": "Sin tráfico registrado aún.",
    "logs.col_time": "Hora",
    "logs.col_status": "Status",
    "logs.col_endpoint": "Endpoint",
    "logs.col_body": "Body / Form",
    "logs.col_files": "Archivos",
    "modal.edit_title": "✏️ Editar Endpoint y Respuestas",
    "modal.save_ep": "💾 Guardar Cambios del Endpoint",
    "modal.sc_title": "🎯 Respuestas / Escenarios del Endpoint",
    "modal.new_sc_btn": "+ Nueva Respuesta aquí",
    "modal.sc_name": "Nombre:",
    "modal.sc_name_ph": "ej: Respuesta OK",
    "modal.sc_json": "JSON de Respuesta:",
    "modal.add_sc_btn": "Agregar Respuesta",
    "modal.no_sc": "Este endpoint todavía no tiene respuestas configuradas.",
    "modal.sc_label": "Nombre del escenario:",
    "modal.sc_save": "💾 Guardar esta Respuesta",
    "modal.sc_delete": "🗑️ Eliminar",
    "svc_modal.title": "📦 Información y Edición de Microservicio",
    "svc_modal.name_label": "Nombre del Microservicio:",
    "svc_modal.desc_label": "Descripción completa:",
    "svc_modal.desc_ph": "Descripción funcional del microservicio...",
    "svc_modal.save_btn": "💾 Guardar Cambios",
    "svc_modal.prefix_title": "🔗 Cambio Masivo de Base Path / Prefijo",
    "svc_modal.prefix_desc":
      "Actualiza de una sola vez el prefijo de ruta de todos los endpoints de este servicio.",
    "svc_modal.old_prefix": "Prefijo anterior a quitar (opcional):",
    "svc_modal.new_prefix": "Nuevo Base Path a anteponer:",
    "svc_modal.apply_prefix": "⚡ Aplicar Prefijo a Todos sus Endpoints",
    "alert.invalid_port": "Puerto inválido (1024 - 65535)",
    "alert.port_saved":
      "Puerto preferido guardado. Se aplicará la próxima vez que reinicies DittoMock.",
    "alert.svc_name_req": "El nombre del microservicio es obligatorio.",
    "alert.update_error": "Error al actualizar",
    "alert.prefix_req":
      "Ingresa al menos un prefijo anterior o un nuevo Base Path.",
    "alert.prefix_updated": "Se actualizaron {count} endpoints.",
    "alert.schema_syntax":
      "El Esquema JSON del body tiene un error de sintaxis.",
    "alert.ep_updated": "Endpoint actualizado correctamente.",
    "alert.resp_syntax": "El JSON de respuesta tiene un error de sintaxis.",
    "alert.resp_updated": "Respuesta actualizada.",
    "alert.new_resp_invalid": "JSON inválido en la nueva respuesta.",
    "alert.confirm_del_resp": "¿Eliminar esta respuesta?",
    "alert.enter_name": "Ingresa un nombre",
    "alert.svc_created": "Microservicio creado",
    "alert.ep_created": "Endpoint creado",
    "alert.resp_body_invalid": "JSON inválido en Response Body",
    "alert.resp_added": "Respuesta agregada",
    "alert.confirm_del_svc": "¿Borrar servicio y todos sus endpoints?",
    "alert.confirm_del_ep": "¿Borrar este endpoint?",
    "alert.confirm_del_sc": "¿Borrar escenario?",
    "alert.imp_missing": "Ingresa una URL de Swagger o pega el JSON.",
    "alert.imp_error": "Error al importar",
    "alert.imp_ok":
      "Importación ({format}) exitosa:\n• Endpoints creados: {eps}\n• Escenarios generados: {scs}",
    "alert.imp_failed": "No se pudo importar: {msg}",
    "alert.lang_restart":
      "Idioma guardado. El menú de la bandeja del sistema se actualizará la próxima vez que reinicies DittoMock.",
  },
  en: {
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.loading": "Loading...",
    "header.active_port": "Active port:",
    "header.preferred": "Preferred:",
    "tabs.board": "🎛️ Endpoints & Control",
    "tabs.config": "➕ New Service / Endpoint",
    "tabs.logs": "🕵️ Traffic Monitor",
    "board.search_placeholder":
      "🔍 Filter by microservice, label (e.g., AUTH, ORDERS), path, or method...",
    "board.expand_all": "Expand all",
    "board.collapse_all": "Collapse all",
    "board.empty_services":
      "No services loaded. Go to <strong>New Service / Endpoint</strong> to create your first mock.",
    "board.no_endpoints": "No endpoints configured in this microservice.",
    "board.col_endpoint": "Endpoint & Input Contract",
    "board.col_mode": "Response Mode",
    "board.col_responses": "Configured Responses (Click to activate)",
    "board.edit_info": "✏️ Info / Edit",
    "board.delete": "Delete",
    "board.edit_ep": "✏️ Edit Endpoint / Responses",
    "board.trash": "🗑️ Delete",
    "board.mode_fixed": "🎯 Fixed",
    "board.mode_errors": "💥 Errors",
    "board.mode_random": "🎲 Random",
    "board.mode_fixed_hint": "Always returns the scenario marked with ✅",
    "board.mode_errors_hint": "Cycles only through status >= 400",
    "board.mode_random_hint": "Cycles randomly through all scenarios",
    "board.no_responses": "No responses yet. Click Edit to add one.",
    "board.no_restrictions": "No input restrictions",
    "board.del_response_title": "Delete response",
    "board.schema_summary": "Schema: {total} fields ({req} req.)",
    "board.requires": "Requires:",
    "board.file_badge": "+ File",
    "import.title": "⚡ Bulk Import (Swagger / OpenAPI or Postman)",
    "import.url_label":
      "Swagger UI or API Docs URL (e.g., .../swagger-ui/index.html):",
    "import.svc_name_label": "Microservice Name (optional):",
    "import.svc_name_ph": "e.g., orders-service",
    "import.base_path_label": "Base Path / Prefix (optional):",
    "import.base_path_ph": "e.g., /orders-api",
    "import.overwrite":
      "Overwrite existing endpoints if method and path match",
    "import.raw_json_label":
      "Or paste raw JSON here (Swagger/OpenAPI or Postman Collection):",
    "import.btn": "🚀 Auto-Import Endpoints",
    "svc.create_title": "1. New Microservice",
    "svc.name_label": "Name (e.g., auth-service):",
    "svc.desc_label": "Description:",
    "svc.desc_ph": "OAuth2 authentication service",
    "svc.save_btn": "💾 Save Microservice",
    "ep.create_title": "2. New Endpoint & Input Contract (Postman-style)",
    "ep.svc_label": "Microservice:",
    "ep.label_opt": "Label / Variant (optional):",
    "ep.label_short": "Label / Variant:",
    "ep.label_ph": "e.g., Client A Token or Internal Token",
    "ep.label_ph_short": "e.g., Client A Token",
    "ep.method_label": "HTTP Method:",
    "ep.path_label": "Path Pattern (use {param} for Path Variables):",
    "ep.path_short": "Path Pattern:",
    "ep.path_ph": "e.g., /auth/oauth2/token  or  /api/v1/orders/{order_id}/items",
    "ep.query_label": "📌 Required Query Params (comma-separated):",
    "ep.query_ph":
      "e.g., company_id, status (leave empty if no Query Params required)",
    "ep.body_type_label": "📦 Expected Body Type:",
    "bt.any": "Any (Flexible)",
    "bt.none": "none (No body)",
    "ep.kv_hint":
      "🔑 Expected Body / Params fields (and discriminator value for duplicate routes):",
    "ep.kv_short": "🔑 Expected Body / Params fields:",
    "ep.add_field": "+ Add Field",
    "kv.key": "Key (Field name)",
    "kv.required": "Required?",
    "kv.value_opt":
      "Exact expected value (optional, to differentiate variants)",
    "kv.value_short": "Exact expected value (optional)",
    "kv.remove": "Remove",
    "kv.key_ph": "e.g., username",
    "kv.val_ph": "empty = any value",
    "ep.schema_hint":
      '📝 Expected JSON Body Schema (use "string", "integer", "long", "number", "double", "boolean", "date", "datetime", "uuid"; add <code>?</code> for optional):',
    "ep.req_file": "Require file attachment (multipart/form-data)",
    "ep.save_btn": "💾 Save Endpoint",
    "sc.create_title": "3. Add Response / Scenario (200, 400, 500...)",
    "sc.ep_label": "Endpoint:",
    "sc.name_label": "Scenario name:",
    "sc.name_ph": "e.g., OK 200 Response or Invalid Credentials",
    "sc.body_label": "Response JSON Payload:",
    "sc.save_btn": "💾 Save Response",
    "logs.title": "📥 Recent Incoming Requests",
    "logs.refresh": "Refresh",
    "logs.empty": "No traffic recorded yet.",
    "logs.col_time": "Time",
    "logs.col_status": "Status",
    "logs.col_endpoint": "Endpoint",
    "logs.col_body": "Body / Form",
    "logs.col_files": "Files",
    "modal.edit_title": "✏️ Edit Endpoint & Responses",
    "modal.save_ep": "💾 Save Endpoint Changes",
    "modal.sc_title": "🎯 Endpoint Responses / Scenarios",
    "modal.new_sc_btn": "+ New Response here",
    "modal.sc_name": "Name:",
    "modal.sc_name_ph": "e.g., OK Response",
    "modal.sc_json": "Response JSON:",
    "modal.add_sc_btn": "Add Response",
    "modal.no_sc": "This endpoint has no configured responses yet.",
    "modal.sc_label": "Scenario name:",
    "modal.sc_save": "💾 Save this Response",
    "modal.sc_delete": "🗑️ Delete",
    "svc_modal.title": "📦 Microservice Info & Edit",
    "svc_modal.name_label": "Microservice Name:",
    "svc_modal.desc_label": "Full description:",
    "svc_modal.desc_ph": "Functional description of the microservice...",
    "svc_modal.save_btn": "💾 Save Changes",
    "svc_modal.prefix_title": "🔗 Bulk Base Path / Prefix Update",
    "svc_modal.prefix_desc":
      "Update the route prefix for all endpoints in this service at once.",
    "svc_modal.old_prefix": "Old prefix to remove (optional):",
    "svc_modal.new_prefix": "New Base Path to prepend:",
    "svc_modal.apply_prefix": "⚡ Apply Prefix to All Endpoints",
    "alert.invalid_port": "Invalid port (1024 - 65535)",
    "alert.port_saved":
      "Preferred port saved. It will apply the next time you restart DittoMock.",
    "alert.svc_name_req": "Microservice name is required.",
    "alert.update_error": "Error updating",
    "alert.prefix_req":
      "Enter at least an old prefix or a new Base Path.",
    "alert.prefix_updated": "Updated {count} endpoints.",
    "alert.schema_syntax": "The Body JSON Schema has a syntax error.",
    "alert.ep_updated": "Endpoint updated successfully.",
    "alert.resp_syntax": "The response JSON has a syntax error.",
    "alert.resp_updated": "Response updated.",
    "alert.new_resp_invalid": "Invalid JSON in the new response.",
    "alert.confirm_del_resp": "Delete this response?",
    "alert.enter_name": "Enter a name",
    "alert.svc_created": "Microservice created",
    "alert.ep_created": "Endpoint created",
    "alert.resp_body_invalid": "Invalid JSON in Response Body",
    "alert.resp_added": "Response added",
    "alert.confirm_del_svc": "Delete service and all its endpoints?",
    "alert.confirm_del_ep": "Delete this endpoint?",
    "alert.confirm_del_sc": "Delete scenario?",
    "alert.imp_missing": "Enter a Swagger URL or paste the JSON.",
    "alert.imp_error": "Import error",
    "alert.imp_ok":
      "Import ({format}) successful:\n• Endpoints created: {eps}\n• Scenarios generated: {scs}",
    "alert.imp_failed": "Could not import: {msg}",
    "alert.lang_restart":
      "Language saved. The system tray menu will update the next time you restart DittoMock.",
  },
};

function t(key, vars = {}) {
  const dict = I18N[currentLang] || I18N.es;
  let str = dict[key] || I18N.es[key] || key;
  Object.keys(vars).forEach((k) => {
    str = str.replace(new RegExp(`\\{${k}\\}`, "g"), vars[k]);
  });
  return str;
}

function applyTranslations() {
  document.documentElement.lang = currentLang;
  const sel = document.getElementById("langSelect");
  if (sel) sel.value = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    el.innerHTML = t(key);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    el.placeholder = t(key);
  });

  if (servicesData.length) {
    renderBoard();
  }
  const logsTab = document.getElementById("tab-logs");
  if (logsTab && logsTab.classList.contains("active")) {
    loadLogs();
  }
}

function loadLanguage() {
  return fetch("/_admin/api/settings/language")
    .then((r) => (r.ok ? r.json() : { language: "es" }))
    .then((d) => {
      currentLang = d.language === "en" ? "en" : "es";
      applyTranslations();
    })
    .catch(() => {
      currentLang = "es";
      applyTranslations();
    });
}

function changeLanguage(lang) {
  currentLang = lang === "en" ? "en" : "es";
  applyTranslations();
  fetch("/_admin/api/settings/language", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language: currentLang }),
  }).then(() => alert(t("alert.lang_restart")));
}

function switchTab(id, btn) {
  document
    .querySelectorAll(".tab-content")
    .forEach((e) => e.classList.remove("active"));
  document
    .querySelectorAll(".tab-btn")
    .forEach((e) => e.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  btn.classList.add("active");
  if (id === "tab-board") loadAll();
  if (id === "tab-logs") loadLogs();
}

function loadPortInfo() {
  fetch("/_admin/api/settings/port")
    .then((r) => r.json())
    .then((d) => {
      document.getElementById("activePortBadge").innerText =
        `localhost:${d.active_port}`;
      document.getElementById("prefPortInput").value = d.preferred_port;
    });
}

function savePort() {
  const p = parseInt(document.getElementById("prefPortInput").value);
  if (!p || p < 1024 || p > 65535) return alert(t("alert.invalid_port"));
  fetch("/_admin/api/settings/port", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferred_port: p }),
  }).then(() => alert(t("alert.port_saved")));
}

function loadAll() {
  loadPortInfo();
  fetch("/_admin/api/services")
    .then((r) => r.json())
    .then((data) => {
      servicesData = data;
      renderBoard();
      fillSelects();
    });
}

function toggleServiceCollapse(svcId) {
  if (collapsedServices.has(svcId)) {
    collapsedServices.delete(svcId);
  } else {
    collapsedServices.add(svcId);
  }
  renderBoard();
}

function toggleAllServices(collapse) {
  servicesData.forEach((s) => {
    if (collapse) collapsedServices.add(s.id);
    else collapsedServices.delete(s.id);
  });
  renderBoard();
}

function renderContractSummary(ep) {
  const c = ep.expected_input || {};
  const parts = [];
  const bt = c.body_type || "any";
  if (bt !== "any") {
    parts.push(`<span class="badge bg-type">${bt}</span>`);
  }
  const qParams = c.query_params || [];
  if (qParams.length) {
    parts.push(`Query: <code>${qParams.join(", ")}</code>`);
  }
  const bFields = c.body_fields || [];
  const legacy = c.required_fields || [];
  if (bt === "raw" && c.body_schema) {
    const keys = Object.keys(c.body_schema);
    if (keys.length) {
      const reqCount = keys.filter(
        (k) =>
          !(
            typeof c.body_schema[k] === "string" &&
            c.body_schema[k].trim().endsWith("?")
          ),
      ).length;
      parts.push(
        `<span class="badge bg-label">${t("board.schema_summary", { total: keys.length, req: reqCount })}</span>`,
      );
    } else {
      parts.push(`<span class="badge bg-label">JSON Schema</span>`);
    }
  } else {
    if (bFields.length) {
      const desc = bFields
        .map(
          (f) =>
            `${f.key}${f.required ? "*" : ""}${f.match_value ? `="${f.match_value}"` : ""}`,
        )
        .join(", ");
      parts.push(`Body: <code>${desc}</code>`);
    } else if (legacy.length) {
      parts.push(`${t("board.requires")} <code>${legacy.join(", ")}</code>`);
    }
    if (c.body_schema) {
      parts.push(`<span class="badge bg-label">JSON Schema</span>`);
    }
  }
  if (c.require_file) {
    parts.push(`<code>${t("board.file_badge")}</code>`);
  }
  return parts.length
    ? parts.join(" &nbsp;|&nbsp; ")
    : `<span style="color:var(--muted);">${t("board.no_restrictions")}</span>`;
}

function renderBoard() {
  const div = document.getElementById("boardContainer");
  const q = (document.getElementById("boardSearchInput")?.value || "")
    .toLowerCase()
    .trim();

  if (!servicesData.length) {
    div.innerHTML = `<div class="card"><p>${t("board.empty_services")}</p></div>`;
    return;
  }

  let html = "";
  servicesData.forEach((s) => {
    const svcMatches =
      s.name.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q);
    const filteredEps = q
      ? s.endpoints.filter(
          (ep) =>
            svcMatches ||
            ep.path_pattern.toLowerCase().includes(q) ||
            ep.method.toLowerCase().includes(q) ||
            (ep.label || "").toLowerCase().includes(q),
        )
      : s.endpoints;

    if (q && !svcMatches && !filteredEps.length) return;

    const isCollapsed = !q && collapsedServices.has(s.id);
    const arrow = isCollapsed ? "▶" : "▼";

    const svcEncoded = encodeURIComponent(
      JSON.stringify({ id: s.id, name: s.name, description: s.description || "" }),
    );

    html += `<div class="card">
            <div class="svc-header" onclick="toggleServiceCollapse(${s.id})">
                <div class="svc-title-wrap">
                    <h2>
                        <span style="font-size:14px;">${arrow}</span>
                        <span>📦 ${s.name}</span>
                        <span class="badge" style="background:#0f172a; border:1px solid var(--border); color:var(--accent);">
                            ${s.endpoints.length} endpoint${s.endpoints.length === 1 ? "" : "s"}
                        </span>
                    </h2>
                    <span class="svc-desc" title="${(s.description || "").replace(/"/g, "&quot;")}">${s.description || ""}</span>
                </div>
                <div class="svc-actions">
                    <button class="btn-sm btn-ghost" onclick="event.stopPropagation(); openServiceModal('${svcEncoded}')">${t("board.edit_info")}</button>
                    <button class="btn-sm btn-danger" onclick="event.stopPropagation(); delService(${s.id})">${t("board.delete")}</button>
                </div>
            </div>
            <div class="svc-body ${isCollapsed ? "collapsed" : ""}">`;

    if (!filteredEps.length) {
      html += `<p style="color:var(--muted); margin-top:12px;">${t("board.no_endpoints")}</p>`;
    } else {
      html += `<table><tr><th style="width:36%;">${t("board.col_endpoint")}</th><th style="width:24%;">${t("board.col_mode")}</th><th style="width:40%;">${t("board.col_responses")}</th></tr>`;
      filteredEps.forEach((ep) => {
        const labelBadge = ep.label
          ? `<span class="badge bg-label" style="margin-bottom:4px;">🏷️ ${ep.label}</span><br>`
          : "";
        const contractTxt = renderContractSummary(ep);

        let pills = "";
        ep.scenarios.forEach((sc) => {
          const active =
            ep.mode === "fixed" && sc.id === ep.active_scenario_id;
          const badgeCls = sc.status_code >= 400 ? "bg-400" : "bg-200";
          pills += `<div class="pill ${active ? "active" : ""}" onclick="setBehavior(${ep.id}, 'fixed', ${sc.id})">
                      <span class="badge ${badgeCls}">${sc.status_code}</span>
                      <span>${sc.name}</span>
                      ${active ? "✅" : ""}
                      <span style="color:#f87171; margin-left:4px;" title="${t("board.del_response_title")}" onclick="event.stopPropagation(); delScenario(${sc.id})">✕</span>
                  </div>`;
        });

        const epEncoded = encodeURIComponent(JSON.stringify(ep));

        html += `<tr>
                  <td>
                      ${labelBadge}
                      <strong>[${ep.method}]</strong> <code>${ep.path_pattern}</code><br>
                      <div style="margin-top:5px;"><small>${contractTxt}</small></div>
                      <div style="margin-top:8px; display:flex; gap:6px;">
                          <button class="btn-sm btn-warn" onclick="openEditModal('${epEncoded}')">${t("board.edit_ep")}</button>
                          <button class="btn-sm btn-danger" onclick="delEndpoint(${ep.id})">${t("board.trash")}</button>
                      </div>
                  </td>
                  <td>
                      <div class="mode-bar">
                          <button class="mode-btn ${ep.mode === "fixed" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'fixed', ${ep.active_scenario_id})">${t("board.mode_fixed")}</button>
                          <button class="mode-btn ${ep.mode === "errors_only" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'errors_only', null)">${t("board.mode_errors")}</button>
                          <button class="mode-btn ${ep.mode === "random" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'random', null)">${t("board.mode_random")}</button>
                      </div>
                      <small style="color:var(--muted);">
                          ${ep.mode === "fixed" ? t("board.mode_fixed_hint") : ""}
                          ${ep.mode === "errors_only" ? t("board.mode_errors_hint") : ""}
                          ${ep.mode === "random" ? t("board.mode_random_hint") : ""}
                      </small>
                  </td>
                  <td>${pills || `<em style="color:var(--muted);">${t("board.no_responses")}</em>`}</td>
              </tr>`;
      });
      html += "</table>";
    }
    html += "</div></div>";
  });
  div.innerHTML = html;
}

/* --- Modal de Info y Edición de Microservicio --- */
function openServiceModal(svcEncoded) {
  const svc = JSON.parse(decodeURIComponent(svcEncoded));
  document.getElementById("edit_svc_id").value = svc.id;
  document.getElementById("edit_svc_name").value = svc.name;
  document.getElementById("edit_svc_desc").value = svc.description || "";
  document.getElementById("svc_old_prefix").value = "";
  document.getElementById("svc_new_prefix").value = "";
  document.getElementById("serviceModal").classList.add("open");
}

function closeServiceModal() {
  document.getElementById("serviceModal").classList.remove("open");
}

function saveServiceEdit() {
  const id = document.getElementById("edit_svc_id").value;
  const name = document.getElementById("edit_svc_name").value.trim();
  const description = document.getElementById("edit_svc_desc").value.trim();

  if (!name) return alert(t("alert.svc_name_req"));

  fetch(`/_admin/api/services/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description: description || null }),
  })
    .then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || t("alert.update_error"));
      return data;
    })
    .then(() => {
      closeServiceModal();
      loadAll();
    })
    .catch((err) => alert(err.message));
}

function applyServiceBulkPrefix() {
  const id = document.getElementById("edit_svc_id").value;
  const oldPrefix = document.getElementById("svc_old_prefix").value.trim();
  const newPrefix = document.getElementById("svc_new_prefix").value.trim();

  if (!oldPrefix && !newPrefix) {
    return alert(t("alert.prefix_req"));
  }

  fetch(`/_admin/api/services/${id}/bulk-prefix`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      old_prefix: oldPrefix,
      new_prefix: newPrefix,
    }),
  })
    .then((r) => r.json())
    .then((res) => {
      closeServiceModal();
      loadAll();
      alert(t("alert.prefix_updated", { count: res.updated }));
    });
}

/* --- Helpers para tabla dinámica de campos (estilo Postman) --- */
function addKvRow(tbodyId, key = "", required = true, matchValue = "") {
  const tbody = document.getElementById(tbodyId);
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" class="kv-key" placeholder="${t("kv.key_ph")}" value="${key.replace(/"/g, "&quot;")}" /></td>
    <td style="text-align:center; vertical-align:middle;"><input type="checkbox" class="kv-req" style="width:auto;" ${required ? "checked" : ""} /></td>
    <td><input type="text" class="kv-val" placeholder="${t("kv.val_ph")}" value="${matchValue.replace(/"/g, "&quot;")}" /></td>
    <td style="text-align:center; vertical-align:middle;"><button type="button" class="btn-sm btn-danger" onclick="this.closest('tr').remove()">✕</button></td>
  `;
  tbody.appendChild(tr);
}

function readKvRows(tbodyId) {
  const rows = document.querySelectorAll(`#${tbodyId} tr`);
  const fields = [];
  rows.forEach((tr) => {
    const k = tr.querySelector(".kv-key").value.trim();
    if (!k) return;
    fields.push({
      key: k,
      required: tr.querySelector(".kv-req").checked,
      match_value: tr.querySelector(".kv-val").value.trim() || null,
    });
  });
  return fields;
}

function getSelectedRadio(name) {
  const el = document.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : "any";
}

function setSelectedRadio(name, val) {
  const el =
    document.querySelector(`input[name="${name}"][value="${val}"]`) ||
    document.querySelector(`input[name="${name}"][value="any"]`);
  if (el) el.checked = true;
}

function toggleBodyInputMode(prefix) {
  const bt = getSelectedRadio(prefix === "create" ? "create_bt" : "edit_bt");
  const kvSection = document.getElementById(`${prefix}_kv_section`);
  const schemaSection = document.getElementById(`${prefix}_schema_section`);
  if (kvSection) {
    kvSection.style.display = bt === "raw" ? "none" : "block";
  }
  if (schemaSection) {
    schemaSection.style.display = bt === "raw" ? "block" : "none";
  }
}

/* --- Modal de Edición Completa --- */
function openEditModal(epEncoded) {
  const ep = JSON.parse(decodeURIComponent(epEncoded));
  document.getElementById("edit_ep_id").value = ep.id;

  const editSvcSel = document.getElementById("edit_ep_svc");
  editSvcSel.innerHTML = "";
  servicesData.forEach((s) => {
    editSvcSel.innerHTML += `<option value="${s.id}" ${s.id === ep.service_id ? "selected" : ""}>${s.name}</option>`;
  });

  document.getElementById("edit_ep_label").value = ep.label || "";
  document.getElementById("edit_ep_method").value = ep.method;
  document.getElementById("edit_ep_path").value = ep.path_pattern;

  const contract = ep.expected_input || {};
  document.getElementById("edit_ep_query_params").value = (
    contract.query_params || []
  ).join(", ");
  setSelectedRadio("edit_bt", contract.body_type || "any");

  const tbody = document.getElementById("edit_kv_tbody");
  tbody.innerHTML = "";
  if (contract.body_fields && contract.body_fields.length) {
    contract.body_fields.forEach((f) =>
      addKvRow("edit_kv_tbody", f.key, f.required, f.match_value || ""),
    );
  } else if (contract.required_fields && contract.required_fields.length) {
    contract.required_fields.forEach((k) =>
      addKvRow("edit_kv_tbody", k, true, ""),
    );
  }

  document.getElementById("edit_ep_file").checked = !!contract.require_file;

  const schemaArea = document.getElementById("edit_ep_body_schema");
  if (contract.body_schema) {
    schemaArea.value = JSON.stringify(contract.body_schema, null, 2);
  } else if (contract.body_fields && contract.body_fields.length) {
    const autoSchema = {};
    contract.body_fields.forEach((f) => {
      autoSchema[f.key] = f.match_value || (f.required ? "string" : "string?");
    });
    schemaArea.value = JSON.stringify(autoSchema, null, 2);
  } else {
    schemaArea.value = "";
  }

  toggleBodyInputMode("edit");

  document.getElementById("modalNewScenarioBox").style.display = "none";
  renderModalScenarios(ep.scenarios || []);
  document.getElementById("editModal").classList.add("open");
}

function closeEditModal() {
  document.getElementById("editModal").classList.remove("open");
}

function renderModalScenarios(scenarios) {
  const container = document.getElementById("editScenariosContainer");
  if (!scenarios.length) {
    container.innerHTML = `<p style="color:var(--muted);">${t("modal.no_sc")}</p>`;
    return;
  }
  let h = "";
  scenarios.forEach((sc) => {
    const prettyBody = JSON.stringify(sc.response_body || {}, null, 2);
    h += `<div class="scenario-edit-card" id="sc_card_${sc.id}">
      <div class="grid-3">
        <div>
          <label style="margin-top:0;">${t("modal.sc_label")}</label>
          <input type="text" id="edit_sc_name_${sc.id}" value="${sc.name.replace(/"/g, "&quot;")}" />
        </div>
        <div>
          <label style="margin-top:0;">Status HTTP:</label>
          <input type="number" id="edit_sc_status_${sc.id}" value="${sc.status_code}" />
        </div>
        <div>
          <label style="margin-top:0;">Delay (ms):</label>
          <input type="number" id="edit_sc_delay_${sc.id}" value="${sc.delay_ms}" />
        </div>
      </div>
      <label>${t("sc.body_label")}</label>
      <textarea id="edit_sc_body_${sc.id}" rows="5">${prettyBody}</textarea>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:8px;">
        <button type="button" class="btn-sm btn-danger" onclick="deleteScenarioFromModal(${sc.id})">${t("modal.sc_delete")}</button>
        <button type="button" class="btn-sm" onclick="saveScenarioEdit(${sc.id})">${t("modal.sc_save")}</button>
      </div>
    </div>`;
  });
  container.innerHTML = h;
}

function saveEndpointEdit() {
  const id = document.getElementById("edit_ep_id").value;
  const bodyType = getSelectedRadio("edit_bt");
  const qParams = document
    .getElementById("edit_ep_query_params")
    .value.split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  let bodySchema = null;
  const rawSchema = document
    .getElementById("edit_ep_body_schema")
    .value.trim();
  if (rawSchema && bodyType === "raw") {
    try {
      bodySchema = JSON.parse(rawSchema);
    } catch (e) {
      return alert(t("alert.schema_syntax"));
    }
  }

  fetch(`/_admin/api/endpoints/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: parseInt(document.getElementById("edit_ep_svc").value),
      label: document.getElementById("edit_ep_label").value.trim() || null,
      method: document.getElementById("edit_ep_method").value,
      path_pattern: document.getElementById("edit_ep_path").value,
      body_type: bodyType,
      query_params: qParams,
      body_fields: bodyType === "raw" ? [] : readKvRows("edit_kv_tbody"),
      body_schema: bodySchema,
      require_file: document.getElementById("edit_ep_file").checked,
    }),
  }).then(() => {
    loadAll();
    alert(t("alert.ep_updated"));
  });
}

function saveScenarioEdit(scId) {
  let bodyObj = {};
  try {
    const raw = document.getElementById(`edit_sc_body_${scId}`).value.trim();
    bodyObj = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return alert(t("alert.resp_syntax"));
  }

  fetch(`/_admin/api/scenarios/${scId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: document.getElementById(`edit_sc_name_${scId}`).value,
      status_code:
        parseInt(document.getElementById(`edit_sc_status_${scId}`).value) ||
        200,
      delay_ms:
        parseInt(document.getElementById(`edit_sc_delay_${scId}`).value) || 0,
      response_body: bodyObj,
    }),
  }).then(() => {
    loadAll();
    alert(t("alert.resp_updated"));
  });
}

function toggleNewModalScenarioForm() {
  const box = document.getElementById("modalNewScenarioBox");
  box.style.display = box.style.display === "none" ? "block" : "none";
}

function createScenarioFromModal() {
  const epId = parseInt(document.getElementById("edit_ep_id").value);
  let bodyObj = {};
  try {
    const raw = document.getElementById("modal_new_sc_body").value.trim();
    bodyObj = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return alert(t("alert.new_resp_invalid"));
  }

  fetch("/_admin/api/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint_id: epId,
      name:
        document.getElementById("modal_new_sc_name").value.trim() ||
        "New Response",
      status_code:
        parseInt(document.getElementById("modal_new_sc_status").value) || 200,
      delay_ms:
        parseInt(document.getElementById("modal_new_sc_delay").value) || 0,
      response_body: bodyObj,
    }),
  }).then(() => {
    document.getElementById("modal_new_sc_name").value = "";
    document.getElementById("modal_new_sc_body").value = "";
    document.getElementById("modalNewScenarioBox").style.display = "none";
    fetch("/_admin/api/services")
      .then((r) => r.json())
      .then((data) => {
        servicesData = data;
        renderBoard();
        fillSelects();
        for (const s of servicesData) {
          const found = s.endpoints.find((e) => e.id === epId);
          if (found) {
            renderModalScenarios(found.scenarios || []);
            break;
          }
        }
      });
  });
}

function deleteScenarioFromModal(scId) {
  if (!confirm(t("alert.confirm_del_resp"))) return;
  const epId = parseInt(document.getElementById("edit_ep_id").value);
  fetch(`/_admin/api/scenarios/${scId}`, { method: "DELETE" }).then(() => {
    fetch("/_admin/api/services")
      .then((r) => r.json())
      .then((data) => {
        servicesData = data;
        renderBoard();
        fillSelects();
        for (const s of servicesData) {
          const found = s.endpoints.find((e) => e.id === epId);
          if (found) {
            renderModalScenarios(found.scenarios || []);
            break;
          }
        }
      });
  });
}

function fillSelects() {
  const sSel = document.getElementById("ep_svc");
  const eSel = document.getElementById("sc_ep");
  const prevSvc = sSel.value;
  const prevEp = eSel.value;
  sSel.innerHTML = "";
  eSel.innerHTML = "";
  servicesData.forEach((s) => {
    sSel.innerHTML += `<option value="${s.id}">${s.name}</option>`;
    s.endpoints.forEach((ep) => {
      const lbl = ep.label ? ` (${ep.label})` : "";
      eSel.innerHTML += `<option value="${ep.id}">${s.name}${lbl} -> [${ep.method}] ${ep.path_pattern}</option>`;
    });
  });
  if (prevSvc) sSel.value = prevSvc;
  if (prevEp) eSel.value = prevEp;
}

function setBehavior(epId, mode, scId) {
  fetch(`/_admin/api/endpoints/${epId}/behavior`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: mode, active_scenario_id: scId }),
  }).then(() => loadAll());
}

function addService() {
  const name = document.getElementById("svc_name").value.trim();
  if (!name) return alert(t("alert.enter_name"));
  fetch("/_admin/api/services", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      description: document.getElementById("svc_desc").value,
    }),
  }).then(() => {
    document.getElementById("svc_name").value = "";
    document.getElementById("svc_desc").value = "";
    loadAll();
    alert(t("alert.svc_created"));
  });
}

function addEndpoint() {
  const bodyType = getSelectedRadio("create_bt");
  const qParams = document
    .getElementById("ep_query_params")
    .value.split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  let bodySchema = null;
  const rawSchema = document.getElementById("ep_body_schema").value.trim();
  if (rawSchema && bodyType === "raw") {
    try {
      bodySchema = JSON.parse(rawSchema);
    } catch (e) {
      return alert(t("alert.schema_syntax"));
    }
  }

  fetch("/_admin/api/endpoints", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: parseInt(document.getElementById("ep_svc").value),
      label: document.getElementById("ep_label").value.trim() || null,
      method: document.getElementById("ep_method").value,
      path_pattern: document.getElementById("ep_path").value,
      body_type: bodyType,
      query_params: qParams,
      body_fields: bodyType === "raw" ? [] : readKvRows("create_kv_tbody"),
      body_schema: bodySchema,
      require_file: document.getElementById("ep_req_file").checked,
    }),
  }).then(() => {
    document.getElementById("ep_label").value = "";
    document.getElementById("ep_path").value = "";
    document.getElementById("ep_query_params").value = "";
    document.getElementById("create_kv_tbody").innerHTML = "";
    document.getElementById("ep_body_schema").value = "";
    document.getElementById("ep_req_file").checked = false;
    setSelectedRadio("create_bt", "any");
    toggleBodyInputMode("create");
    loadAll();
    alert(t("alert.ep_created"));
  });
}

function addScenario() {
  let bodyObj = {};
  try {
    const raw = document.getElementById("sc_body").value.trim();
    bodyObj = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return alert(t("alert.resp_body_invalid"));
  }

  fetch("/_admin/api/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint_id: parseInt(document.getElementById("sc_ep").value),
      name: document.getElementById("sc_name").value,
      status_code: parseInt(document.getElementById("sc_status").value) || 200,
      delay_ms: parseInt(document.getElementById("sc_delay").value) || 0,
      response_body: bodyObj,
    }),
  }).then(() => {
    document.getElementById("sc_name").value = "";
    document.getElementById("sc_body").value = "";
    loadAll();
    alert(t("alert.resp_added"));
  });
}

function delService(id) {
  if (confirm(t("alert.confirm_del_svc")))
    fetch(`/_admin/api/services/${id}`, { method: "DELETE" }).then(loadAll);
}
function delEndpoint(id) {
  if (confirm(t("alert.confirm_del_ep")))
    fetch(`/_admin/api/endpoints/${id}`, { method: "DELETE" }).then(loadAll);
}
function delScenario(id) {
  if (confirm(t("alert.confirm_del_sc")))
    fetch(`/_admin/api/scenarios/${id}`, { method: "DELETE" }).then(loadAll);
}

function formatPayload(raw, formData) {
  if (raw) {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch (e) {
      return raw;
    }
  }
  if (formData) {
    return JSON.stringify(formData, null, 2);
  }
  return "-";
}

function loadLogs() {
  fetch("/_admin/api/logs")
    .then((r) => r.json())
    .then((logs) => {
      const c = document.getElementById("logsContainer");
      if (!logs.length) {
        c.innerHTML = `<p>${t("logs.empty")}</p>`;
        return;
      }
      let h = `<table>
          <tr>
              <th style="width: 8%;">${t("logs.col_time")}</th>
              <th style="width: 8%;">${t("logs.col_status")}</th>
              <th style="width: 26%;">${t("logs.col_endpoint")}</th>
              <th style="width: 40%;">${t("logs.col_body")}</th>
              <th style="width: 18%;">${t("logs.col_files")}</th>
          </tr>`;
      logs.forEach((l) => {
        const cls = l.status >= 400 ? "bg-400" : "bg-200";
        const bodyFormatted = formatPayload(l.raw_body, l.form_data);
        const filesFormatted = l.files_info
          ? JSON.stringify(l.files_info, null, 2)
          : "-";
        h += `<tr>
              <td>${l.received_at}</td>
              <td><span class="badge ${cls}">${l.status}</span></td>
              <td><strong>[${l.method}]</strong> <code>${l.path}</code></td>
              <td><pre>${bodyFormatted}</pre></td>
              <td><pre>${filesFormatted}</pre></td>
          </tr>`;
      });
      c.innerHTML = h + "</table>";
    });
}

function importSpec() {
  const url = document.getElementById("imp_url").value.trim();
  const rawJson = document.getElementById("imp_raw_json").value.trim();
  const svcName = document.getElementById("imp_svc_name").value.trim();
  const basePath = document.getElementById("imp_base_path").value.trim();
  const overwrite = document.getElementById("imp_overwrite").checked;

  if (!url && !rawJson) {
    return alert(t("alert.imp_missing"));
  }

  fetch("/_admin/api/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: url || null,
      raw_json: rawJson || null,
      service_name: svcName || null,
      base_path: basePath || null,
      overwrite_existing: overwrite,
    }),
  })
    .then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || t("alert.imp_error"));
      return data;
    })
    .then((res) => {
      document.getElementById("imp_url").value = "";
      document.getElementById("imp_raw_json").value = "";
      document.getElementById("imp_base_path").value = "";
      loadAll();
      alert(
        t("alert.imp_ok", {
          format: res.format,
          eps: res.endpoints_created,
          scs: res.scenarios_created,
        }),
      );
    })
    .catch((err) => alert(t("alert.imp_failed", { msg: err.message })));
}

window.addEventListener("click", (e) => {
  if (e.target.id === "editModal") closeEditModal();
  if (e.target.id === "serviceModal") closeServiceModal();
});

window.onload = () => {
  loadLanguage().finally(() => {
    loadAll();
    toggleBodyInputMode("create");
  });
};