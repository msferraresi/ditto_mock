import json
import re
from datetime import datetime
from typing import Any
from urllib.parse import parse_qs

from sqlalchemy.orm import Session

from src.db.models import Endpoint, Service

TYPE_KEYWORDS = {
    "string",
    "integer",
    "int",
    "long",
    "number",
    "float",
    "double",
    "boolean",
    "date",
    "datetime",
    "uuid",
}


def pattern_to_regex(pattern: str) -> re.Pattern:
    cleaned = pattern.strip().strip("/")
    regex_str = re.sub(r"\{([a-zA-Z0-9_\-]+)\}", r"(?P<\1>[^/]+)", cleaned)
    return re.compile(f"^/?{regex_str}/?$")


def extract_unified_data(
    raw_body: str | None,
    form_fields: dict[str, Any],
    query_params: dict[str, Any],
    content_type: str = "",
) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], bool]:
    """
    Extrae y separa query_params, body_data y unified_data.
    Soporta JSON (raw), multipart/form-data y application/x-www-form-urlencoded.
    Retorna: (query_dict, body_dict, unified_dict, json_malformed)
    """
    q_data = dict(query_params or {})
    b_data: dict[str, Any] = {}
    json_malformed = False

    if form_fields:
        b_data.update(form_fields)

    if raw_body:
        ct = content_type.lower()
        if "application/x-www-form-urlencoded" in ct:
            parsed_qs = parse_qs(raw_body, keep_blank_values=True)
            for k, v in parsed_qs.items():
                b_data[k] = v[0] if len(v) == 1 else v
        else:
            try:
                parsed_json = json.loads(raw_body)
                if isinstance(parsed_json, dict):
                    b_data.update(parsed_json)
            except json.JSONDecodeError:
                if "application/json" in ct or raw_body.strip().startswith("{"):
                    json_malformed = True

    unified = {}
    unified.update(q_data)
    unified.update(b_data)
    return q_data, b_data, unified, json_malformed


def _matches_type_token(token: str, value: Any) -> bool:
    if value is None:
        return True
    if token == "string":
        return isinstance(value, str)
    if token in ("integer", "int", "long"):
        return isinstance(value, int) and not isinstance(value, bool)
    if token in ("number", "float", "double"):
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if token == "boolean":
        return isinstance(value, bool)
    if token == "uuid":
        return isinstance(value, str) and bool(
            re.match(
                r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
                value,
            )
        )
    if token == "date":
        if not isinstance(value, str):
            return False
        for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
            try:
                datetime.strptime(value, fmt)
                return True
            except ValueError:
                continue
        return False
    if token == "datetime":
        return isinstance(value, str) and ("T" in value or " " in value)
    return True


def _is_optional_spec(exp_val: Any) -> bool:
    return isinstance(exp_val, str) and exp_val.strip().endswith("?")


def validate_json_schema_example(
    expected: Any,
    actual: Any,
    required_keys: set[str] | None = None,
    path: str = "",
) -> tuple[bool, str]:
    """Valida recursivamente un body JSON contra un esquema clave-tipo (con '?' para opcionales)."""
    if isinstance(expected, dict):
        if not isinstance(actual, dict):
            return False, f"Se esperaba un objeto JSON en '{path or 'root'}'"
        for key, exp_val in expected.items():
            full_key = f"{path}.{key}" if path else key
            if key not in actual:
                if _is_optional_spec(exp_val):
                    continue  # Opcional por sufijo '?'
                if required_keys and key in required_keys:
                    return False, f"Falta el campo obligatorio '{full_key}'"
                if (
                    isinstance(exp_val, str)
                    and exp_val.strip().lower() in TYPE_KEYWORDS
                ):
                    return False, f"Falta el campo obligatorio '{full_key}'"
                continue
            ok, err = validate_json_schema_example(exp_val, actual[key], None, full_key)
            if not ok:
                return False, err
        return True, ""

    if isinstance(expected, list):
        if not isinstance(actual, list):
            return False, f"Se esperaba un array en '{path}'"
        if expected and actual:
            for item in actual:
                ok, err = validate_json_schema_example(
                    expected[0], item, None, f"{path}[]"
                )
                if not ok:
                    return False, err
        return True, ""

    if isinstance(expected, str):
        clean_token = expected.strip().rstrip("?").lower()
        if clean_token in TYPE_KEYWORDS:
            if not _matches_type_token(clean_token, actual):
                return False, f"El campo '{path}' debe ser de tipo '{clean_token}'"
            return True, ""

    # Valores literales concretos (ej: "DNI", 1, true) se aceptan como ejemplo
    return True, ""


def _score_endpoint_match(
    ep: Endpoint,
    q_data: dict[str, Any],
    b_data: dict[str, Any],
    unified: dict[str, Any],
    content_type: str,
) -> int:
    """Puntúa qué tan bien coincide un endpoint con el request (útil cuando comparten ruta)."""
    contract = ep.expected_input or {}
    score = 0

    # Coincidencia por tipo de body esperado
    expected_bt = contract.get("body_type", "any")
    ct = content_type.lower()
    if expected_bt == "raw" and "application/json" in ct:
        score += 2
    elif expected_bt == "x-www-form-urlencoded" and "x-www-form-urlencoded" in ct:
        score += 3
    elif expected_bt == "form-data" and "multipart/form-data" in ct:
        score += 3
    elif expected_bt == "none" and not b_data:
        score += 2

    # Coincidencia por valores discriminadores (ej: usuario=poliza vs usuario=siniestro)
    for field in contract.get("body_fields", []):
        k = field.get("key")
        expected_val = str(field.get("match_value") or "").strip()
        if k and expected_val and str(unified.get(k, "")) == expected_val:
            score += 10

    return score


