"""Listas de consulta que usan otros módulos: clientas, servicios y estilistas.
Son de solo lectura; los registros se cargan desde los archivos .sql.

GET /api/clientes     clientas (con búsqueda por nombre o teléfono)
GET /api/servicios    servicios del salón con su precio
GET /api/estilistas   estilistas activas (para asignar citas y filtrar la agenda)
"""

from typing import Any, Optional

from flask import Blueprint

from app.comunes import Validador, parametros, respuesta_exito
from app.db import transaccion
from app.seguridad import MODULO_AGENDA, MODULO_CITAS, MODULO_COTIZACIONES, requiere_modulo

catalogos_bp = Blueprint("catalogos", __name__, url_prefix="/api")


# ---------------------------------------------------------------------------
# Consultas a la base de datos (también las usan citas y cotizaciones)
# ---------------------------------------------------------------------------

def obtener_cliente(cursor, id_cliente: int) -> Optional[dict[str, Any]]:
    cursor.execute(
        "SELECT id_cliente, nombre, telefono, observaciones FROM cliente WHERE id_cliente = %s",
        (id_cliente,),
    )
    return cursor.fetchone()


def obtener_servicio(cursor, id_servicio: int) -> Optional[dict[str, Any]]:
    cursor.execute(
        """
        SELECT id_servicio, nombre, descripcion, precio_base
        FROM servicio
        WHERE id_servicio = %s
        """,
        (id_servicio,),
    )
    return cursor.fetchone()


def es_estilista_activa(cursor, id_usuario: int) -> bool:
    cursor.execute(
        """
        SELECT u.id_usuario
        FROM usuario u
        INNER JOIN rol r ON r.id_rol = u.id_rol
        WHERE u.id_usuario = %s AND r.nombre_rol = 'Estilista' AND u.estatus = TRUE
        """,
        (id_usuario,),
    )
    return cursor.fetchone() is not None


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@catalogos_bp.get("/clientes")
@requiere_modulo(MODULO_CITAS, MODULO_COTIZACIONES)
def listar_clientes():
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
        clientes = list(cursor.fetchall())
    return respuesta_exito(clientes)


@catalogos_bp.get("/servicios")
@requiere_modulo(MODULO_CITAS, MODULO_COTIZACIONES)
def listar_servicios():
    with transaccion() as cursor:
        cursor.execute(
            """
            SELECT id_servicio, nombre, descripcion, precio_base
            FROM servicio
            ORDER BY nombre
            """
        )
        servicios = list(cursor.fetchall())
    return respuesta_exito(servicios)


@catalogos_bp.get("/estilistas")
@requiere_modulo(MODULO_CITAS, MODULO_AGENDA)
def listar_estilistas():
    with transaccion() as cursor:
        cursor.execute(
            """
            SELECT u.id_usuario, CONCAT(u.nombre, ' ', u.apellido) AS nombre
            FROM usuario u
            INNER JOIN rol r ON r.id_rol = u.id_rol
            WHERE r.nombre_rol = 'Estilista' AND u.estatus = TRUE
            ORDER BY u.nombre, u.apellido
            """
        )
        estilistas = list(cursor.fetchall())
    return respuesta_exito(estilistas)
