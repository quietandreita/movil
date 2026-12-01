"""Gestión de clientas: consultar, registrar, modificar y eliminar.

GET    /api/clientes        lista de clientas (búsqueda por nombre o teléfono)
GET    /api/clientes/<id>   detalle, con cuántas citas y cotizaciones tiene
POST   /api/clientes        registrar clienta
PUT    /api/clientes/<id>   modificar clienta
DELETE /api/clientes/<id>   eliminar clienta (solo si no tiene citas ni cotizaciones)

Las citas y cotizaciones también usan la lista de clientas para elegir a quién atender.
"""

import re
from typing import Any, Optional

import pymysql
from flask import Blueprint, current_app, g

from app.comunes import (
    ErrorConflicto,
    ErrorNoEncontrado,
    Validador,
    obtener_json,
    parametros,
    respuesta_exito,
)
from app.db import transaccion
from app.seguridad import MODULO_CITAS, MODULO_CLIENTAS, MODULO_COTIZACIONES, requiere_modulo

clientas_bp = Blueprint("clientas", __name__, url_prefix="/api/clientes")

MAX_NOMBRE = 100
MAX_OBSERVACIONES = 500
DIGITOS_TELEFONO = 10
ERROR_REGISTRO_RELACIONADO_MYSQL = 1451  # no se puede borrar: otra tabla lo usa
MENSAJE_CON_HISTORIAL = (
    "No se puede eliminar porque la clienta tiene citas o cotizaciones registradas. "
    "Puedes modificar sus datos, pero su historial se conserva."
)


# ---------------------------------------------------------------------------
# Consultas a la base de datos, obtener_cliente también la usan citas y cotizaciones

def obtener_cliente(cursor, id_cliente: int) -> Optional[dict[str, Any]]:
    cursor.execute(
        "SELECT id_cliente, nombre, telefono, observaciones FROM cliente WHERE id_cliente = %s",
        (id_cliente,),
    )
    return cursor.fetchone()


def contar_historial(cursor, id_cliente: int) -> dict[str, int]:
    cursor.execute(
        """
        SELECT (SELECT COUNT(*) FROM cita WHERE id_cliente = %s) AS num_citas,
               (SELECT COUNT(*) FROM cotizacion WHERE id_cliente = %s) AS num_cotizaciones
        """,
        (id_cliente, id_cliente),
    )
    fila = cursor.fetchone()
    return {"num_citas": int(fila["num_citas"]), "num_cotizaciones": int(fila["num_cotizaciones"])}


def existe_duplicada(cursor, nombre: str, telefono: str, excluir_id: Optional[int] = None) -> bool:
    """Misma clienta = mismo nombre y mismo teléfono (sin distinguir mayúsculas)."""
    cursor.execute(
        """
        SELECT id_cliente
        FROM cliente
        WHERE nombre = %s AND telefono = %s
          AND (%s IS NULL OR id_cliente <> %s)
        LIMIT 1
        """,
        (nombre, telefono, excluir_id, excluir_id),
    )
    return cursor.fetchone() is not None


# ---------------------------------------------------------------------------
# Validación

def leer_datos_clienta(datos: dict[str, Any]) -> dict[str, Any]:
    validador = Validador(datos)
    nombre = validador.texto("nombre", "nombre", max_longitud=MAX_NOMBRE)
    telefono = validador.texto("telefono", "teléfono", max_longitud=20)
    observaciones = validador.texto(
        "observaciones", "observaciones", requerido=False, max_longitud=MAX_OBSERVACIONES
    )

    if telefono is not None:
        telefono = re.sub(r"[\s\-()]", "", telefono)  # se aceptan espacios, guiones y paréntesis
        if not re.fullmatch(rf"\d{{{DIGITOS_TELEFONO}}}", telefono):
            validador.agregar_error("telefono", f"El teléfono debe tener {DIGITOS_TELEFONO} dígitos.")

    validador.verificar()
    return {
        "nombre": " ".join(nombre.split()),  # quitar espacios repetidos
        "telefono": telefono,
        "observaciones": observaciones,
    }


# ---------------------------------------------------------------------------
# Rutas

