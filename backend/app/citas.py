"""Sprint 3 – Gestión de citas (CU-02 Registrar, CU-03 Modificar, CU-04 Cancelar,
ALG-05 Disponibilidad) y el ajuste para asignar estilista y marcar citas como completadas.

GET   /api/citas                    buscar citas (por clienta o número, fecha y estado)
GET   /api/citas/disponibilidad     revisar si una estilista está libre en fecha y hora
GET   /api/citas/<id>               detalle de una cita
POST  /api/citas                    registrar cita
PUT   /api/citas/<id>               modificar cita
PATCH /api/citas/<id>/cancelar      cancelar cita
PATCH /api/citas/<id>/completar     marcar cita como completada
"""

from datetime import date, datetime, time
from typing import Any, Optional

from flask import Blueprint, current_app, g

from app.catalogos import es_estilista_activa, obtener_cliente, obtener_servicio
from app.avisos_citas import TIPO_CONFIRMACION, entregar, registrar_aviso
from app.comunes import (
    ErrorConflicto,
    ErrorNoEncontrado,
    ErrorPermiso,
    Validador,
    error_de_campo,
    obtener_json,
    parametros,
    respuesta_exito,
)
from app.db import transaccion
from app.seguridad import MODULO_AGENDA, MODULO_CITAS, ROL_ESTILISTA, requiere_modulo

citas_bp = Blueprint("citas", __name__, url_prefix="/api/citas")

ESTADOS_CITA = ("Programada", "Completada", "Cancelada")
MAX_OBSERVACIONES = 500
MENSAJE_HORARIO_OCUPADO = (
    "La estilista ya tiene una cita en esa fecha y hora. Elige otro horario u otra estilista."
)

# ---------------------------------------------------------------------------
# Consultas a la base de datos
# ---------------------------------------------------------------------------

# id_usuario = quién registró la cita; id_estilista = quién la atiende.
# También la usa la agenda.
SELECT_CITA = """
    SELECT c.id_cita, c.fecha, c.hora, c.estado, c.observaciones,
           c.id_cliente, cl.nombre AS cliente, cl.telefono AS telefono_cliente,
           c.id_servicio, s.nombre AS servicio,
           c.id_estilista, CONCAT(e.nombre, ' ', e.apellido) AS estilista,
           c.id_usuario, CONCAT(u.nombre, ' ', u.apellido) AS registrada_por
    FROM cita c
    INNER JOIN cliente cl ON cl.id_cliente = c.id_cliente
    INNER JOIN servicio s ON s.id_servicio = c.id_servicio
    INNER JOIN usuario e ON e.id_usuario = c.id_estilista
    INNER JOIN usuario u ON u.id_usuario = c.id_usuario
"""


def obtener_cita(cursor, id_cita: int, bloquear: bool = False) -> Optional[dict[str, Any]]:
    sql = SELECT_CITA + " WHERE c.id_cita = %s"
    if bloquear:
        sql += " FOR UPDATE"
    cursor.execute(sql, (id_cita,))
    return cursor.fetchone()


def existe_conflicto(
    cursor, id_estilista: int, fecha: date, hora: time, excluir_id: Optional[int] = None
) -> bool:
    """ALG-05 ajustado: una estilista solo puede atender una cita por horario.
    Las citas canceladas no ocupan el horario.

    FOR UPDATE bloquea ese horario de esa estilista hasta el COMMIT, para que
    dos registros simultáneos no puedan ocuparlo.
    """
    cursor.execute(
        """
        SELECT id_cita
        FROM cita
        WHERE id_estilista = %s
          AND fecha = %s
          AND hora = %s
          AND estado <> 'Cancelada'
          AND (%s IS NULL OR id_cita <> %s)
        LIMIT 1
        FOR UPDATE
        """,
        (id_estilista, fecha, hora, excluir_id, excluir_id),
    )
    return cursor.fetchone() is not None


# ---------------------------------------------------------------------------
# Validaciones y reglas que comparten varias rutas
# ---------------------------------------------------------------------------

def leer_datos_cita(datos: dict[str, Any], con_cliente: bool) -> dict[str, Any]:
    """Campos de una cita. Al modificar no se pide la clienta (ENT-03).
    ENT-02: no se permiten fechas ni horas que ya pasaron."""
    validador = Validador(datos)
    cita = {}
    if con_cliente:
        cita["id_cliente"] = validador.entero_positivo("id_cliente", "cliente")
    cita["id_servicio"] = validador.entero_positivo("id_servicio", "servicio")
    cita["id_estilista"] = validador.entero_positivo("id_estilista", "estilista")
    cita["fecha"] = validador.fecha("fecha", "fecha")
    cita["hora"] = validador.hora("hora", "hora")
    cita["observaciones"] = validador.texto(
        "observaciones", "observaciones", requerido=False, max_longitud=MAX_OBSERVACIONES
    )

    fecha, hora = cita["fecha"], cita["hora"]
    if fecha is not None:
        ahora = datetime.now()
        if fecha < ahora.date():
            validador.agregar_error("fecha", "No se permiten fechas anteriores al día actual.")
        elif hora is not None and fecha == ahora.date() and hora <= ahora.time():
            validador.agregar_error("hora", "La hora seleccionada ya pasó.")

    validador.verificar()
    return cita


