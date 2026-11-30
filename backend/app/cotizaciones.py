"""Sprint 4 – Cotizaciones (CU-06 Generar con ALG-06, CU-07 Modificar con ALG-07, CU-08 Historial).

GET  /api/cotizaciones        historial (por clienta o número y rango de fechas)
GET  /api/cotizaciones/<id>   detalle con sus servicios
POST /api/cotizaciones        generar cotización
PUT  /api/cotizaciones/<id>   modificar servicios y observaciones

Los precios y totales los calcula el servidor con los precios del catálogo;
la app solo envía qué servicios y cuántos.
"""

from datetime import date
from decimal import Decimal
from typing import Any, Optional

from flask import Blueprint, current_app, g

from app.catalogos import obtener_cliente
from app.comunes import (
    ErrorNoEncontrado,
    Validador,
    error_de_campo,
    obtener_json,
    parametros,
    respuesta_exito,
)
from app.db import transaccion
from app.seguridad import MODULO_COTIZACIONES, requiere_modulo

cotizaciones_bp = Blueprint("cotizaciones", __name__, url_prefix="/api/cotizaciones")

MAX_OBSERVACIONES = 500
MAX_CANTIDAD = 999
MAX_RENGLONES = 30

# ---------------------------------------------------------------------------
# Consultas a la base de datos
# ---------------------------------------------------------------------------

# El total no se guarda en la tabla: siempre es la suma de los subtotales.
SELECT_COTIZACION = """
    SELECT co.id_cotizacion, co.fecha, co.estado, co.observaciones,
           co.id_cliente, cl.nombre AS cliente, cl.telefono AS telefono_cliente,
           COALESCE(SUM(d.subtotal), 0) AS total,
           COUNT(d.id_detalle) AS num_servicios
    FROM cotizacion co
    INNER JOIN cliente cl ON cl.id_cliente = co.id_cliente
    LEFT JOIN detalle_cotizacion d ON d.id_cotizacion = co.id_cotizacion
"""

AGRUPAR = """
    GROUP BY co.id_cotizacion, co.fecha, co.estado, co.observaciones,
             co.id_cliente, cl.nombre, cl.telefono
"""


def obtener_completa(cursor, id_cotizacion: int) -> dict[str, Any]:
    """Cabecera con su total y la lista de servicios."""
    cursor.execute(SELECT_COTIZACION + " WHERE co.id_cotizacion = %s" + AGRUPAR, (id_cotizacion,))
    cotizacion = cursor.fetchone()
    if cotizacion is None:
        raise ErrorNoEncontrado("La cotización no existe.")

    cursor.execute(
        """
        SELECT d.id_detalle, d.id_servicio, s.nombre AS servicio,
               d.cantidad, d.precio_unitario, d.subtotal
        FROM detalle_cotizacion d
        INNER JOIN servicio s ON s.id_servicio = d.id_servicio
        WHERE d.id_cotizacion = %s
        ORDER BY d.id_detalle
        """,
        (id_cotizacion,),
    )
    cotizacion["detalles"] = list(cursor.fetchall())
    return cotizacion


def guardar_detalles(cursor, id_cotizacion: int, detalles: list[dict[str, Any]]) -> None:
    cursor.executemany(
        """
        INSERT INTO detalle_cotizacion (id_cotizacion, id_servicio, cantidad, precio_unitario, subtotal)
        VALUES (%s, %s, %s, %s, %s)
        """,
        [
            (id_cotizacion, d["id_servicio"], d["cantidad"], d["precio_unitario"], d["subtotal"])
            for d in detalles
        ],
    )


# ---------------------------------------------------------------------------
# Validación y cálculo
# ---------------------------------------------------------------------------

