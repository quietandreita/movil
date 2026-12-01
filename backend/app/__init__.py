"""Arranque de la API: configuración, manejo de errores y registro de todos los módulos."""

import logging

import pymysql
from flask import Flask, g
from werkzeug.exceptions import HTTPException

from app import db
from app.comunes import ErrorAPI, ProveedorJSON, respuesta_error, respuesta_exito
from app.config import Config
from app.avisos_citas import iniciar_recordatorios

_MENSAJES_HTTP = {
    400: "La solicitud no es válida.",
    404: "El recurso solicitado no existe.",
    405: "Método HTTP no permitido para esta ruta.",
    413: "La información enviada es demasiado grande.",
    415: "El contenido debe enviarse en formato JSON.",
}


def _registrar_manejadores_error(app: Flask) -> None:
    """Todo error termina en una respuesta JSON clara, sin detalles técnicos."""

    @app.errorhandler(ErrorAPI)
    def manejar_error_api(error: ErrorAPI):
        return respuesta_error(error.mensaje, error.estado, error.codigo, error.detalles)

    @app.errorhandler(HTTPException)
    def manejar_error_http(error: HTTPException):
        estado = error.code or 500
        mensaje = _MENSAJES_HTTP.get(estado, "No fue posible procesar la solicitud.")
        return respuesta_error(mensaje, estado, f"HTTP_{estado}")

    @app.errorhandler(pymysql.MySQLError)
    def manejar_error_mysql(error: pymysql.MySQLError):
        app.logger.exception("Error de MySQL: %s", error)
        if isinstance(error, pymysql.OperationalError):
            return respuesta_error(
                "No fue posible comunicarse con la base de datos.",
                503,
                "BASE_DATOS_NO_DISPONIBLE",
            )
        return respuesta_error(
            "Ocurrió un error al procesar la información.", 500, "ERROR_BASE_DATOS"
        )

    @app.errorhandler(Exception)
    def manejar_error_inesperado(error: Exception):
        app.logger.exception("Error inesperado: %s", error)
        return respuesta_error("Ocurrió un error inesperado.", 500, "ERROR_INTERNO")


def _registrar_rutas(app: Flask) -> None:
    from app.agenda import agenda_bp
    from app.auth import auth_bp
    from app.catalogos import catalogos_bp
    from app.citas import citas_bp
    from app.clientas import clientas_bp
    from app.cotizaciones import cotizaciones_bp
    from app.inventario import inventario_bp
    from app.notificaciones import notificaciones_bp
    from app.usuarios import usuarios_bp

    @app.get("/api/salud")
    def salud():
        """Comprueba que la API responde y que la conexión con MySQL funciona."""
        with db.transaccion() as cursor:
            cursor.execute("SELECT 1 AS ok")
            cursor.fetchone()
        return respuesta_exito(
            {"api": "activa", "base_datos": "conectada"},
            "Conexión con la base de datos correcta.",
        )

    for modulo in (
        auth_bp,
        catalogos_bp,
        citas_bp,
        agenda_bp,
        cotizaciones_bp,
        inventario_bp,
        notificaciones_bp,
        clientas_bp,
        usuarios_bp,
    ):
        app.register_blueprint(modulo)


def create_app(config_clase: type[Config] = Config) -> Flask:
    config_clase.validar()

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    app = Flask(__name__)
    app.config.from_object(config_clase)
    app.json = ProveedorJSON(app)

    db.init_app(app)
    _registrar_manejadores_error(app)
    _registrar_rutas(app)

    @app.after_request
    def agregar_token_renovado(respuesta):
        """Renovación por actividad: cada respuesta correcta lleva un token nuevo."""
        token = g.get("token_renovado")
        if token and respuesta.status_code < 400:
            respuesta.headers["X-Token-Renovado"] = token
        return respuesta

    iniciar_recordatorios(app)
    return app