def revisar_servicio_y_estilista(cursor, cita: dict[str, Any]) -> None:
    if obtener_servicio(cursor, cita["id_servicio"]) is None:
        raise error_de_campo("id_servicio", "El servicio seleccionado no existe.")
    if not es_estilista_activa(cursor, cita["id_estilista"]):
        raise error_de_campo("id_estilista", "La estilista seleccionada no existe o no está activa.")


def obtener_programada(cursor, id_cita: int, accion: str) -> dict[str, Any]:
    """Solo las citas Programadas se pueden modificar, cancelar o completar."""
    cita = obtener_cita(cursor, id_cita, bloquear=True)
    if cita is None:
        raise ErrorNoEncontrado("La cita no existe.")
    if cita["estado"] != "Programada":
        raise ErrorConflicto(
            f"Solo pueden {accion} citas programadas. Esta cita está {cita['estado'].lower()}.",
            codigo="ESTADO_NO_PERMITIDO",
        )
    return cita


def revisar_acceso_estilista(cita: dict[str, Any], usuario: dict[str, Any]) -> None:
    """Una estilista solo puede ver y completar las citas que ella atiende."""
    if usuario["rol"] == ROL_ESTILISTA and cita["id_estilista"] != usuario["id_usuario"]:
        raise ErrorPermiso("Esta cita está asignada a otra estilista.")


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@citas_bp.get("")
@requiere_modulo(MODULO_CITAS)
def buscar():
    validador = Validador(parametros())
    busqueda = validador.texto("busqueda", "búsqueda", requerido=False, max_longitud=100)
    fecha = validador.fecha("fecha", "fecha", requerido=False)
    estado = validador.texto("estado", "estado", requerido=False, max_longitud=20)
    if estado is not None and estado not in ESTADOS_CITA:
        validador.agregar_error("estado", "El estado debe ser Programada, Completada o Cancelada.")
    validador.verificar()

    # Por número de cita o nombre de la clienta, con filtros opcionales
    condiciones: list[str] = []
    valores: list[Any] = []
    if busqueda:
        if busqueda.isdigit():
            condiciones.append("(c.id_cita = %s OR cl.nombre LIKE %s)")
            valores.extend([int(busqueda), f"%{busqueda}%"])
        else:
            condiciones.append("cl.nombre LIKE %s")
            valores.append(f"%{busqueda}%")
    if fecha:
        condiciones.append("c.fecha = %s")
        valores.append(fecha)
    if estado:
        condiciones.append("c.estado = %s")
        valores.append(estado)

    sql = SELECT_CITA
    if condiciones:
        sql += " WHERE " + " AND ".join(condiciones)
    sql += " ORDER BY c.fecha DESC, c.hora ASC LIMIT 100"

    with transaccion() as cursor:
        cursor.execute(sql, tuple(valores))
        citas = list(cursor.fetchall())
    return respuesta_exito(citas)


@citas_bp.get("/disponibilidad")
@requiere_modulo(MODULO_CITAS)
def disponibilidad():
    validador = Validador(parametros())
    id_estilista = validador.entero_positivo("id_estilista", "estilista")
    fecha = validador.fecha("fecha", "fecha")
    hora = validador.hora("hora", "hora")
    excluir = validador.entero_positivo("excluir", "cita a excluir", requerido=False)
    validador.verificar()

    with transaccion() as cursor:
        disponible = not existe_conflicto(cursor, id_estilista, fecha, hora, excluir)
    mensaje = "Horario disponible." if disponible else MENSAJE_HORARIO_OCUPADO
    return respuesta_exito({"disponible": disponible}, mensaje)


@citas_bp.get("/<int:id_cita>")
@requiere_modulo(MODULO_CITAS, MODULO_AGENDA)
def detalle(id_cita: int):
    with transaccion() as cursor:
        cita = obtener_cita(cursor, id_cita)
    if cita is None:
        raise ErrorNoEncontrado("La cita no existe.")
    revisar_acceso_estilista(cita, g.usuario)
    return respuesta_exito(cita)