@clientas_bp.get("")
@requiere_modulo(MODULO_CLIENTAS, MODULO_CITAS, MODULO_COTIZACIONES)
def listar():
    validador = Validador(parametros())
    busqueda = validador.texto("busqueda", "búsqueda", requerido=False, max_longitud=100)
    validador.verificar()

    with transaccion() as cursor:
        if busqueda:
            patron = f"%{busqueda}%"
            cursor.execute(
                """
                SELECT id_cliente, nombre, telefono, observaciones
                FROM cliente
                WHERE nombre LIKE %s OR telefono LIKE %s
                ORDER BY nombre
                LIMIT 100
                """,
                (patron, patron),
            )
        else:
            cursor.execute(
                """
                SELECT id_cliente, nombre, telefono, observaciones
                FROM cliente
                ORDER BY nombre
                LIMIT 100
                """
            )
        clientas = list(cursor.fetchall())
    return respuesta_exito(clientas)


@clientas_bp.get("/<int:id_cliente>")
@requiere_modulo(MODULO_CLIENTAS)
def detalle(id_cliente: int):
    with transaccion() as cursor:
        clienta = obtener_cliente(cursor, id_cliente)
        if clienta is None:
            raise ErrorNoEncontrado("La clienta no existe.")
        clienta.update(contar_historial(cursor, id_cliente))
    return respuesta_exito(clienta)


@clientas_bp.post("")
@requiere_modulo(MODULO_CLIENTAS)
def registrar():
    clienta = leer_datos_clienta(obtener_json())

    with transaccion() as cursor:
        if existe_duplicada(cursor, clienta["nombre"], clienta["telefono"]):
            raise ErrorConflicto(
                "Ya existe una clienta con ese nombre y teléfono.", codigo="CLIENTA_DUPLICADA"
            )
        cursor.execute(
            "INSERT INTO cliente (nombre, telefono, observaciones) VALUES (%s, %s, %s)",
            (clienta["nombre"], clienta["telefono"], clienta["observaciones"]),
        )
        id_cliente = cursor.lastrowid
        guardada = obtener_cliente(cursor, id_cliente)
        guardada.update(num_citas=0, num_cotizaciones=0)

    current_app.logger.info("Clienta %s registrada por el usuario %s.", id_cliente, g.usuario["id_usuario"])
    return respuesta_exito(guardada, "Clienta registrada correctamente.", 201)


@clientas_bp.put("/<int:id_cliente>")
@requiere_modulo(MODULO_CLIENTAS)
def modificar(id_cliente: int):
    clienta = leer_datos_clienta(obtener_json())

    with transaccion() as cursor:
        if obtener_cliente(cursor, id_cliente) is None:
            raise ErrorNoEncontrado("La clienta no existe.")
        if existe_duplicada(cursor, clienta["nombre"], clienta["telefono"], excluir_id=id_cliente):
            raise ErrorConflicto(
                "Ya existe otra clienta con ese nombre y teléfono.", codigo="CLIENTA_DUPLICADA"
            )
        cursor.execute(
            "UPDATE cliente SET nombre = %s, telefono = %s, observaciones = %s WHERE id_cliente = %s",
            (clienta["nombre"], clienta["telefono"], clienta["observaciones"], id_cliente),
        )
        guardada = obtener_cliente(cursor, id_cliente)
        guardada.update(contar_historial(cursor, id_cliente))

    current_app.logger.info("Clienta %s modificada por el usuario %s.", id_cliente, g.usuario["id_usuario"])
    return respuesta_exito(guardada, "Datos de la clienta actualizados.")


@clientas_bp.delete("/<int:id_cliente>")
@requiere_modulo(MODULO_CLIENTAS)
def eliminar(id_cliente: int):
    try:
        with transaccion() as cursor:
            if obtener_cliente(cursor, id_cliente) is None:
                raise ErrorNoEncontrado("La clienta no existe.")
            historial = contar_historial(cursor, id_cliente)
            if historial["num_citas"] or historial["num_cotizaciones"]:
                raise ErrorConflicto(MENSAJE_CON_HISTORIAL, codigo="CLIENTA_CON_HISTORIAL")
            cursor.execute("DELETE FROM cliente WHERE id_cliente = %s", (id_cliente,))
    except pymysql.err.IntegrityError as error:
        # Respaldo por si se registró una cita o cotización mientras se eliminaba
        if error.args and error.args[0] == ERROR_REGISTRO_RELACIONADO_MYSQL:
            raise ErrorConflicto(MENSAJE_CON_HISTORIAL, codigo="CLIENTA_CON_HISTORIAL") from error
        raise

    current_app.logger.info("Clienta %s eliminada por el usuario %s.", id_cliente, g.usuario["id_usuario"])
    return respuesta_exito(None, "Clienta eliminada correctamente.")
