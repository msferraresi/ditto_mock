import asyncio
import contextlib
import os
import socket
import sys
import threading
import webbrowser

from hypercorn.asyncio import serve
from hypercorn.config import Config
from PIL import Image, ImageDraw, UnidentifiedImageError
from pystray import Icon, Menu, MenuItem

from src.db.database import SessionLocal, init_db
from src.db.models import AppSetting
from src.server.app import app

ACTIVE_PORT = 8081

TRAY_TEXTS = {
    "es": {
        "title": "DittoMock (Puerto {port})",
        "open": "Abrir Panel (:{port})",
        "exit": "Salir",
    },
    "en": {
        "title": "DittoMock (Port {port})",
        "open": "Open Panel (:{port})",
        "exit": "Exit",
    },
}


def resource_path(relative_path: str) -> str:
    base_path = getattr(sys, "_MEIPASS", os.path.abspath("."))
    return os.path.join(base_path, relative_path)


def get_preferred_port() -> int:
    db = SessionLocal()
    try:
        setting = (
            db.query(AppSetting).filter(AppSetting.key == "preferred_port").first()
        )
        if setting and setting.value.isdigit():
            return int(setting.value)
        db.add(AppSetting(key="preferred_port", value="8081"))
        db.commit()
        return 8081
    finally:
        db.close()


def get_language_setting() -> str:
    db = SessionLocal()
    try:
        setting = db.query(AppSetting).filter(AppSetting.key == "language").first()
        if setting and setting.value in ("en", "es"):
            return setting.value
        db.add(AppSetting(key="language", value="es"))
        db.commit()
        return "es"
    finally:
        db.close()


def find_available_port(start_port: int) -> int:
    """Prueba el puerto configurado; si está ocupado, busca el siguiente libre."""
    port = start_port if start_port > 0 else 8081
    for candidate in range(port, port + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", candidate))
                return candidate
            except OSError:
                continue
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def create_default_icon() -> Image.Image:
    """Genera un ícono violeta estilo Ditto para la bandeja del sistema."""
    img = Image.new("RGB", (64, 64), color=(15, 23, 42))
    draw = ImageDraw.Draw(img)
    # Silueta amorfa violeta claro (#c084fc)
    draw.ellipse((8, 14, 56, 54), fill=(192, 132, 252), outline=(147, 51, 234), width=2)
    draw.ellipse((14, 10, 34, 28), fill=(192, 132, 252))
    draw.ellipse((32, 11, 50, 28), fill=(192, 132, 252))
    # Ojitos puntuales y sonrisa característica
    draw.ellipse((23, 27, 26, 30), fill=(15, 23, 42))
    draw.ellipse((38, 27, 41, 30), fill=(15, 23, 42))
    draw.arc((21, 32, 43, 42), start=10, end=170, fill=(15, 23, 42), width=2)
    return img


def start_server(port: int):
    with contextlib.ExitStack() as stack:
        if sys.stdout is None:
            sys.stdout = stack.enter_context(open(os.devnull, "w", encoding="utf-8"))
        if sys.stderr is None:
            sys.stderr = stack.enter_context(open(os.devnull, "w", encoding="utf-8"))

        config = Config()
        config.bind = [f"0.0.0.0:{port}"]
        config.alpn_protocols = ["h2", "http/1.1"]
        config.accesslog = None
        config.errorlog = None

        async def never_stop():
            await asyncio.Event().wait()

        asyncio.run(serve(app, config, shutdown_trigger=never_stop))


def hide_macos_dock_icon():
    """Oculta el ícono genérico de Python (cohete) en el Dock de macOS."""
    if sys.platform != "darwin":
        return
    try:
        from AppKit import NSApplication, NSApplicationActivationPolicyAccessory

        NSApplication.sharedApplication().setActivationPolicy_(
            NSApplicationActivationPolicyAccessory
        )
    except Exception:
        pass


if __name__ == "__main__":
    hide_macos_dock_icon()
    init_db()
    preferred = get_preferred_port()
    lang = get_language_setting()
    texts = TRAY_TEXTS.get(lang, TRAY_TEXTS["es"])
    ACTIVE_PORT = find_available_port(preferred)

    app.state.active_port = ACTIVE_PORT

    threading.Thread(target=start_server, args=(ACTIVE_PORT,), daemon=True).start()

    icon_file = resource_path(os.path.join("resource", "icon.png"))
    try:
        tray_img = Image.open(icon_file)
    except (FileNotFoundError, OSError, UnidentifiedImageError):
        tray_img = create_default_icon()

    icon = Icon(
        "DittoMock",
        tray_img,
        texts["title"].format(port=ACTIVE_PORT),
        menu=Menu(
            MenuItem(
                texts["open"].format(port=ACTIVE_PORT),
                lambda: webbrowser.open(f"http://localhost:{ACTIVE_PORT}/_admin"),
            ),
            MenuItem(texts["exit"], lambda i: os._exit(0)),
        ),
    )

    icon.run()