@citas_bp.post("")
@requiere_modulo(MODULO_CITAS)
def registrar():
    cita = leer_datos_cita(obtener_json(), con_cliente=True)
    id_usuario = g.usuario["id_usuario"]  # quien registra se toma del token

    with transaccion() as cursor:
        if obtener_cliente(cursor, cita["id_cliente"]) is None:
            raise error_de_campo("id_cliente", "La clienta seleccionada no existe.")
        revisar_servicio_y_estilista(cursor, cita)
        if existe_conflicto(cursor, cita["id_estilista"], cita["fecha"], cita["hora"]):
            raise ErrorConflicto(MENSAJE_HORARIO_OCUPADO, codigo="HORARIO_OCUPADO")

        cursor.execute(
            """
            INSERT INTO cita (id_cliente, id_servicio, id_estilista, id_usuario, fecha, hora, estado, observaciones)
            VALUES (%s, %s, %s, %s, %s, %s, 'Programada', %s)
            """,
            (
                cita["id_cliente"], cita["id_servicio"], cita["id_estilista"], id_usuario,
                cita["fecha"], cita["hora"], cita["observaciones"],
            ),
        )
        id_cita = cursor.lastrowid
        guardada = obtener_cita(cursor, id_cita)
        aviso = registrar_aviso(cursor, id_cita, TIPO_CONFIRMACION)

    entregar([aviso])  # confirmación a la clienta, ya con la cita guardada
    current_app.logger.info("Cita %s registrada por el usuario %s.", id_cita, id_usuario)
    return respuesta_exito(guardada, "Cita registrada correctamente.", 201)


@citas_bp.put("/<int:id_cita>")
@requiere_modulo(MODULO_CITAS)
def modificar(id_cita: int):
    cita = leer_datos_cita(obtener_json(), con_cliente=False)

    with transaccion() as cursor:
        obtener_programada(cursor, id_cita, "modificarse")
        revisar_servicio_y_estilista(cursor, cita)
        # Se vuelve a revisar la disponibilidad, sin contar la propia cita
        if existe_conflicto(cursor, cita["id_estilista"], cita["fecha"], cita["hora"], excluir_id=id_cita):
            raise ErrorConflicto(MENSAJE_HORARIO_OCUPADO, codigo="HORARIO_OCUPADO")

        cursor.execute(
            """
            UPDATE cita
            SET id_servicio = %s, id_estilista = %s, fecha = %s, hora = %s, observaciones = %s
            WHERE id_cita = %s
            """,
            (
                cita["id_servicio"], cita["id_estilista"], cita["fecha"], cita["hora"],
                cita["observaciones"], id_cita,
            ),
        )
        guardada = obtener_cita(cursor, id_cita)
        aviso = registrar_aviso(cursor, id_cita, TIPO_CONFIRMACION)

    entregar([aviso])  # la clienta recibe la cita con los datos nuevos
    current_app.logger.info("Cita %s modificada por el usuario %s.", id_cita, g.usuario["id_usuario"])
    return respuesta_exito(guardada, "Cita modificada correctamente.")


@citas_bp.patch("/<int:id_cita>/cancelar")
@requiere_modulo(MODULO_CITAS)
def cancelar(id_cita: int):
    # ENT-04: el motivo es opcional
    validador = Validador(obtener_json())
    motivo = validador.texto("motivo", "motivo de cancelación", requerido=False, max_longitud=300)
    validador.verificar()

    with transaccion() as cursor:
        cita = obtener_programada(cursor, id_cita, "cancelarse")

        # El motivo se agrega a las observaciones de la cita
        observaciones = cita["observaciones"]
        if motivo:
            linea = f"Motivo de cancelación: {motivo}"
            observaciones = f"{observaciones}\n{linea}" if observaciones else linea

        # Solo cambia el estado; el registro se conserva (no hay DELETE)
        cursor.execute(
            "UPDATE cita SET estado = 'Cancelada', observaciones = %s WHERE id_cita = %s",
            (observaciones, id_cita),
        )
        guardada = obtener_cita(cursor, id_cita)

    current_app.logger.info("Cita %s cancelada por el usuario %s.", id_cita, g.usuario["id_usuario"])
    return respuesta_exito(guardada, "Cita cancelada correctamente.")


@citas_bp.patch("/<int:id_cita>/completar")
@requiere_modulo(MODULO_CITAS, MODULO_AGENDA)
def completar(id_cita: int):
    """Solo citas programadas de hoy o de fechas anteriores.
    La estilista solo puede completar las citas que ella atiende."""
    with transaccion() as cursor:
        cita = obtener_programada(cursor, id_cita, "completarse")
        revisar_acceso_estilista(cita, g.usuario)
        if cita["fecha"] > date.today():
            raise ErrorConflicto(
                "Solo se pueden marcar como completadas las citas de hoy o de fechas anteriores.",
                codigo="CITA_FUTURA",
            )
        cursor.execute("UPDATE cita SET estado = 'Completada' WHERE id_cita = %s", (id_cita,))
        guardada = obtener_cita(cursor, id_cita)

    current_app.logger.info("Cita %s completada por el usuario %s.", id_cita, g.usuario["id_usuario"])
    return respuesta_exito(guardada, "Cita marcada como completada.")
