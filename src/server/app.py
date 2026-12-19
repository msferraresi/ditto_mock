import json
import os
import sys
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from src.db.database import SessionLocal
from src.db.models import AppSetting, Endpoint, RequestLog, Scenario, Service
from src.engine.dispatcher import render_response_body, resolve_scenario, simulate_delay
from src.engine.importer import fetch_spec_from_url, import_specification
from src.engine.matcher import (
    extract_unified_data,
    match_request_endpoint,
    validate_incoming_payload,
)

app = FastAPI(title="DittoMock")


def get_index_html_path() -> str:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        base_path = sys._MEIPASS
    else:
        base_path = os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        )
    return os.path.join(base_path, "static", "index.html")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DbSession = Annotated[Session, Depends(get_db)]


# --- Schemas Admin ---
class ServiceCreate(BaseModel):
    name: str
    description: str | None = None


class ServiceBulkPrefixUpdate(BaseModel):
    old_prefix: str = ""
    new_prefix: str = ""


class BodyFieldRule(BaseModel):
    key: str
    required: bool = True
    match_value: str | None = None


class EndpointCreate(BaseModel):
    service_id: int
    label: str | None = None
    method: str
    path_pattern: str
    body_type: str = "any"  # none | raw | x-www-form-urlencoded | form-data | any
    query_params: list[str] = []
    body_fields: list[BodyFieldRule] = []
    require_file: bool = False


class EndpointUpdate(BaseModel):
    service_id: int | None = None
    label: str | None = None
    method: str
    path_pattern: str
    body_type: str = "any"
    query_params: list[str] = []
    body_fields: list[BodyFieldRule] = []
    require_file: bool = False


class EndpointModeUpdate(BaseModel):
    mode: str
    active_scenario_id: int | None = None


class ScenarioCreate(BaseModel):
    endpoint_id: int
    name: str
    status_code: int = 200
    delay_ms: int = 0
    weight: float = 1.0
    response_body: dict[str, Any]


class ScenarioUpdate(BaseModel):
    name: str
    status_code: int = 200
    delay_ms: int = 0
    weight: float = 1.0
    response_body: dict[str, Any]


class PortSettingUpdate(BaseModel):
    preferred_port: int


class LanguageSettingUpdate(BaseModel):
    language: str


class ImportSpecRequest(BaseModel):
    url: str | None = None
    raw_json: str | None = None
    service_name: str | None = None
    base_path: str | None = None
    overwrite_existing: bool = False


# --- Rutas Admin API ---
@app.post("/_admin/api/import")
def import_endpoints_from_spec(data: ImportSpecRequest, db: DbSession):
    try:
        if data.url and data.url.strip():
            spec_dict = fetch_spec_from_url(data.url.strip())
        elif data.raw_json and data.raw_json.strip():
            spec_dict = json.loads(data.raw_json)
        else:
            raise HTTPException(
                status_code=400,
                detail="Debes ingresar una URL de Swagger/OpenAPI o pegar el contenido JSON.",
            )
        result = import_specification(
            db,
            spec_dict,
            service_name=data.service_name,
            base_path=data.base_path,
            overwrite_existing=data.overwrite_existing,
        )
        return {"success": True, **result}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/_admin/api/settings/port")
def get_port_settings(request: Request, db: DbSession):
    setting = db.query(AppSetting).filter(AppSetting.key == "preferred_port").first()
    preferred = int(setting.value) if setting and setting.value.isdigit() else 8081
    active = getattr(request.app.state, "active_port", preferred)
    return {"preferred_port": preferred, "active_port": active}


@app.put("/_admin/api/settings/port")
def update_port_settings(data: PortSettingUpdate, db: DbSession):
    if data.preferred_port < 1024 or data.preferred_port > 65535:
        raise HTTPException(
            status_code=400, detail="El puerto debe estar entre 1024 y 65535"
        )
    setting = db.query(AppSetting).filter(AppSetting.key == "preferred_port").first()
    if setting:
        setting.value = str(data.preferred_port)
    else:
        db.add(AppSetting(key="preferred_port", value=str(data.preferred_port)))
    db.commit()
    return {"success": True}


@app.get("/_admin/api/settings/language")
def get_language_settings(db: DbSession):
    setting = db.query(AppSetting).filter(AppSetting.key == "language").first()
    lang = setting.value if setting and setting.value in ("en", "es") else "es"
    return {"language": lang}


