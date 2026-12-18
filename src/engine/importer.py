import json
import re
import ssl
import urllib.error
import urllib.request
from typing import Any
from urllib.parse import urljoin, urlparse

from sqlalchemy.orm import Session

from src.db.models import Endpoint, Scenario, Service


def _build_candidate_spec_urls(raw_url: str) -> list[str]:
    clean_url = raw_url.split("#")[0].strip()
    candidates = [clean_url]

    parsed = urlparse(clean_url)
    path = parsed.path

    base_path = re.sub(
        r"(/swagger-ui(/index\.html)?|/swagger-ui\.html|/docs|/redoc)$",
        "",
        path,
        flags=re.IGNORECASE,
    ).rstrip("/")

    origin = f"{parsed.scheme}://{parsed.netloc}"
    common_suffixes = [
        "/v3/api-docs",
        "/v2/api-docs",
        "/api-docs",
        "/swagger.json",
        "/openapi.json",
        "/v3/api-docs/swagger-config",
    ]

    for suffix in common_suffixes:
        candidate = f"{origin}{base_path}{suffix}"
        if candidate not in candidates:
            candidates.append(candidate)

    return candidates


def fetch_spec_from_url(url: str) -> dict[str, Any]:
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE

    headers = {
        "User-Agent": "DittoMock-Importer/1.0",
        "Accept": "application/json, text/plain, */*",
    }

    candidates = _build_candidate_spec_urls(url)
    last_error = ""

    for candidate_url in candidates:
        try:
            req = urllib.request.Request(candidate_url, headers=headers)
            with urllib.request.urlopen(req, timeout=12, context=ssl_ctx) as resp:
                raw_text = resp.read().decode("utf-8", errors="replace").strip()
                if raw_text.startswith("<"):
                    continue

                data = json.loads(raw_text)

                if (
                    isinstance(data, dict)
                    and "urls" in data
                    and isinstance(data["urls"], list)
                    and data["urls"]
                ):
                    nested_url = data["urls"][0].get("url", "")
                    if nested_url:
                        full_nested = urljoin(candidate_url, nested_url)
                        return fetch_spec_from_url(full_nested)

                if isinstance(data, dict) and (
                    "openapi" in data or "swagger" in data or "paths" in data
                ):
                    return data

        except (urllib.error.URLError, json.JSONDecodeError, TimeoutError) as exc:
            last_error = f"{candidate_url} -> {exc}"
            continue

    raise ValueError(
        f"No se pudo obtener un JSON OpenAPI/Swagger válido desde esa URL. "
        f"Último intento: {last_error or 'la URL devolvió HTML en lugar de JSON'}"
    )


def _extract_openapi_base_path(spec: dict[str, Any]) -> str:
    # Swagger 2.0
    if spec.get("basePath"):
        return str(spec["basePath"]).strip().rstrip("/")
    # OpenAPI 3.x (servers: [{"url": "https://host/sinias"}])
    servers = spec.get("servers")
    if isinstance(servers, list) and servers:
        first_url = str(servers[0].get("url") or "").strip()
        if first_url:
            parsed = urlparse(first_url)
            if parsed.path and parsed.path != "/":
                return parsed.path.rstrip("/")
    return ""


def _apply_base_path(base_path: str, route: str) -> str:
    clean_route = route if route.startswith("/") else f"/{route}"
    if not base_path:
        return clean_route
    clean_base = "/" + base_path.strip().strip("/")
    if clean_base == "/":
        return clean_route
    if clean_route == clean_base or clean_route.startswith(clean_base + "/"):
        return clean_route
    return f"{clean_base}{clean_route}"


