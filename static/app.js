let servicesData = [];
const collapsedServices = new Set();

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
  if (!p || p < 1024 || p > 65535)
    return alert("Puerto inválido (1024 - 65535)");
  fetch("/_admin/api/settings/port", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferred_port: p }),
  }).then(() =>
    alert(
      "Puerto preferido guardado. Se aplicará la próxima vez que reinicies DittoMock.",
    ),
  );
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
        (k) => !(typeof c.body_schema[k] === "string" && c.body_schema[k].trim().endsWith("?")),
      ).length;
      parts.push(
        `<span class="badge bg-label">Schema: ${keys.length} campos (${reqCount} req.)</span>`,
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
      parts.push(`Exige: <code>${legacy.join(", ")}</code>`);
    }
    if (c.body_schema) {
      parts.push(`<span class="badge bg-label">JSON Schema</span>`);
    }
  }
  if (c.require_file) {
    parts.push(`<code>+ Archivo</code>`);
  }
  return parts.length
    ? parts.join(" &nbsp;|&nbsp; ")
    : '<span style="color:var(--muted);">Sin restricciones de entrada</span>';
}

function renderBoard() {
  const div = document.getElementById("boardContainer");
  const q = (document.getElementById("boardSearchInput")?.value || "")
    .toLowerCase()
    .trim();

  if (!servicesData.length) {
    div.innerHTML =
      '<div class="card"><p>No hay servicios cargados. Ve a <strong>Nuevo Servicio / Endpoint</strong> para dar de alta tu primer mock.</p></div>';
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
                    <button class="btn-sm btn-ghost" onclick="event.stopPropagation(); openServiceModal('${svcEncoded}')">✏️ Info / Editar</button>
                    <button class="btn-sm btn-danger" onclick="event.stopPropagation(); delService(${s.id})">Eliminar</button>
                </div>
            </div>
            <div class="svc-body ${isCollapsed ? "collapsed" : ""}">`;

    if (!filteredEps.length) {
      html +=
        '<p style="color:var(--muted); margin-top:12px;">Sin endpoints configurados en este microservicio.</p>';
    } else {
      html +=
        '<table><tr><th style="width:36%;">Endpoint & Contrato Entrada</th><th style="width:24%;">Modo de Respuesta</th><th style="width:40%;">Respuestas Configuradas (Clic para activar)</th></tr>';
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
                      <span style="color:#f87171; margin-left:4px;" title="Eliminar respuesta" onclick="event.stopPropagation(); delScenario(${sc.id})">✕</span>
                  </div>`;
        });

        const epEncoded = encodeURIComponent(JSON.stringify(ep));

        html += `<tr>
                  <td>
                      ${labelBadge}
                      <strong>[${ep.method}]</strong> <code>${ep.path_pattern}</code><br>
                      <div style="margin-top:5px;"><small>${contractTxt}</small></div>
                      <div style="margin-top:8px; display:flex; gap:6px;">
                          <button class="btn-sm btn-warn" onclick="openEditModal('${epEncoded}')">✏️ Editar Endpoint / Respuestas</button>
                          <button class="btn-sm btn-danger" onclick="delEndpoint(${ep.id})">🗑️ Borrar</button>
                      </div>
                  </td>
                  <td>
                      <div class="mode-bar">
                          <button class="mode-btn ${ep.mode === "fixed" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'fixed', ${ep.active_scenario_id})">🎯 Fijo</button>
                          <button class="mode-btn ${ep.mode === "errors_only" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'errors_only', null)">💥 Errores</button>
                          <button class="mode-btn ${ep.mode === "random" ? "selected" : ""}" onclick="setBehavior(${ep.id}, 'random', null)">🎲 Random</button>
                      </div>
                      <small style="color:var(--muted);">
                          ${ep.mode === "fixed" ? "Devuelve siempre el escenario con ✅" : ""}
                          ${ep.mode === "errors_only" ? "Alterna solo entre status >= 400" : ""}
                          ${ep.mode === "random" ? "Alterna aleatoriamente entre todos" : ""}
                      </small>
                  </td>
                  <td>${pills || '<em style="color:var(--muted);">Sin respuestas. Haz clic en Editar para agregar.</em>'}</td>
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

  if (!name) return alert("El nombre del microservicio es obligatorio.");

  fetch(`/_admin/api/services/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description: description || null }),
  })
    .then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || "Error al actualizar");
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
    return alert("Ingresa al menos un prefijo anterior o un nuevo Base Path.");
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
      alert(`Se actualizaron ${res.updated} endpoints.`);
    });
}

