import asyncio
import base64
import hashlib
import hmac
import json
import random
import secrets
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import Request

from src.db.models import Endpoint, Scenario


def resolve_scenario(endpoint: Endpoint, request: Request) -> Scenario | None:
    scenarios = endpoint.scenarios
    if not scenarios:
        return None

    # 1. Override por header HTTP
    forced_name = request.headers.get("X-Ditto-Scenario") or request.headers.get(
        "X-Doppel-Scenario"
    )
    if forced_name:
        for sc in scenarios:
            if sc.name.lower() == forced_name.strip().lower():
                return sc

    # 2. Modo Fijo
    if endpoint.mode == "fixed":
        if endpoint.active_scenario_id:
            for sc in scenarios:
                if sc.id == endpoint.active_scenario_id:
                    return sc
        return scenarios[0]

    # 3. Modo Solo Errores
    if endpoint.mode == "errors_only":
        error_scenarios = [sc for sc in scenarios if sc.status_code >= 400]
        pool = error_scenarios if error_scenarios else scenarios
        return random.choice(pool)

    # 4. Modo Aleatorio
    if endpoint.mode == "random":
        weights = [
            sc.weight if sc.weight and sc.weight > 0 else 1.0 for sc in scenarios
        ]
        return random.choices(scenarios, weights=weights, k=1)[0]

    return scenarios[0]


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _generate_realistic_jwt(incoming_data: dict[str, Any]) -> str:
    """Genera un JWT v4 realista de 3 partes (header.payload.signature) en Base64URL."""
    now = int(datetime.now(UTC).timestamp())
    subject = (
        incoming_data.get("usuario")
        or incoming_data.get("username")
        or incoming_data.get("user")
        or "dittomock-user"
    )

    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": str(subject),
        "user_name": str(subject),
        "scope": ["read", "write"],
        "authorities": ["ROLE_USER", "ROLE_API"],
        "iat": now,
        "exp": now + 3600,
        "jti": str(uuid.uuid4()),
        "client_id": "dittomock-client",
    }

    header_b64 = _b64url_encode(
        json.dumps(header, separators=(",", ":")).encode("utf-8")
    )
    payload_b64 = _b64url_encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    )
    signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")

    secret = secrets.token_bytes(32)
    signature = hmac.new(secret, signing_input, hashlib.sha256).digest()
    sig_b64 = _b64url_encode(signature)

    return f"{header_b64}.{payload_b64}.{sig_b64}"


def _generate_synthetic_value(
    type_hint: str, key_name: str = "", incoming_data: dict[str, Any] | None = None
) -> Any:
    hint = type_hint.strip().lower()
    key_lower = key_name.strip().lower()
    incoming = incoming_data or {}

    if hint in ("jwt", "token") or (
        "token" in key_lower and hint in ("string", "auto", "echo")
    ):
        return _generate_realistic_jwt(incoming)

    if hint in ("number", "int", "integer"):
        return random.randint(10000, 999999)
    if hint in ("float", "decimal"):
        return round(random.uniform(10.0, 9999.99), 2)
    if hint in ("boolean", "bool"):
        return random.choice([True, False])
    if hint == "uuid":
        return str(uuid.uuid4())
    if hint == "date":
        return datetime.now(UTC).strftime("%Y-%m-%d")
    if hint == "datetime":
        return datetime.now(UTC).isoformat()

    samples = ["MOCK_OK", "PROCESADO", "ACTIVO", "VALIDO", "GENERADO"]
    return f"{random.choice(samples)}_{random.randint(100, 999)}"


def render_response_body(
    template: Any, incoming_data: dict[str, Any], status_code: int = 200
) -> Any:
    placeholders = {
        "string",
        "jwt",
        "token",
        "number",
        "int",
        "integer",
        "float",
        "decimal",
        "boolean",
        "bool",
        "uuid",
        "date",
        "datetime",
        "echo",
        "auto",
    }

    if isinstance(template, dict):
        result = {}
        for k, v in template.items():
            if isinstance(v, str) and v.strip().lower() in placeholders:
                hint = v.strip().lower()
                if k in incoming_data and incoming_data[k] not in (None, ""):
                    raw_val = incoming_data[k]
                    if hint in ("number", "int", "integer") and str(raw_val).isdigit():
                        result[k] = int(raw_val)
                    else:
                        result[k] = raw_val
                else:
                    result[k] = _generate_synthetic_value(hint, k, incoming_data)
            else:
                result[k] = render_response_body(v, incoming_data, status_code)
        return result

    if isinstance(template, list):
        return [
            render_response_body(item, incoming_data, status_code) for item in template
        ]

    return template


async def simulate_delay(delay_ms: int):
    if delay_ms and delay_ms > 0:
        await asyncio.sleep(delay_ms / 1000.0)