def match_request_endpoint(
    db: Session,
    method: str,
    requested_path: str,
    raw_body: str | None = None,
    form_fields: dict[str, Any] | None = None,
    query_params: dict[str, Any] | None = None,
    content_type: str = "",
) -> tuple[Endpoint | None, dict[str, Any]]:
    endpoints = (
        db.query(Endpoint)
        .join(Service)
        .filter(Service.is_active == True, Endpoint.method == method.upper())
        .all()
    )

    clean_requested = requested_path.strip().strip("/")
    candidates: list[tuple[int, Endpoint, dict[str, Any]]] = []

    q_data, b_data, unified, _ = extract_unified_data(
        raw_body, form_fields or {}, query_params or {}, content_type
    )

    for ep in endpoints:
        regex = pattern_to_regex(ep.path_pattern)
        match = regex.match(clean_requested)
        if match:
            score = _score_endpoint_match(ep, q_data, b_data, unified, content_type)
            candidates.append((score, ep, match.groupdict()))

    if not candidates:
        return None, {}

    # Ordena de mayor puntaje a menor (si hay empate, mantiene orden de creación)
    candidates.sort(key=lambda item: item[0], reverse=True)
    _, best_ep, path_params = candidates[0]
    return best_ep, path_params


def validate_incoming_payload(
    endpoint: Endpoint,
    raw_body: str | None,
    form_fields: dict[str, Any],
    files_info: dict[str, Any],
    query_params: dict[str, Any],
    content_type: str = "",
) -> tuple[bool, str]:
    """Valida el contrato de entrada (Params, Body Type, body_schema, Campos obligatorios y Valores esperados)."""
    contract = endpoint.expected_input or {}
    if not contract:
        return True, ""

    q_data, b_data, unified, json_malformed = extract_unified_data(
        raw_body, form_fields, query_params, content_type
    )

    body_type = contract.get("body_type", "any")
    ct = content_type.lower()

    # 1. Validar tipo de body si se exigió uno específico
    if body_type == "raw":
        if json_malformed:
            return (
                False,
                "Se esperaba un body JSON (raw) válido y llegó texto mal formado.",
            )
        if (contract.get("body_fields") or contract.get("body_schema")) and not b_data:
            return False, "Se esperaba un body JSON (raw) con parámetros."
    elif body_type == "x-www-form-urlencoded":
        if "x-www-form-urlencoded" not in ct:
            return (
                False,
                "Se esperaba Content-Type 'application/x-www-form-urlencoded'.",
            )
    elif body_type == "form-data":
        if "multipart/form-data" not in ct:
            return False, "Se esperaba Content-Type 'multipart/form-data'."

    # 2. Validar Query Params obligatorios
    req_query = contract.get("query_params", [])
    missing_q = [q for q in req_query if q not in q_data or q_data[q] in (None, "")]
    if missing_q:
        return False, f"Faltan Query Params obligatorios: {', '.join(missing_q)}"

    # 3. Validar Body Fields (obligatorios y valores discriminadores)
    body_fields = contract.get("body_fields", [])
    missing_b = []
    mismatched_b = []
    required_keys: set[str] = set()

    for field in body_fields:
        k = field.get("key")
        if not k:
            continue
        req = field.get("required", True)
        if req:
            required_keys.add(k)
        expected_val = str(field.get("match_value") or "").strip()

        if req and (k not in unified or unified[k] in (None, "")):
            missing_b.append(k)
        elif expected_val and str(unified.get(k, "")) != expected_val:
            mismatched_b.append(f"{k} (esperado: '{expected_val}')")

    if missing_b:
        return (
            False,
            f"Faltan parámetros obligatorios en el body: {', '.join(missing_b)}",
        )
    if mismatched_b:
        return False, f"Valores de parámetros incorrectos: {', '.join(mismatched_b)}"

    # 4. Validar plantilla JSON (body_schema) por tipos de dato y sufijo '?'
    body_schema = contract.get("body_schema")
    if body_schema and isinstance(body_schema, (dict, list)) and b_data:
        ok, err = validate_json_schema_example(body_schema, b_data, required_keys)
        if not ok:
            return False, err

    # 5. Retrocompatibilidad con formato anterior (required_fields plano)
    legacy_required = contract.get("required_fields", [])
    missing_legacy = [
        f for f in legacy_required if f not in unified or unified[f] in (None, "")
    ]
    if missing_legacy:
        return False, f"Faltan parámetros obligatorios: {', '.join(missing_legacy)}"

    # 6. Validar archivo adjunto
    if contract.get("require_file") and not files_info:
        return (
            False,
            "El endpoint requiere al menos un archivo adjunto (multipart/form-data).",
        )

    return True, ""