/* --- Helpers para tabla dinámica de campos (estilo Postman) --- */
function addKvRow(tbodyId, key = "", required = true, matchValue = "") {
  const tbody = document.getElementById(tbodyId);
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" class="kv-key" placeholder="ej: usuario" value="${key.replace(/"/g, "&quot;")}" /></td>
    <td style="text-align:center; vertical-align:middle;"><input type="checkbox" class="kv-req" style="width:auto;" ${required ? "checked" : ""} /></td>
    <td><input type="text" class="kv-val" placeholder="vacío = cualquier valor" value="${matchValue.replace(/"/g, "&quot;")}" /></td>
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
    container.innerHTML =
      '<p style="color:var(--muted);">Este endpoint todavía no tiene respuestas configuradas.</p>';
    return;
  }
  let h = "";
  scenarios.forEach((sc) => {
    const prettyBody = JSON.stringify(sc.response_body || {}, null, 2);
    h += `<div class="scenario-edit-card" id="sc_card_${sc.id}">
      <div class="grid-3">
        <div>
          <label style="margin-top:0;">Nombre del escenario:</label>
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
      <label>Payload JSON de Respuesta:</label>
      <textarea id="edit_sc_body_${sc.id}" rows="5">${prettyBody}</textarea>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:8px;">
        <button type="button" class="btn-sm btn-danger" onclick="deleteScenarioFromModal(${sc.id})">🗑️ Eliminar</button>
        <button type="button" class="btn-sm" onclick="saveScenarioEdit(${sc.id})">💾 Guardar esta Respuesta</button>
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
      return alert("El Esquema JSON del body tiene un error de sintaxis.");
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
    alert("Endpoint actualizado correctamente.");
  });
}

function saveScenarioEdit(scId) {
  let bodyObj = {};
  try {
    const raw = document.getElementById(`edit_sc_body_${scId}`).value.trim();
    bodyObj = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return alert("El JSON de respuesta tiene un error de sintaxis.");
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
    alert("Respuesta actualizada.");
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
    return alert("JSON inválido en la nueva respuesta.");
  }

  fetch("/_admin/api/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint_id: epId,
      name:
        document.getElementById("modal_new_sc_name").value.trim() ||
        "Nueva Respuesta",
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
  if (!confirm("¿Eliminar esta respuesta?")) return;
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
  if (!name) return alert("Ingresa un nombre");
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
    alert("Microservicio creado");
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
      return alert("El Esquema JSON del body tiene un error de sintaxis.");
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
    alert("Endpoint creado");
  });
}

function addScenario() {
  let bodyObj = {};
  try {
    const raw = document.getElementById("sc_body").value.trim();
    bodyObj = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return alert("JSON inválido en Response Body");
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
    alert("Respuesta agregada");
  });
}

function delService(id) {
  if (confirm("¿Borrar servicio y todos sus endpoints?"))
    fetch(`/_admin/api/services/${id}`, { method: "DELETE" }).then(loadAll);
}
function delEndpoint(id) {
  if (confirm("¿Borrar este endpoint?"))
    fetch(`/_admin/api/endpoints/${id}`, { method: "DELETE" }).then(loadAll);
}
function delScenario(id) {
  if (confirm("¿Borrar escenario?"))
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
        c.innerHTML = "<p>Sin tráfico registrado aún.</p>";
        return;
      }
      let h = `<table>
          <tr>
              <th style="width: 8%;">Hora</th>
              <th style="width: 8%;">Status</th>
              <th style="width: 26%;">Endpoint</th>
              <th style="width: 40%;">Body / Form</th>
              <th style="width: 18%;">Archivos</th>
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
    return alert("Ingresa una URL de Swagger o pega el JSON.");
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
      if (!r.ok) throw new Error(data.detail || "Error al importar");
      return data;
    })
    .then((res) => {
      document.getElementById("imp_url").value = "";
      document.getElementById("imp_raw_json").value = "";
      document.getElementById("imp_base_path").value = "";
      loadAll();
      alert(
        `Importación (${res.format}) exitosa:\n` +
          `• Endpoints creados: ${res.endpoints_created}\n` +
          `• Escenarios generados: ${res.scenarios_created}`,
      );
    })
    .catch((err) => alert("No se pudo importar: " + err.message));
}

window.addEventListener("click", (e) => {
  if (e.target.id === "editModal") closeEditModal();
  if (e.target.id === "serviceModal") closeServiceModal();
});

window.onload = () => {
  loadAll();
  toggleBodyInputMode("create");
};