def leer_servicios(validador: Validador, servicios: Any) -> list[dict[str, int]]:
    """ENT-05 / ENT-06: al menos un servicio, cantidades enteras mayores a cero, sin repetir.
    Solo se aceptan id_servicio y cantidad: el precio y el subtotal los calcula el servidor."""
    if not isinstance(servicios, list) or len(servicios) == 0:
        validador.agregar_error("servicios", "Agrega al menos un servicio a la cotización.")
        return []
    if len(servicios) > MAX_RENGLONES:
        validador.agregar_error("servicios", f"La cotización admite máximo {MAX_RENGLONES} servicios.")
        return []

    renglones: list[dict[str, int]] = []
    vistos: set[int] = set()
    for indice, elemento in enumerate(servicios, start=1):
        if not isinstance(elemento, dict):
            validador.agregar_error("servicios", f"El servicio {indice} no tiene un formato válido.")
            continue

        renglon = Validador(elemento)
        id_servicio = renglon.entero_positivo("id_servicio", "servicio")
        cantidad = renglon.entero_positivo("cantidad", "cantidad")
        if cantidad is not None and cantidad > MAX_CANTIDAD:
            renglon.agregar_error("cantidad", f"La cantidad máxima es {MAX_CANTIDAD}.")

        if renglon.errores:
            primer_error = next(iter(renglon.errores.values()))
            validador.agregar_error("servicios", f"Servicio {indice}: {primer_error}")
            continue
        if id_servicio in vistos:
            validador.agregar_error("servicios", "Un servicio no puede repetirse; ajusta su cantidad.")
            continue

        vistos.add(id_servicio)
        renglones.append({"id_servicio": id_servicio, "cantidad": cantidad})
    return renglones


def calcular_detalles(cursor, renglones: list[dict[str, int]]) -> tuple[list[dict[str, Any]], Decimal]:
    """ALG-06: subtotal = cantidad x precio unitario; total = suma de subtotales.
    El precio unitario se toma del catálogo de servicios, nunca de la app."""
    ids = [r["id_servicio"] for r in renglones]
    marcadores = ", ".join(["%s"] * len(ids))
    cursor.execute(
        f"SELECT id_servicio, precio_base FROM servicio WHERE id_servicio IN ({marcadores})",
        tuple(ids),
    )
    precios = {fila["id_servicio"]: fila["precio_base"] for fila in cursor.fetchall()}

    if any(id_servicio not in precios for id_servicio in ids):
        raise error_de_campo("servicios", "Uno o más servicios seleccionados no existen.")

    detalles: list[dict[str, Any]] = []
    total = Decimal("0.00")
    for renglon in renglones:
        precio_unitario = Decimal(precios[renglon["id_servicio"]])
        subtotal = (precio_unitario * renglon["cantidad"]).quantize(Decimal("0.01"))
        if subtotal <= 0:
            raise error_de_campo("servicios", "Todos los subtotales deben ser mayores a cero.")
        detalles.append(
            {
                "id_servicio": renglon["id_servicio"],
                "cantidad": renglon["cantidad"],
                "precio_unitario": precio_unitario,
                "subtotal": subtotal,
            }
        )
        total += subtotal
    return detalles, total


def leer_observaciones(validador: Validador) -> Optional[str]:
    return validador.texto(
        "observaciones", "observaciones", requerido=False, max_longitud=MAX_OBSERVACIONES
    )


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@cotizaciones_bp.get("")
@requiere_modulo(MODULO_COTIZACIONES)
def historial():
    validador = Validador(parametros())
    busqueda = validador.texto("busqueda", "búsqueda", requerido=False, max_longitud=100)
    fecha_inicio = validador.fecha("fecha_inicio", "fecha inicial", requerido=False)
    fecha_fin = validador.fecha("fecha_fin", "fecha final", requerido=False)
    if fecha_inicio and fecha_fin and fecha_inicio > fecha_fin:
        validador.agregar_error("fecha_fin", "La fecha final no puede ser anterior a la fecha inicial.")
    validador.verificar()

    condiciones: list[str] = []
    valores: list[Any] = []
    if busqueda:
        if busqueda.isdigit():
            condiciones.append("(co.id_cotizacion = %s OR cl.nombre LIKE %s)")
            valores.extend([int(busqueda), f"%{busqueda}%"])
        else:
            condiciones.append("cl.nombre LIKE %s")
            valores.append(f"%{busqueda}%")
    if fecha_inicio:
        condiciones.append("co.fecha >= %s")
        valores.append(fecha_inicio)
    if fecha_fin:
        condiciones.append("co.fecha <= %s")
        valores.append(fecha_fin)

    sql = SELECT_COTIZACION
    if condiciones:
        sql += " WHERE " + " AND ".join(condiciones)
    sql += AGRUPAR + " ORDER BY co.fecha DESC, co.id_cotizacion DESC LIMIT 200"

    with transaccion() as cursor:
        cursor.execute(sql, tuple(valores))
        cotizaciones = list(cursor.fetchall())
    return respuesta_exito(cotizaciones)