@app.put("/_admin/api/settings/language")
def update_language_settings(data: LanguageSettingUpdate, db: DbSession):
    lang = data.language.strip().lower()
    if lang not in ("en", "es"):
        raise HTTPException(status_code=400, detail="El idioma debe ser 'en' o 'es'")
    setting = db.query(AppSetting).filter(AppSetting.key == "language").first()
    if setting:
        setting.value = lang
    else:
        db.add(AppSetting(key="language", value=lang))
    db.commit()
    return {"success": True, "language": lang}


@app.get("/_admin/api/services")
def list_services(db: DbSession):
    services = db.query(Service).all()
    out = []
    for s in services:
        eps = []
        for ep in s.endpoints:
            scs = [
                {
                    "id": sc.id,
                    "name": sc.name,
                    "status_code": sc.status_code,
                    "delay_ms": sc.delay_ms,
                    "weight": sc.weight,
                    "response_body": sc.response_body,
                }
                for sc in ep.scenarios
            ]
            eps.append(
                {
                    "id": ep.id,
                    "service_id": ep.service_id,
                    "label": ep.label or "",
                    "method": ep.method,
                    "path_pattern": ep.path_pattern,
                    "expected_input": ep.expected_input or {},
                    "mode": ep.mode,
                    "active_scenario_id": ep.active_scenario_id,
                    "scenarios": scs,
                }
            )
        out.append(
            {
                "id": s.id,
                "name": s.name,
                "description": s.description,
                "is_active": s.is_active,
                "endpoints": eps,
            }
        )
    return out


@app.post("/_admin/api/services")
def create_service(data: ServiceCreate, db: DbSession):
    if db.query(Service).filter(Service.name == data.name.strip()).first():
        raise HTTPException(status_code=400, detail="El servicio ya existe")
    svc = Service(name=data.name.strip(), description=data.description)
    db.add(svc)
    db.commit()
    return {"success": True}


class ServiceUpdate(BaseModel):
    name: str
    description: str | None = None


@app.put("/_admin/api/services/{service_id}")
def update_service(service_id: int, data: ServiceUpdate, db: DbSession):
    svc = db.query(Service).filter(Service.id == service_id).first()
    if not svc:
        raise HTTPException(status_code=404, detail="Servicio no encontrado")

    new_name = data.name.strip()
    if not new_name:
        raise HTTPException(
            status_code=400, detail="El nombre del servicio no puede estar vacío"
        )

    duplicate = (
        db.query(Service)
        .filter(Service.name == new_name, Service.id != service_id)
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=400, detail="Ya existe otro servicio con ese nombre"
        )

    svc.name = new_name
    svc.description = (data.description or "").strip() or None
    db.commit()
    return {"success": True}


@app.put("/_admin/api/services/{service_id}/bulk-prefix")
def bulk_update_service_prefix(
    service_id: int, data: ServiceBulkPrefixUpdate, db: DbSession
):
    svc = db.query(Service).filter(Service.id == service_id).first()
    if not svc:
        raise HTTPException(status_code=404, detail="Servicio no encontrado")

    old_p = (
        ("/" + data.old_prefix.strip().strip("/")) if data.old_prefix.strip() else ""
    )
    new_p = (
        ("/" + data.new_prefix.strip().strip("/")) if data.new_prefix.strip() else ""
    )

    updated = 0
    for ep in svc.endpoints:
        current = ep.path_pattern
        if old_p and (current == old_p or current.startswith(old_p + "/")):
            current = current[len(old_p) :] or "/"
        if new_p and not (current == new_p or current.startswith(new_p + "/")):
            current = f"{new_p}{current if current.startswith('/') else '/' + current}"
        if current != ep.path_pattern:
            ep.path_pattern = current
            updated += 1

    db.commit()
    return {"success": True, "updated": updated}


@app.delete("/_admin/api/services/{service_id}")
def delete_service(service_id: int, db: DbSession):
    svc = db.query(Service).filter(Service.id == service_id).first()
    if svc:
        db.delete(svc)
        db.commit()
    return {"success": True}


def _build_expected_input(data: EndpointCreate | EndpointUpdate) -> dict[str, Any]:
    return {
        "body_type": data.body_type,
        "query_params": [q.strip() for q in data.query_params if q.strip()],
        "body_fields": [
            {
                "key": f.key.strip(),
                "required": f.required,
                "match_value": (f.match_value or "").strip(),
            }
            for f in data.body_fields
            if f.key.strip()
        ],
        "require_file": data.require_file,
    }


