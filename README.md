 <div align="center">
  <img src="resource/icon.png" alt="DittoMock Logo" width="110" />
  <h1>DittoMock</h1>
  <p><strong>Servidor simulador (Mock Hub) local y dinámico para microservicios</strong></p>
</div>

**DittoMock** es un servidor simulador (*Mock Hub*) local y dinámico desarrollado en Python, diseñado para desacoplar el desarrollo y testing de microservicios cuando los servicios aguas arriba aún no están implementados, están inestables o requieren simular respuestas específicas (éxitos, errores de negocio, caídas o latencia).

Funciona como una aplicación de escritorio liviana en segundo plano alojada en la bandeja del sistema (*System Tray*), persistiendo toda su configuración y auditoría de tráfico en una base de datos SQLite local sin necesidad de contenedores Docker ni configuraciones externas.

---

## 🛠️ Stack Tecnológico

* **Backend & API:** FastAPI + Uvicorn
* **Persistencia:** SQLite + SQLAlchemy ORM (`dittomock.db`)
* **Interfaz de Control:** Panel Web modular (`static/index.html`, `static/styles.css`, `static/app.js`) servido en `/_admin`
* **Integración Desktop:** `pystray` + `Pillow` (ejecución silenciosa en el reloj del sistema)
* **Empaquetado:** PyInstaller (`DittoMock.exe` autónomo)

---

## ✨ Características Principales

* **Catch-All Router Dinámico:** Intercepta cualquier ruta y método HTTP (`GET`, `POST`, `PUT`, `DELETE`, `PATCH`), soportando parámetros dinámicos en el path (ej. `/api/v1/orders/{order_id}`).
* **Importación Masiva (Swagger / OpenAPI y Postman):** Crea microservicios, endpoints y escenarios automáticamente pegando la URL de Swagger UI (con autodescubrimiento de `api-docs`), un JSON de OpenAPI 3.x / Swagger 2.0 o una Colección de Postman v2.1, permitiendo definir un *Base Path* personalizado.
* **Validación de Contrato de Entrada (Estilo Postman):** Permite exigir *Query Params*, tipo de *Body* (`none`, `raw`, `x-www-form-urlencoded`, `form-data`), campos obligatorios, valores discriminadores para diferenciar variantes sobre una misma ruta y archivos adjuntos (`multipart/form-data`), rechazando con `400 Bad Request` si no se cumple el contrato.
* **Motor de Respuestas Dinámicas:** Genera automáticamente tokens **JWT** válidos en campos de token (`access_token`, `jwt`, etc.), valores tipados (`uuid`, `datetime`, `date`, `number`, `float`, `boolean`) e interpolación de parámetros recibidos en la petición (`{{param}}`).
* **Modos de Respuesta en Vivo:** Alterna el comportamiento de cada endpoint desde el panel web sin reiniciar:
  * 🎯 **Fijo (`fixed`):** Devuelve siempre el escenario seleccionado como activo (ej. `200 OK`).
  * 💥 **Solo Errores (`errors_only`):** Selecciona aleatoriamente entre los escenarios configurados con status $\ge 400$.
  * 🎲 **Aleatorio (`random`):** Alterna entre todos los escenarios disponibles según sus pesos.
  * 🏷️ **Override por Header:** Permite forzar un escenario puntual enviando el header `X-DittoMock-Scenario: <nombre_escenario>`.
* **Gestión Masiva por Microservicio:** Permite editar nombre, descripción y aplicar o reemplazar el *Base Path* de todos los endpoints de un servicio en un solo clic.
* **Gestión de Puerto Inteligente:** Intenta levantar en el puerto preferido configurado desde la UI (por defecto `8081`). Si el puerto está ocupado por otra aplicación, busca automáticamente el siguiente puerto disponible (`8082`, `8083`, etc.).
* **Monitor de Tráfico:** Audita en tiempo real las peticiones recibidas, mostrando payloads JSON formateados, campos de formulario y metadatos de archivos adjuntos (nombre, tipo MIME y peso en bytes).

---

## 📂 Estructura del Proyecto

```text
DittoMock/
├── main.py                  # Punto de entrada: inicializa SQLite, Uvicorn y System Tray
├── DittoMock.spec           # Configuración de empaquetado para PyInstaller
├── requirements.txt         # Dependencias del proyecto
├── resource/
│   └── icon.png             # Ícono para la bandeja del sistema
├── static/
│   ├── index.html           # Estructura del panel de control web (UI)
│   ├── styles.css           # Estilos del panel web
│   └── app.js               # Lógica cliente, modales e importación masiva
└── src/
    ├── db/
    │   ├── database.py      # Conexión SQLite compatible con PyInstaller
    │   └── models.py        # Modelos: AppSetting, Service, Endpoint, Scenario, RequestLog
    ├── engine/
    │   ├── matcher.py       # Resolución de rutas por regex y validación de contratos
    │   ├── dispatcher.py    # Selector de escenarios, placeholders dinámicos y latencia
    │   └── importer.py      # Parser e importador masivo OpenAPI / Swagger / Postman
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

Para generar el ejecutable independiente y correrlo sin tener VS Code ni consolas abiertas:

```powershell
pyinstaller --clean DittoMock.spec
```

El binario se generará en `dist/DittoMock.exe`. Al ejecutarlo, creará la base de datos SQLite local en el mismo directorio donde esté ubicado el `.exe`.

---

## 🔄 Flujo de Uso Rápido

1. Abre el panel web desde el menú del reloj (**Abrir Panel**).
2. En la pestaña **➕ Nuevo Servicio / Endpoint**:
   * **Importación rápida:** Pega la URL de tu Swagger UI o un JSON de OpenAPI / Postman (opcionalmente indicando un *Base Path*) para generar el servicio y todos sus endpoints automáticamente.
   * **Alta manual:** Crea un servicio (ej. `orders-service`), registra el endpoint (ej. `POST` `/api/v1/orders`) con su contrato de entrada y carga sus respuestas JSON con código HTTP y latencia simulada.
3. En tu aplicación cliente (ej. `application-dev.yml` en Spring Boot o Postman), apunta la URL base hacia `http://localhost:<puerto_activo>`.
4. Controla los escenarios en vivo desde **🎛️ Endpoints y Control** y audita las llamadas entrantes en **🕵️ Monitor de Tráfico**.