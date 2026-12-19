<div align="center">
  <img src="resource/icon.png" alt="DittoMock Logo" width="110" />
  <h1>DittoMock</h1>
  <p><strong>Local, dynamic Mock Hub server for microservices</strong></p>
  <p>
    <a href="README.md">🇺🇸 English</a> • <a href="README.es.md">🇪🇸 Español</a>
  </p>
</div>

**DittoMock** is a local, dynamic *Mock Hub* server built in Python, designed to decouple microservice development and testing when upstream services are not yet implemented, are unstable, or need to simulate specific responses (successes, business errors, outages, or latency).

It runs as a lightweight background desktop app hosted in the *System Tray*, persisting all configuration and traffic auditing in a local SQLite database with no Docker containers or external setup required.

> 🤖 **Looking for the zero-dependency CLI & AI Agent Skill (`SKILL.md`)?**  
> Check out [DittoMock CLI](https://github.com/msferraresi/ditto_mock_cli) or grab it directly on [Agensi Marketplace](https://www.agensi.io/skills/dittomock-openapi-parser-validator-mock-server).

---

## 🛠️ Tech Stack

* **Backend & API:** FastAPI + Hypercorn (HTTP/1.1 and HTTP/2 `h2c` support)
* **Persistence:** SQLite + SQLAlchemy ORM (`ditto_mock.db`)
* **Control UI:** Embedded web panel (`static/index.html`) served at `/_admin`
* **Desktop Integration:** `pystray` + `Pillow` (silent execution in the system tray)
* **Packaging:** PyInstaller (standalone `DittoMock.exe`)

---

## ✨ Key Features

* **Dynamic Catch-All Router:** Intercepts any route and HTTP method (`GET`, `POST`, `PUT`, `DELETE`, `PATCH`), supporting dynamic path parameters (e.g., `/xxx/{num_ticket}/factura`).
* **Input Contract Validation (`body_schema` JSON):**
  * In **`raw (JSON)`** mode, the request body is defined using a **key → type** JSON schema editor (hiding the legacy table for clarity):
    ```json
    {
      "id": "long",
      "codigoCompania": "string",
      "provincia": "integer",
      "siniestroAbsorbido": "boolean?",
      "montoPagadoBruto": "double"
    }
    ```
  * Append the **`?`** suffix to a type to mark a field as **optional**. Without `?`, the field is enforced as required.
  * **Supported types:** `string`, `integer`, `int`, `long`, `number`, `float`, `double`, `boolean`, `date`, `datetime`, `uuid`.
  * In other modes (`x-www-form-urlencoded`, `form-data`), the field/discriminator table remains available, along with attachment support (`multipart/form-data`) and required query params. Non-matching requests are automatically rejected with `400 Bad Request`.
* **Enhanced Bulk Import:** Supports **OpenAPI 3.x**, **Swagger 2.0** (including `in: "body"` definitions), and **Postman** collections, automatically mapping required/optional fields to the key-type schema and capturing path and query parameters.
* **Live Response Modes:** Switch endpoint behavior from the web panel without restarting:
  * 🎯 **Fixed (`fixed`):** Always returns the currently active scenario (e.g., `200 OK`).
  * 💥 **Errors Only (`errors_only`):** Randomly selects among configured scenarios with status $\ge 400$.
  * 🎲 **Random (`random`):** Alternates across all available scenarios based on their weights.
  * 🏷️ **Header Override:** Force a specific scenario by sending the `X-Ditto-Scenario: <scenario_name>` header.
* **Smart Port Management:** Attempts to bind to the preferred port set in the UI (`8081` by default). If already in use by another app, it automatically selects the next available port (`8082`, `8083`, etc.).
* **Traffic Monitor:** Audits incoming requests in real time, displaying formatted JSON payloads, form fields, and attachment metadata (filename, MIME type, and size in bytes).

---

## 📂 Project Structure

```text
ditto_mock/
├── main.py                  # Entry point: initializes SQLite, Hypercorn (asyncio), and System Tray
├── DittoMock.spec           # PyInstaller packaging configuration
├── requirements.txt         # Project dependencies
├── resource/
│   └── icon.png             # System tray icon
├── static/
│   ├── index.html           # Web control panel markup (UI)
│   ├── styles.css           # Web panel styles
│   └── app.js               # Client logic, raw/table toggle, modals, and bulk import
└── src/
    ├── db/
    │   ├── database.py      # PyInstaller-compatible SQLite connection
    │   └── models.py        # Models: AppSetting, Service, Endpoint, Scenario, RequestLog
    ├── engine/
    │   ├── matcher.py       # Regex route resolution and recursive body_schema validation
    │   ├── dispatcher.py    # Scenario selector, dynamic placeholders, and latency
    │   └── importer.py      # OpenAPI 3.x / Swagger 2.0 / Postman bulk parser and importer
    └── server/
        └── app.py           # Admin endpoints (/_admin/api) and Catch-All Router
```

---

## 🚀 Running & Building

### 1. Development Mode

With the virtual environment activated:

```powershell
pip install -r requirements.txt
python main.py
```

On startup, the **DittoMock** icon appears in the Windows system tray. Right-click it and select **Open Panel (:8081)** (or go to `http://localhost:8081/_admin`).

### 2. Build Standalone Executable (`.exe`)

To build the standalone executable and run it without VS Code or open terminals (make sure to close any running instance in the system tray first):

```bash
./venv/Scripts/python.exe -m PyInstaller --clean DittoMock.spec
```

The binary is generated at `dist/DittoMock.exe`. On first run, it creates `ditto_mock.db` in the same directory as the `.exe`.

---

## 🔄 Quick Start Workflow

1. Open the web panel from the tray menu (**Abrir Panel**).
2. In the **➕ Nuevo Servicio / Endpoint** tab:
   * Create a service (e.g., `mi-servicio`) or import a Swagger/OpenAPI/Postman spec directly.
   * Register the endpoint (e.g., `POST` `/xxx/mi-servicio/test`) and define its key-type JSON schema (in `raw` mode) or parameters.
   * Add one or more JSON responses with their HTTP status code (`200`, `400`, `500`) and simulated latency.
3. In your client application (e.g., `application.yml` in Spring Boot or Postman), point the base URL to `http://localhost:<active_port>`.
4. Control scenarios live from **🎛️ Endpoints y Control** and audit incoming calls in **🕵️ Monitor de Tráfico**.