@app.post("/_admin/api/endpoints")
def create_endpoint(data: EndpointCreate, db: DbSession):
    path = data.path_pattern.strip()
    if not path.startswith("/"):
        path = "/" + path
    ep = Endpoint(
        service_id=data.service_id,
        label=(data.label or "").strip() or None,
        method=data.method.upper(),
        path_pattern=path,
        expected_input=_build_expected_input(data),
        mode="fixed",
    )
    db.add(ep)
    db.commit()
    return {"success": True}


@app.put("/_admin/api/endpoints/{endpoint_id}")
def update_endpoint(endpoint_id: int, data: EndpointUpdate, db: DbSession):
    ep = db.query(Endpoint).filter(Endpoint.id == endpoint_id).first()
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint no encontrado")
    path = data.path_pattern.strip()
    if not path.startswith("/"):
        path = "/" + path
    if data.service_id is not None:
        ep.service_id = data.service_id
    ep.label = (data.label or "").strip() or None
    ep.method = data.method.upper()
    ep.path_pattern = path
    ep.expected_input = _build_expected_input(data)
    db.commit()
    return {"success": True}


@app.put("/_admin/api/scenarios/{scenario_id}")
def update_scenario(scenario_id: int, data: ScenarioUpdate, db: DbSession):
    sc = db.query(Scenario).filter(Scenario.id == scenario_id).first()
    if not sc:
        raise HTTPException(status_code=404, detail="Escenario no encontrado")
    sc.name = data.name.strip()
    sc.status_code = data.status_code
    sc.delay_ms = data.delay_ms
    sc.weight = data.weight
    sc.response_body = data.response_body
    db.commit()
    return {"success": True}


@app.delete("/_admin/api/endpoints/{endpoint_id}")
def delete_endpoint(endpoint_id: int, db: DbSession):
    ep = db.query(Endpoint).filter(Endpoint.id == endpoint_id).first()
    if ep:
        db.delete(ep)
        db.commit()
    return {"success": True}


@app.put("/_admin/api/endpoints/{endpoint_id}/behavior")
def update_endpoint_behavior(endpoint_id: int, data: EndpointModeUpdate, db: DbSession):
    ep = db.query(Endpoint).filter(Endpoint.id == endpoint_id).first()
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint no encontrado")
    ep.mode = data.mode
    if data.active_scenario_id is not None:
        ep.active_scenario_id = data.active_scenario_id
    db.commit()
    return {"success": True}


@app.post("/_admin/api/scenarios")
def create_scenario(data: ScenarioCreate, db: DbSession):
    ep = db.query(Endpoint).filter(Endpoint.id == data.endpoint_id).first()
    if not ep:
        raise HTTPException(status_code=404, detail="Endpoint no encontrado")
    sc = Scenario(
        endpoint_id=ep.id,
        name=data.name.strip(),
        status_code=data.status_code,
        delay_ms=data.delay_ms,
        weight=data.weight,
        response_body=data.response_body,
    )
    db.add(sc)
    db.commit()
    db.refresh(sc)
    if not ep.active_scenario_id:
        ep.active_scenario_id = sc.id
        db.commit()
    return {"success": True}


@app.delete("/_admin/api/scenarios/{scenario_id}")
def delete_scenario(scenario_id: int, db: DbSession):
    sc = db.query(Scenario).filter(Scenario.id == scenario_id).first()
    if sc:
        db.delete(sc)
        db.commit()
    return {"success": True}


@app.get("/_admin/api/logs")
def list_logs(db: DbSession, limit: int = 50):
    logs = db.query(RequestLog).order_by(RequestLog.id.desc()).limit(limit).all()
    return [
        {
            "id": log.id,
            "received_at": (
                log.received_at.strftime("%H:%M:%S") if log.received_at else ""
            ),
            "method": log.method,
            "path": log.path,
            "status": log.response_status,
            "raw_body": log.raw_body,
            "form_data": log.form_data,
            "files_info": log.files_info,
        }
        for log in logs
    ]


# --- Servir Panel Web desde static/index.html ---
@app.get("/_admin", include_in_schema=False)
@app.get("/_admin/", include_in_schema=False)
def serve_admin_panel():
    index_path = get_index_html_path()
    if not os.path.exists(index_path):
        return JSONResponse(
            status_code=500,
            content={"error": f"No se encontró el archivo HTML en: {index_path}"},
        )
    return FileResponse(index_path, media_type="text/html")


