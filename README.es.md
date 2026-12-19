<div align="center">
  <img src="resource/icon.png" alt="DittoMock Logo" width="110" />
  <h1>DittoMock</h1>
  <p><strong>Servidor simulador (Mock Hub) local y dinámico para microservicios</strong></p>
  <p>
    <a href="README.md">🇺🇸 English</a> • <a href="README.es.md">🇪🇸 Español</a>
  </p>
</div>

**DittoMock** es un servidor simulador (*Mock Hub*) local y dinámico desarrollado en Python, diseñado para desacoplar el desarrollo y testing de microservicios cuando los servicios aguas arriba aún no están implementados, están inestables o requieren simular respuestas específicas (éxitos, errores de negocio, caídas o latencia).

Funciona como una aplicación de escritorio liviana en segundo plano alojada en la bandeja del sistema (*System Tray*), persistiendo toda su configuración y auditoría de tráfico en una base de datos SQLite local sin necesidad de contenedores Docker ni configuraciones externas.

> 🤖 **¿Buscas la versión CLI sin dependencias y Skill para Agentes de IA (`SKILL.md`)?**  
> Revisa [DittoMock CLI](https://github.com/msferraresi/ditto_mock_cli) o consíguela directamente en [Agensi Marketplace](https://www.agensi.io/skills/dittomock-openapi-parser-validator-mock-server).

---

## 🛠️ Stack Tecnológico

* **Backend & API:** FastAPI + Hypercorn (soporte HTTP/1.1 y HTTP/2 `h2c`)
* **Persistencia:** SQLite + SQLAlchemy ORM (`ditto_mock.db`)
* **Interfaz de Control:** Panel Web embebido (`static/index.html`) servido en `/_admin`
* **Integración Desktop:** `pystray` + `Pillow` (ejecución silenciosa en el reloj del sistema)
* **Empaquetado:** PyInstaller (`DittoMock.exe` autónomo)

---

## ✨ Características Principales

* **Catch-All Router Dinámico:** Intercepta cualquier ruta y método HTTP (`GET`, `POST`, `PUT`, `DELETE`, `PATCH`), soportando parámetros dinámicos en el path (ej. `/xxx/{num_ticket}/factura`).
* **Validación de Contrato de Entrada (`body_schema` JSON):**
  * En modo **`raw (JSON)`**, la definición del body se gestiona desde un editor de esquema JSON **clave → tipo** (ocultando la tabla heredada para mayor claridad):
    ```json
    {
      "id": "long",
      "codigoCompania": "string",
      "provincia": "integer",
      "siniestroAbsorbido": "boolean?",
      "montoPagadoBruto": "double"
    }
    ```
  * Agrega el sufijo **`?`** al tipo para indicar que un campo es **opcional**. Sin `?`, el campo se exige como obligatorio.
  * **Tipos soportados:** `string`, `integer`, `int`, `long`, `number`, `float`, `double`, `boolean`, `date`, `datetime`, `uuid`.
  * En otros modos (`x-www-form-urlencoded`, `form-data`), la tabla de campos y valores discriminadores sigue disponible, junto con el soporte para archivos adjuntos (`multipart/form-data`) y query params obligatorios. Si la petición no cumple el contrato, se rechaza automáticamente con `400 Bad Request`.
* **Importación Masiva Mejorada:** Soporta especificaciones **OpenAPI 3.x**, **Swagger 2.0** (incluyendo definiciones `in: "body"`) y colecciones **Postman**, mapeando automáticamente campos requeridos/opcionales al nuevo esquema clave-tipo y capturando parámetros de ruta y query params.
* **Modos de Respuesta en Vivo:** Alterna el comportamiento de cada endpoint desde el panel web sin reiniciar:
  * 🎯 **Fijo (`fixed`):** Devuelve siempre el escenario seleccionado como activo (ej. `200 OK`).
  * 💥 **Solo Errores (`errors_only`):** Selecciona aleatoriamente entre los escenarios configurados con status $\ge 400$.
  * 🎲 **Aleatorio (`random`):** Alterna entre todos los escenarios disponibles según sus pesos.
  * 🏷️ **Override por Header:** Permite forzar un escenario puntual enviando el header `X-Ditto-Scenario: <nombre_escenario>`.
* **Gestión de Puerto Inteligente:** Intenta levantar en el puerto preferido configurado desde la UI (por defecto `8081`). Si el puerto está ocupado por otra aplicación, busca automáticamente el siguiente puerto disponible (`8082`, `8083`, etc.).
* **Monitor de Tráfico:** Audita en tiempo real las peticiones recibidas, mostrando payloads JSON formateados, campos de formulario y metadatos de archivos adjuntos (nombre, tipo MIME y peso en bytes).

---

## 📂 Estructura del Proyecto

```text
ditto_mock/
├── main.py                  # Punto de entrada: inicializa SQLite, Hypercorn (asyncio) y System Tray
├── DittoMock.spec           # Configuración de empaquetado para PyInstaller
├── requirements.txt         # Dependencias del proyecto
├── resource/
│   └── icon.png             # Ícono para la bandeja del sistema
├── static/
│   ├── index.html           # Estructura del panel de control web (UI)
│   ├── styles.css           # Estilos del panel web
│   └── app.js               # Lógica cliente, toggle raw/tabla, modales e importación masiva
└── src/
    ├── db/
    │   ├── database.py      # Conexión SQLite compatible con PyInstaller
    │   └── models.py        # Modelos: AppSetting, Service, Endpoint, Scenario, RequestLog
    ├── engine/
    │   ├── matcher.py       # Resolución de rutas por regex y validación recursiva de body_schema
    │   ├── dispatcher.py    # Selector de escenarios, placeholders dinámicos y latencia
    │   └── importer.py      # Parser e importador masivo OpenAPI 3.x / Swagger 2.0 / Postman
    └── server/
        └── app.py           # Endpoints administrativos (/_admin/api) y Catch-All Router
```

---

## 🚀 Ejecución y Compilación

### 1. Ejecución en Modo Desarrollo

Con el entorno virtual activo:

```powershell
pip install -r requirements.txt
python main.py
```

Al iniciar, aparecerá el ícono de **DittoMock** junto al reloj de Windows. Haz clic derecho sobre él y selecciona **Abrir Panel (:8081)** (o ingresa a `http://localhost:8081/_admin`).

### 2. Compilar Ejecutable Standalone (`.exe`)

Para generar el ejecutable independiente y correrlo sin tener VS Code ni consolas abiertas (asegúrate de cerrar antes cualquier instancia previa en la bandeja del sistema):

```bash
./venv/Scripts/python.exe -m PyInstaller --clean DittoMock.spec
```

El binario se generará en `dist/DittoMock.exe`. Al ejecutarlo, creará el archivo `ditto_mock.db` en el mismo directorio donde esté ubicado el `.exe`.

---

## 🔄 Flujo de Uso Rápido

1. Abre el panel web desde el menú del reloj (**Abrir Panel**).
2. En la pestaña **➕ Nuevo Servicio / Endpoint**:
   * Crea un servicio (ej. `mi-servicio`) o importa directamente una spec Swagger/OpenAPI/Postman.
   * Registra el endpoint (ej. `POST` `/xxx/mi-servicio/test`) y define su esquema JSON clave-tipo (en modo `raw`) o sus parámetros.
   * Carga una o más respuestas JSON con su código HTTP (`200`, `400`, `500`) y latencia simulada.
3. En tu aplicación cliente (ej. `application.yml` en Spring Boot o Postman), apunta la URL base hacia `http://localhost:<puerto_activo>`.
4. Controla los escenarios en vivo desde **🎛️ Endpoints y Control** y audita las llamadas entrantes en **🕵️ Monitor de Tráfico**.