def _resolve_ref(spec: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(schema, dict):
        return {}
    ref = schema.get("$ref")
    if not ref or not ref.startswith("#/"):
        return schema
    parts = ref.lstrip("#/").split("/")
    current: Any = spec
    for p in parts:
        if isinstance(current, dict):
            current = current.get(p, {})
        else:
            return {}
    return current if isinstance(current, dict) else {}


def _schema_to_dittomock_body(
    spec: dict[str, Any], schema: dict[str, Any], depth: int = 0
) -> Any:
    if depth > 6 or not isinstance(schema, dict):
        return {}

    resolved = _resolve_ref(spec, schema)

    if "example" in resolved:
        return resolved["example"]

    if "allOf" in resolved:
        merged: dict[str, Any] = {}
        for sub in resolved["allOf"]:
            sub_val = _schema_to_dittomock_body(spec, sub, depth + 1)
            if isinstance(sub_val, dict):
                merged.update(sub_val)
        return merged

    schema_type = resolved.get("type")
    fmt = resolved.get("format", "")

    if schema_type == "object" or "properties" in resolved:
        props = resolved.get("properties", {})
        return {
            k: _schema_to_dittomock_body(spec, v, depth + 1) for k, v in props.items()
        }

    if schema_type == "array":
        items = resolved.get("items", {})
        return [_schema_to_dittomock_body(spec, items, depth + 1)]

    if schema_type in ("integer", "number"):
        return "float" if fmt in ("float", "double") else "number"
    if schema_type == "boolean":
        return "boolean"
    if schema_type == "string":
        if fmt == "uuid":
            return "uuid"
        if fmt == "date":
            return "date"
        if fmt in ("date-time", "datetime"):
            return "datetime"
        if "enum" in resolved and resolved["enum"]:
            return resolved["enum"][0]
        return "string"

    return "string"


def _schema_to_type_contract(
    spec: dict[str, Any],
    schema: dict[str, Any],
    is_required: bool = True,
    depth: int = 0,
) -> Any:
    if depth > 6 or not isinstance(schema, dict):
        return "string" if is_required else "string?"

    resolved = _resolve_ref(spec, schema)

    if "allOf" in resolved:
        merged: dict[str, Any] = {}
        for sub in resolved["allOf"]:
            sub_val = _schema_to_type_contract(spec, sub, True, depth + 1)
            if isinstance(sub_val, dict):
                merged.update(sub_val)
        return merged

    schema_type = resolved.get("type")
    fmt = (resolved.get("format") or "").lower()
    suffix = "" if is_required else "?"

    if schema_type == "object" or "properties" in resolved:
        props = resolved.get("properties", {})
        req_set = set(resolved.get("required", []))
        return {
            k: _schema_to_type_contract(spec, v, k in req_set, depth + 1)
            for k, v in props.items()
        }

    if schema_type == "array":
        items = resolved.get("items", {})
        return [_schema_to_type_contract(spec, items, True, depth + 1)]

    if schema_type == "integer":
        return ("long" if fmt == "int64" else "integer") + suffix
    if schema_type == "number":
        return ("double" if fmt in ("double", "float") else "number") + suffix
    if schema_type == "boolean":
        return "boolean" + suffix
    if schema_type == "string":
        if fmt == "uuid":
            return "uuid" + suffix
        if fmt == "date":
            return "date" + suffix
        if fmt in ("date-time", "datetime"):
            return "datetime" + suffix
        return "string" + suffix

    return "string" + suffix


def _parse_openapi(
    spec: dict[str, Any],
    db: Session,
    service_name_override: str | None = None,
    base_path: str = "",
    overwrite_existing: bool = False,
) -> dict[str, int]:
    info = spec.get("info", {})
    raw_title = (
        service_name_override or info.get("title") or "imported-openapi-service"
    ).strip()
    svc_name = re.sub(r"[^a-zA-Z0-9_\-.]+", "-", raw_title).strip("-").lower()

    service = db.query(Service).filter(Service.name == svc_name).first()
    if not service:
        service = Service(
            name=svc_name,
            description=(info.get("description") or "")[:250] or None,
        )
        db.add(service)
        db.commit()
        db.refresh(service)

    created_eps = 0
    created_scenarios = 0
    paths = spec.get("paths", {})

    for path_str, methods_obj in paths.items():
        if not isinstance(methods_obj, dict):
            continue
        clean_path = _apply_base_path(base_path, path_str)
        path_level_params = methods_obj.get("parameters", [])

        for method, op in methods_obj.items():
            m_upper = method.upper()
            if m_upper not in ("GET", "POST", "PUT", "DELETE", "PATCH"):
                continue

            all_params = path_level_params + op.get("parameters", [])
            q_params: list[str] = []
            body_type = "none"
            body_fields: list[dict[str, Any]] = []
            require_file = False
            expected_body_schema: Any = None

            for p in all_params:
                if isinstance(p, dict) and p.get("in") == "query":
                    p_name = p.get("name")
                    if not p_name:
                        continue
                    is_req = bool(p.get("required"))
                    if is_req:
                        q_params.append(p_name)
                    body_fields.append(
                        {
                            "key": p_name,
                            "required": is_req,
                            "match_value": "",
                        }
                    )

            req_body = op.get("requestBody", {})
            if isinstance(req_body, dict) and "content" in req_body:
                content = req_body["content"]
                if "application/json" in content:
                    body_type = "raw"
                    json_media = content["application/json"]
                    schema = _resolve_ref(spec, json_media.get("schema", {}))
                    required_set = set(schema.get("required", []))
                    props = schema.get("properties", {})

                    # 1. Guarda TODOS los campos (obligatorios y opcionales)
                    for prop_name in props.keys():
                        body_fields.append(
                            {
                                "key": prop_name,
                                "required": prop_name in required_set,
                                "match_value": "",
                            }
                        )

                    # 2. Genera el contrato JSON clave -> tipo ('?' si es opcional)
                    expected_body_schema = _schema_to_type_contract(
                        spec, schema, is_required=True
                    )

                elif "application/x-www-form-urlencoded" in content:
                    body_type = "x-www-form-urlencoded"
                    schema = _resolve_ref(
                        spec,
                        content["application/x-www-form-urlencoded"].get("schema", {}),
                    )
                    required_set = set(schema.get("required", []))
                    props = schema.get("properties", {})
                    for prop_name in props.keys():
                        body_fields.append(
                            {
                                "key": prop_name,
                                "required": prop_name in required_set,
                                "match_value": "",
                            }
                        )
                elif "multipart/form-data" in content:
                    body_type = "form-data"
                    schema = _resolve_ref(
                        spec, content["multipart/form-data"].get("schema", {})
                    )
                    required_set = set(schema.get("required", []))
                    props = schema.get("properties", {})
                    for prop_k, prop_v in props.items():
                        if (
                            isinstance(prop_v, dict)
                            and prop_v.get("format") == "binary"
                        ):
                            require_file = True
                        else:
                            body_fields.append(
                                {
                                    "key": prop_k,
                                    "required": prop_k in required_set,
                                    "match_value": "",
                                }
                            )

            # Soporte Swagger 2.0 (cuando el body viene en parameters con in == "body")
            if expected_body_schema is None:
                for p in all_params:
                    if isinstance(p, dict) and p.get("in") == "body" and "schema" in p:
                        body_type = "raw"
                        expected_body_schema = _schema_to_type_contract(
                            spec, p["schema"], is_required=True
                        )
                        break

            existing_ep = (
                db.query(Endpoint)
                .filter(
                    Endpoint.service_id == service.id,
                    Endpoint.method == m_upper,
                    Endpoint.path_pattern == clean_path,
                )
                .first()
            )
            if existing_ep:
                if not overwrite_existing:
                    continue
                db.delete(existing_ep)
                db.commit()

            label = (op.get("summary") or op.get("operationId") or "")[:115] or None
            ep = Endpoint(
                service_id=service.id,
                label=label,
                method=m_upper,
                path_pattern=clean_path,
                expected_input={
                    "body_type": body_type,
                    "query_params": q_params,
                    "body_fields": body_fields,
                    "body_schema": expected_body_schema,
                    "require_file": require_file,
                },
                mode="fixed",
            )
            db.add(ep)
            db.commit()
            db.refresh(ep)
            created_eps += 1

            responses = op.get("responses", {})
            first_ok_id = None
            for status_str, resp_obj in responses.items():
                if not str(status_str).isdigit():
                    continue
                status_code = int(status_str)
                resp_body: Any = {}
                content = (
                    resp_obj.get("content", {}) if isinstance(resp_obj, dict) else {}
                )
                if "application/json" in content:
                    json_media = content["application/json"]
                    if "example" in json_media:
                        resp_body = json_media["example"]
                    elif "schema" in json_media:
                        resp_body = _schema_to_dittomock_body(
                            spec, json_media["schema"]
                        )
                elif isinstance(resp_obj, dict) and "schema" in resp_obj:
                    resp_body = _schema_to_dittomock_body(spec, resp_obj["schema"])

                if not isinstance(resp_body, dict):
                    resp_body = {"data": resp_body}

                sc_desc = (
                    resp_obj.get("description", "")
                    if isinstance(resp_obj, dict)
                    else ""
                )
                sc_name = f"HTTP {status_code}" + (
                    f" - {sc_desc[:40]}" if sc_desc else ""
                )
                sc = Scenario(
                    endpoint_id=ep.id,
                    name=sc_name,
                    status_code=status_code,
                    delay_ms=0,
                    weight=1.0,
                    response_body=resp_body,
                )
                db.add(sc)
                db.commit()
                db.refresh(sc)
                created_scenarios += 1
                if first_ok_id is None and status_code < 400:
                    first_ok_id = sc.id

            if first_ok_id:
                ep.active_scenario_id = first_ok_id
                db.commit()

    return {
        "endpoints_created": created_eps,
        "scenarios_created": created_scenarios,
    }


def _parse_postman(
    spec: dict[str, Any],
    db: Session,
    service_name_override: str | None = None,
    base_path: str = "",
    overwrite_existing: bool = False,
) -> dict[str, int]:
    info = spec.get("info", {})
    raw_title = (
        service_name_override or info.get("name") or "imported-postman"
    ).strip()
    svc_name = re.sub(r"[^a-zA-Z0-9_\-.]+", "-", raw_title).strip("-").lower()

    service = db.query(Service).filter(Service.name == svc_name).first()
    if not service:
        service = Service(name=svc_name, description="Importado desde Postman")
        db.add(service)
        db.commit()
        db.refresh(service)

    created_eps = 0
    created_scenarios = 0

    def walk_items(items: list[dict[str, Any]]):
        nonlocal created_eps, created_scenarios
        for item in items:
            if "item" in item and isinstance(item["item"], list):
                walk_items(item["item"])
                continue

            req = item.get("request")
            if not isinstance(req, dict):
                continue

            method = (req.get("method") or "GET").upper()
            url_obj = req.get("url", {})
            if isinstance(url_obj, str):
                parsed = urlparse(url_obj)
                raw_path = parsed.path
            elif isinstance(url_obj, dict):
                path_parts = url_obj.get("path", [])
                raw_path = "/" + "/".join(str(p) for p in path_parts)
            else:
                continue

            converted_path = re.sub(r":([a-zA-Z0-9_\-]+)", r"{\1}", raw_path)
            clean_path = _apply_base_path(base_path, converted_path)

            body_obj = req.get("body", {})
            mode = body_obj.get("mode", "") if isinstance(body_obj, dict) else ""
            body_type = "none"
            body_fields: list[dict[str, Any]] = []
            expected_body_schema: Any = None

            if mode == "raw":
                body_type = "raw"
                raw_str = body_obj.get("raw", "")
                if raw_str:
                    try:
                        expected_body_schema = json.loads(raw_str)
                    except json.JSONDecodeError:
                        expected_body_schema = None
            elif mode == "urlencoded":
                body_type = "x-www-form-urlencoded"
                for kv in body_obj.get("urlencoded", []):
                    if not kv.get("disabled") and kv.get("key"):
                        body_fields.append(
                            {
                                "key": kv["key"],
                                "required": True,
                                "match_value": "",
                            }
                        )
            elif mode == "formdata":
                body_type = "form-data"

            existing_ep = (
                db.query(Endpoint)
                .filter(
                    Endpoint.service_id == service.id,
                    Endpoint.method == method,
                    Endpoint.path_pattern == clean_path,
                )
                .first()
            )
            if existing_ep:
                if not overwrite_existing:
                    continue
                db.delete(existing_ep)
                db.commit()

            ep = Endpoint(
                service_id=service.id,
                label=(item.get("name") or "")[:115] or None,
                method=method,
                path_pattern=clean_path,
                expected_input={
                    "body_type": body_type,
                    "query_params": [],
                    "body_fields": body_fields,
                    "body_schema": expected_body_schema,
                    "require_file": False,
                },
                mode="fixed",
            )
            db.add(ep)
            db.commit()
            db.refresh(ep)
            created_eps += 1

            saved_responses = item.get("response", [])
            if saved_responses:
                for idx, resp in enumerate(saved_responses):
                    code = int(resp.get("code", 200))
                    try:
                        parsed_body = json.loads(resp.get("body") or "{}")
                    except json.JSONDecodeError:
                        parsed_body = {"raw": resp.get("body", "")}
                    if not isinstance(parsed_body, dict):
                        parsed_body = {"data": parsed_body}

                    sc = Scenario(
                        endpoint_id=ep.id,
                        name=resp.get("name") or f"Respuesta {code}",
                        status_code=code,
                        delay_ms=0,
                        weight=1.0,
                        response_body=parsed_body,
                    )
                    db.add(sc)
                    db.commit()
                    db.refresh(sc)
                    created_scenarios += 1
                    if idx == 0:
                        ep.active_scenario_id = sc.id
                        db.commit()
            else:
                sc = Scenario(
                    endpoint_id=ep.id,
                    name="Respuesta OK 200",
                    status_code=200,
                    delay_ms=0,
                    weight=1.0,
                    response_body={"status": "string"},
                )
                db.add(sc)
                db.commit()
                db.refresh(sc)
                ep.active_scenario_id = sc.id
                db.commit()
                created_scenarios += 1

    walk_items(spec.get("item", []))
    return {
        "endpoints_created": created_eps,
        "scenarios_created": created_scenarios,
    }


def import_specification(
    db: Session,
    spec_data: dict[str, Any],
    service_name: str | None = None,
    base_path: str | None = None,
    overwrite_existing: bool = False,
) -> dict[str, Any]:
    if "openapi" in spec_data or "swagger" in spec_data or "paths" in spec_data:
        effective_base = (
            base_path.strip()
            if base_path is not None and base_path.strip()
            else _extract_openapi_base_path(spec_data)
        )
        stats = _parse_openapi(
            spec_data, db, service_name, effective_base, overwrite_existing
        )
        return {"format": "OpenAPI / Swagger", **stats}

    if "item" in spec_data and isinstance(spec_data["item"], list):
        stats = _parse_postman(
            spec_data, db, service_name, base_path or "", overwrite_existing
        )
        return {"format": "Postman Collection", **stats}

    raise ValueError(
        "Formato no reconocido. Debe ser un JSON de OpenAPI/Swagger o una Colección de Postman v2.1."
    )