@cotizaciones_bp.get("/<int:id_cotizacion>")
@requiere_modulo(MODULO_COTIZACIONES)
def detalle(id_cotizacion: int):
    with transaccion() as cursor:
        cotizacion = obtener_completa(cursor, id_cotizacion)
    return respuesta_exito(cotizacion)


@cotizaciones_bp.post("")
@requiere_modulo(MODULO_COTIZACIONES)
def generar():
    datos = obtener_json()
    validador = Validador(datos)
    id_cliente = validador.entero_positivo("id_cliente", "cliente")
    renglones = leer_servicios(validador, datos.get("servicios"))
    observaciones = leer_observaciones(validador)
    validador.verificar()

    # Cabecera y detalles en una sola transacción: o se guarda todo o nada.
    with transaccion() as cursor:
        if obtener_cliente(cursor, id_cliente) is None:
            raise error_de_campo("id_cliente", "La clienta seleccionada no existe.")
        detalles, _total = calcular_detalles(cursor, renglones)

        cursor.execute(
            """
            INSERT INTO cotizacion (id_cliente, fecha, estado, observaciones)
            VALUES (%s, %s, 'Pendiente', %s)
            """,
            (id_cliente, date.today(), observaciones),
        )
        id_cotizacion = cursor.lastrowid
        guardar_detalles(cursor, id_cotizacion, detalles)
        cotizacion = obtener_completa(cursor, id_cotizacion)

    current_app.logger.info(
        "Cotización %s generada por el usuario %s.", id_cotizacion, g.usuario["id_usuario"]
    )
    return respuesta_exito(cotizacion, "Cotización generada correctamente.", 201)


@cotizaciones_bp.put("/<int:id_cotizacion>")
@requiere_modulo(MODULO_COTIZACIONES)
def modificar(id_cotizacion: int):
    # La clienta de una cotización existente no se cambia (interfaz 6.2.7)
    datos = obtener_json()
    validador = Validador(datos)
    renglones = leer_servicios(validador, datos.get("servicios"))
    observaciones = leer_observaciones(validador)
    validador.verificar()

    with transaccion() as cursor:
        # Se bloquea la cotización hasta el COMMIT para que dos ediciones no se mezclen
        cursor.execute(
            "SELECT id_cotizacion FROM cotizacion WHERE id_cotizacion = %s FOR UPDATE",
            (id_cotizacion,),
        )
        if cursor.fetchone() is None:
            raise ErrorNoEncontrado("La cotización no existe.")

        # ALG-07: los importes se recalculan después de cualquier modificación
        detalles, _total = calcular_detalles(cursor, renglones)

        # Los renglones se reemplazan por los nuevos; la cotización se conserva
        cursor.execute("DELETE FROM detalle_cotizacion WHERE id_cotizacion = %s", (id_cotizacion,))
        guardar_detalles(cursor, id_cotizacion, detalles)
        cursor.execute(
            "UPDATE cotizacion SET observaciones = %s WHERE id_cotizacion = %s",
            (observaciones, id_cotizacion),
        )
        cotizacion = obtener_completa(cursor, id_cotizacion)

    current_app.logger.info(
        "Cotización %s modificada por el usuario %s.", id_cotizacion, g.usuario["id_usuario"]
    )
    return respuesta_exito(cotizacion, "Cotización modificada correctamente.")
