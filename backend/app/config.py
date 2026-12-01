import os

from dotenv import load_dotenv

load_dotenv()


def _entero(nombre: str, defecto: int) -> int:
    valor = os.getenv(nombre)
    if valor is None or valor.strip() == "":
        return defecto
    try:
        return int(valor)
    except ValueError as error:
        raise RuntimeError(f"La variable {nombre} debe ser un número entero.") from error


def _booleano(nombre: str, defecto: bool) -> bool:
    valor = os.getenv(nombre)
    if valor is None or valor.strip() == "":
        return defecto
    return valor.strip().lower() in ("1", "true", "si", "sí", "yes")


class Config:
    # Servidor
    APP_HOST = os.getenv("APP_HOST", "0.0.0.0")
    APP_PORT = _entero("APP_PORT", 5000)
    APP_DEBUG = _booleano("APP_DEBUG", False)

    # Base de datos
    DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
    DB_PORT = _entero("DB_PORT", 3306)
    DB_USUARIO = os.getenv("DB_USUARIO", "")
    DB_CONTRASENA = os.getenv("DB_CONTRASENA", "")
    DB_NOMBRE = os.getenv("DB_NOMBRE", "geo_salon_app")

    # Seguridad
    JWT_SECRETO = os.getenv("JWT_SECRETO", "")
    SESION_MINUTOS_INACTIVIDAD = _entero("SESION_MINUTOS_INACTIVIDAD", 30)
    LOGIN_MAX_INTENTOS = _entero("LOGIN_MAX_INTENTOS", 5)
    LOGIN_MINUTOS_BLOQUEO = _entero("LOGIN_MINUTOS_BLOQUEO", 15)

    # Notificaciones: "local" guarda y muestra la alerta dentro del sistema.
    # "whatsapp" queda preparado, pero requiere credenciales reales del proveedor del servicio.
    NOTIFICADOR = os.getenv("NOTIFICADOR", "local").strip().lower()
    WHATSAPP_API_URL = os.getenv("WHATSAPP_API_URL", "")
    WHATSAPP_TOKEN = os.getenv("WHATSAPP_TOKEN", "")
    WHATSAPP_TELEFONO_DESTINO = os.getenv("WHATSAPP_TELEFONO_DESTINO", "")
    WHATSAPP_PLANTILLA = os.getenv("WHATSAPP_PLANTILLA", "")  # alertas de inventario
    WHATSAPP_IDIOMA = os.getenv("WHATSAPP_IDIOMA", "es")
    WHATSAPP_PREFIJO_PAIS = os.getenv("WHATSAPP_PREFIJO_PAIS", "52")

    # Avisos a clientas: plantillas (vacías = texto libre) y recordatorio previo a la cita
    WHATSAPP_PLANTILLA_CONFIRMACION = os.getenv("WHATSAPP_PLANTILLA_CONFIRMACION", "")
    WHATSAPP_PLANTILLA_RECORDATORIO = os.getenv("WHATSAPP_PLANTILLA_RECORDATORIO", "")
    RECORDATORIOS_ACTIVOS = _booleano("RECORDATORIOS_ACTIVOS", True)
    RECORDATORIO_MINUTOS_ANTES = _entero("RECORDATORIO_MINUTOS_ANTES", 1440)  # 24 horas
    RECORDATORIO_INTERVALO_SEGUNDOS = _entero("RECORDATORIO_INTERVALO_SEGUNDOS", 60)

    WHATSAPP_PLANTILLA_PEDIDO = os.getenv("WHATSAPP_PLANTILLA_PEDIDO", "")  # pedido al proveedor

    # Límite del cuerpo de las peticiones (1 MB)
    MAX_CONTENT_LENGTH = 1024 * 1024

    @classmethod
    def validar(cls) -> None:
        """Detiene el arranque si falta configuración obligatoria (sin mostrar valores)."""
        faltantes = [
            nombre
            for nombre in ("DB_USUARIO", "DB_CONTRASENA", "DB_NOMBRE", "JWT_SECRETO")
            if not getattr(cls, nombre)
        ]
        if faltantes:
            raise RuntimeError(
                "Faltan variables en backend/.env: " + ", ".join(faltantes)
            )
        if len(cls.JWT_SECRETO) < 32:
            raise RuntimeError("JWT_SECRETO debe tener al menos 32 caracteres.")
