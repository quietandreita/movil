"""Conexión con MySQL: una conexión por petición y transacciones con COMMIT/ROLLBACK."""

from contextlib import contextmanager
from typing import Iterator

import pymysql
from flask import Flask, current_app, g
from pymysql.cursors import DictCursor

from app.comunes import ErrorBaseDatos


def _crear_conexion() -> pymysql.connections.Connection:
    cfg = current_app.config
    return pymysql.connect(
        host=cfg["DB_HOST"],
        port=cfg["DB_PORT"],
        user=cfg["DB_USUARIO"],
        password=cfg["DB_CONTRASENA"],
        database=cfg["DB_NOMBRE"],
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
        connect_timeout=5,
    )


def obtener_conexion() -> pymysql.connections.Connection:
    """Una conexión por petición HTTP; se cierra automáticamente al terminar."""
    if "db" not in g:
        try:
            g.db = _crear_conexion()
        except pymysql.MySQLError as error:
            current_app.logger.error("No fue posible conectar con MySQL: %s", error)
            raise ErrorBaseDatos(
                "No fue posible conectar con la base de datos. Intenta más tarde."
            ) from error
    return g.db


def cerrar_conexion(_excepcion=None) -> None:
    conexion = g.pop("db", None)
    if conexion is not None:
        try:
            conexion.close()
        except pymysql.MySQLError:
            pass


@contextmanager
def transaccion() -> Iterator[DictCursor]:
    """Entrega un cursor. Si todo sale bien hace COMMIT; si hay cualquier error, ROLLBACK.

    Todas las consultas deben usar parámetros (%s), nunca concatenar valores en el SQL.
    """
    conexion = obtener_conexion()
    try:
        with conexion.cursor() as cursor:
            yield cursor
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise


def init_app(app: Flask) -> None:
    app.teardown_appcontext(cerrar_conexion)