def get_resource_dir() -> str:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        base_path = sys._MEIPASS
    else:
        base_path = os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        )
    return os.path.join(base_path, "resource")


@app.get("/_admin/icon.png", include_in_schema=False)
def serve_admin_icon():
    icon_path = os.path.join(get_resource_dir(), "icon.png")
    if not os.path.exists(icon_path):
        raise HTTPException(status_code=404, detail="Ícono no encontrado")
    return FileResponse(icon_path, media_type="image/png")


@app.get("/_admin/app.js", include_in_schema=False)
def serve_admin_js():
    js_path = os.path.join(os.path.dirname(get_index_html_path()), "app.js")
    if not os.path.exists(js_path):
        raise HTTPException(status_code=404, detail="app.js no encontrado")
    return FileResponse(js_path, media_type="application/javascript")


@app.get("/_admin/styles.css", include_in_schema=False)
def serve_admin_css():
    css_path = os.path.join(os.path.dirname(get_index_html_path()), "styles.css")
    if not os.path.exists(css_path):
        raise HTTPException(status_code=404, detail="styles.css no encontrado")
    return FileResponse(css_path, media_type="text/css")


# --- Catch-All Router ---
@app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
async def catch_all_router(request: Request, full_path: str, db: DbSession):
    if full_path.startswith("_admin") or full_path in ["docs", "openapi.json", "redoc"]:
        raise HTTPException(status_code=404)

    method = request.method
    content_type = request.headers.get("content-type", "")
    form_fields, files_info, raw_body = {}, {}, None

    if "multipart/form-data" in content_type:
        form = await request.form()
        for k, v in form.items():
            if hasattr(v, "filename"):
                content = await v.read()
                files_info[k] = {
                    "filename": v.filename,
                    "content_type": v.content_type,
                    "size_bytes": len(content),
                }
            else:
                form_fields[k] = str(v)
    else:
        body_bytes = await request.body()
        if body_bytes:
            raw_body = body_bytes.decode("utf-8", errors="replace")

    endpoint, path_params = match_request_endpoint(
        db,
        method,
        full_path,
        raw_body=raw_body,
        form_fields=form_fields,
        query_params=dict(request.query_params),
        content_type=content_type,
    )
    if not endpoint:
        return JSONResponse(
            status_code=404,
            content={
                "error": f"DittoMock: No existe mock para [{method}] /{full_path}"
            },
        )

    is_valid, error_msg = validate_incoming_payload(
        endpoint,
        raw_body,
        form_fields,
        files_info,
        dict(request.query_params),
        content_type=content_type,
    )

    if not is_valid:
        audit = RequestLog(
            endpoint_id=endpoint.id,
            received_at=datetime.now(UTC),
            method=method,
            path=f"/{full_path}",
            headers=dict(request.headers),
            query_params=dict(request.query_params),
            form_data=form_fields or None,
            files_info=files_info or None,
            raw_body=raw_body,
            response_status=400,
        )
        db.add(audit)
        db.commit()
        return JSONResponse(
            status_code=400,
            content={
                "codigo": 400,
                "descripcion": f"Validación DittoMock: {error_msg}",
            },
        )

    scenario = resolve_scenario(endpoint, request)
    if not scenario:
        return JSONResponse(
            status_code=500,
            content={"error": "El endpoint no tiene escenarios configurados."},
        )

    _, _, unified_req_data, _ = extract_unified_data(
        raw_body, form_fields, dict(request.query_params), content_type
    )
    incoming_data = {}
    incoming_data.update(path_params)
    incoming_data.update(unified_req_data)

    final_body = render_response_body(
        scenario.response_body, incoming_data, scenario.status_code
    )

    audit = RequestLog(
        endpoint_id=endpoint.id,
        received_at=datetime.now(UTC),
        method=method,
        path=f"/{full_path}",
        headers=dict(request.headers),
        query_params=dict(request.query_params),
        form_data=form_fields or None,
        files_info=files_info or None,
        raw_body=raw_body,
        matched_scenario_id=scenario.id,
        response_status=scenario.status_code,
    )
    db.add(audit)
    db.commit()

    await simulate_delay(scenario.delay_ms)
    return JSONResponse(status_code=scenario.status_code, content=final_body)
