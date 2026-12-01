"""Sprint 6 – Inventario: CU-09 Registrar producto (ALG-08), CU-10 Actualizar inventario
(ALG-09), CU-11 Consultar inventario y CU-12 Solicitud de reposición (ALG-11).

GET  /api/proveedores               lista de proveedores
GET  /api/productos                 inventario (filtros por nombre y proveedor)
GET  /api/productos/<id>            detalle de un producto
POST /api/productos                 registrar producto
POST /api/inventario/movimientos    registrar entrada o salida
POST /api/reposiciones              generar solicitud de reposición
"""

from datetime import date
from typing import Any, Optional

import pymysql
from flask import Blueprint, current_app, g

from app.avisos_proveedor import avisar_proveedor
from app.comunes import (
    ErrorConflicto,
    ErrorNoEncontrado,
    Validador,
    error_de_campo,
    obtener_json,
    parametros,
    respuesta_exito,
)
from app.db import transaccion
from app.notificaciones import debe_alertar, despachar, registrar_alerta_inventario
from app.seguridad import MODULO_INVENTARIO, MODULO_NOTIFICACIONES, requiere_modulo

inventario_bp = Blueprint("inventario", __name__, url_prefix="/api")

TIPOS_MOVIMIENTO = ("Entrada", "Salida")
MAX_STOCK = 1_000_000
MAX_CANTIDAD = 100_000
MAX_OBSERVACIONES = 300
ERROR_DUPLICADO_MYSQL = 1062
MENSAJE_DUPLICADO = "Producto ya registrado con ese proveedor."

# ---------------------------------------------------------------------------
# Consultas a la base de datos
# ---------------------------------------------------------------------------

# inventario_bajo = ALG-10: stock actual igual o menor al stock mínimo
SELECT_PRODUCTO = """
    SELECT p.id_producto, p.nombre, p.precio, p.stock_actual, p.stock_minimo,
           p.id_proveedor, pr.nombre AS proveedor,
           (p.stock_actual <= p.stock_minimo) AS inventario_bajo
    FROM producto p
    INNER JOIN proveedor pr ON pr.id_proveedor = p.id_proveedor
"""


def _normalizar(fila: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if fila is not None:
        fila["inventario_bajo"] = bool(fila["inventario_bajo"])
    return fila


def obtener_producto(cursor, id_producto: int, bloquear: bool = False) -> Optional[dict[str, Any]]:
    """Con bloquear=True la fila queda reservada hasta el COMMIT (movimientos simultáneos)."""
    sql = SELECT_PRODUCTO + " WHERE p.id_producto = %s"
    if bloquear:
        sql += " FOR UPDATE"
    cursor.execute(sql, (id_producto,))
    return _normalizar(cursor.fetchone())


def revisar_proveedor(cursor, id_proveedor: int) -> None:
    cursor.execute(
        "SELECT id_proveedor, nombre, telefono, correo FROM proveedor WHERE id_proveedor = %s",
        (id_proveedor,),
    )
    if cursor.fetchone() is None:
        raise error_de_campo("id_proveedor", "El proveedor seleccionado no existe.")


def guardar_movimiento(
    cursor, id_producto: int, tipo: str, cantidad: int, observaciones: Optional[str]
) -> int:
    """Cada entrada o salida queda en el historial; la fecha la pone MySQL (NOW())."""
    cursor.execute(
        """
        INSERT INTO movimiento_inventario (id_producto, tipo_movimiento, cantidad, fecha, observaciones)
        VALUES (%s, %s, %s, NOW(), %s)
        """,
        (id_producto, tipo, cantidad, observaciones),
    )
    return cursor.lastrowid


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@inventario_bp.get("/proveedores")
@requiere_modulo(MODULO_INVENTARIO)
def listar_proveedores():
    with transaccion() as cursor:
        cursor.execute("SELECT id_proveedor, nombre, telefono, correo FROM proveedor ORDER BY nombre")
        proveedores = list(cursor.fetchall())
    return respuesta_exito(proveedores)


@inventario_bp.get("/productos")
@requiere_modulo(MODULO_INVENTARIO, MODULO_NOTIFICACIONES)
def consultar_productos():
    validador = Validador(parametros())
    nombre = validador.texto("nombre", "nombre del producto", requerido=False, max_longitud=100)
    id_proveedor = validador.entero_positivo("id_proveedor", "proveedor", requerido=False)
    validador.verificar()

    condiciones: list[str] = []
    valores: list[Any] = []
    if nombre:
        condiciones.append("p.nombre LIKE %s")
        valores.append(f"%{nombre}%")
    if id_proveedor:
        condiciones.append("p.id_proveedor = %s")
        valores.append(id_proveedor)

    sql = SELECT_PRODUCTO
    if condiciones:
        sql += " WHERE " + " AND ".join(condiciones)
    sql += " ORDER BY p.nombre LIMIT 300"

    with transaccion() as cursor:
        cursor.execute(sql, tuple(valores))
        productos = [_normalizar(fila) for fila in cursor.fetchall()]
    return respuesta_exito(productos)


@inventario_bp.get("/productos/<int:id_producto>")
@requiere_modulo(MODULO_INVENTARIO, MODULO_NOTIFICACIONES)
def detalle_producto(id_producto: int):
    with transaccion() as cursor:
        producto = obtener_producto(cursor, id_producto)
    if producto is None:
        raise ErrorNoEncontrado("El producto no existe.")
    return respuesta_exito(producto)


@inventario_bp.post("/productos")
@requiere_modulo(MODULO_INVENTARIO)
def registrar_producto():
    # ALG-08: nombre obligatorio, proveedor, precio válido y existencias no negativas
    validador = Validador(obtener_json())
    nombre = validador.texto("nombre", "nombre del producto", max_longitud=100)
    id_proveedor = validador.entero_positivo("id_proveedor", "proveedor")
    precio = validador.importe_positivo("precio", "precio")
    stock_inicial = validador.entero_no_negativo("stock_inicial", "stock inicial", maximo=MAX_STOCK)
    stock_minimo = validador.entero_no_negativo("stock_minimo", "stock mínimo", maximo=MAX_STOCK)
    validador.verificar()
    nombre = " ".join(nombre.split())  # espacios repetidos no cuentan para detectar duplicados

    alertas: list[int] = []
    try:
        with transaccion() as cursor:
            revisar_proveedor(cursor, id_proveedor)

            # Mismo nombre con el mismo proveedor = duplicado (sin distinguir mayúsculas ni acentos)
            cursor.execute(
                "SELECT id_producto FROM producto WHERE nombre = %s AND id_proveedor = %s LIMIT 1",
                (nombre, id_proveedor),
            )
            if cursor.fetchone() is not None:
                raise ErrorConflicto(MENSAJE_DUPLICADO, codigo="PRODUCTO_DUPLICADO")

            cursor.execute(
                """
                INSERT INTO producto (id_proveedor, nombre, precio, stock_actual, stock_minimo)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (id_proveedor, nombre, precio, stock_inicial, stock_minimo),
            )
            id_producto = cursor.lastrowid

            # El stock inicial también queda en el historial como una entrada
            if stock_inicial > 0:
                guardar_movimiento(cursor, id_producto, "Entrada", stock_inicial, "Stock inicial")

            producto = obtener_producto(cursor, id_producto)
            if debe_alertar(None, stock_inicial, stock_minimo):
                alertas = registrar_alerta_inventario(cursor, producto)
    except pymysql.err.IntegrityError as error:
        # Respaldo del índice único ante dos registros simultáneos
        if error.args and error.args[0] == ERROR_DUPLICADO_MYSQL:
            raise ErrorConflicto(MENSAJE_DUPLICADO, codigo="PRODUCTO_DUPLICADO") from error
        raise

    despachar(alertas)
    current_app.logger.info("Producto %s registrado por el usuario %s.", id_producto, g.usuario["id_usuario"])
    return respuesta_exito(
        {"producto": producto, "alerta_generada": bool(alertas)},
        "Producto registrado correctamente.",
        201,
    )


@inventario_bp.post("/inventario/movimientos")
@requiere_modulo(MODULO_INVENTARIO)
def registrar_movimiento():
    # ALG-09: la cantidad debe ser mayor a cero
    validador = Validador(obtener_json())
    id_producto = validador.entero_positivo("id_producto", "producto")
    tipo = validador.texto("tipo_movimiento", "tipo de movimiento", max_longitud=10)
    if tipo is not None and tipo not in TIPOS_MOVIMIENTO:
        validador.agregar_error("tipo_movimiento", "El tipo de movimiento debe ser Entrada o Salida.")
    cantidad = validador.entero_positivo("cantidad", "cantidad", maximo=MAX_CANTIDAD)
    observaciones = validador.texto(
        "observaciones", "observaciones", requerido=False, max_longitud=MAX_OBSERVACIONES
    )
    validador.verificar()

    # Todo en una transacción: bloquear el producto, revisar, actualizar el stock,
    # guardar el movimiento y (ALG-10) revisar si hay que alertar.
    alertas: list[int] = []
    with transaccion() as cursor:
        producto = obtener_producto(cursor, id_producto, bloquear=True)
        if producto is None:
            raise ErrorNoEncontrado("El producto no existe.")

        stock_anterior = producto["stock_actual"]
        if tipo == "Entrada":
            stock_nuevo = stock_anterior + cantidad
        else:
            stock_nuevo = stock_anterior - cantidad
            if stock_nuevo < 0:
                raise ErrorConflicto(
                    f"La salida supera las existencias disponibles (stock actual: {stock_anterior}).",
                    codigo="STOCK_INSUFICIENTE",
                )

        cursor.execute(
            "UPDATE producto SET stock_actual = %s WHERE id_producto = %s",
            (stock_nuevo, id_producto),
        )
        id_movimiento = guardar_movimiento(cursor, id_producto, tipo, cantidad, observaciones)

        producto = obtener_producto(cursor, id_producto)
        if debe_alertar(stock_anterior, stock_nuevo, producto["stock_minimo"]):
            alertas = registrar_alerta_inventario(cursor, producto)

        cursor.execute(
            """
            SELECT id_movimiento, id_producto, tipo_movimiento, cantidad, fecha, observaciones
            FROM movimiento_inventario
            WHERE id_movimiento = %s
            """,
            (id_movimiento,),
        )
        movimiento = cursor.fetchone()

    despachar(alertas)
    current_app.logger.info(
        "Movimiento %s (%s de %s) del producto %s por el usuario %s.",
        id_movimiento, tipo, cantidad, id_producto, g.usuario["id_usuario"],
    )
    return respuesta_exito(
        {"movimiento": movimiento, "producto": producto, "alerta_generada": bool(alertas)},
        "Movimiento registrado correctamente.",
        201,
    )


@inventario_bp.post("/reposiciones")
@requiere_modulo(MODULO_INVENTARIO)
def generar_solicitud():
    validador = Validador(obtener_json())
    id_producto = validador.entero_positivo("id_producto", "producto")
    id_proveedor = validador.entero_positivo("id_proveedor", "proveedor")
    cantidad = validador.entero_positivo("cantidad", "cantidad solicitada", maximo=MAX_CANTIDAD)
    validador.verificar()

    # ALG-11: solo con stock igual o menor al mínimo, y con el proveedor del producto
    with transaccion() as cursor:
        producto = obtener_producto(cursor, id_producto)
        if producto is None:
            raise ErrorNoEncontrado("El producto no existe.")
        revisar_proveedor(cursor, id_proveedor)

        if producto["id_proveedor"] != id_proveedor:
            raise error_de_campo(
                "id_proveedor", "El proveedor seleccionado no está asociado a este producto."
            )
        if not producto["inventario_bajo"]:
            raise ErrorConflicto(
                "Solo se puede solicitar reposición cuando el stock actual es igual o menor al mínimo "
                f"(stock actual: {producto['stock_actual']}, mínimo: {producto['stock_minimo']}).",
                codigo="REPOSICION_NO_REQUERIDA",
            )

        cursor.execute(
            """
            INSERT INTO solicitud_reposicion (id_producto, id_proveedor, cantidad, fecha, estado)
            VALUES (%s, %s, %s, %s, 'Pendiente')
            """,
            (id_producto, id_proveedor, cantidad, date.today()),
        )
        id_solicitud = cursor.lastrowid

        cursor.execute(
            """
            SELECT s.id_solicitud, s.cantidad, s.fecha, s.estado,
                   s.id_producto, p.nombre AS producto,
                   s.id_proveedor, pr.nombre AS proveedor
            FROM solicitud_reposicion s
            INNER JOIN producto p ON p.id_producto = s.id_producto
            INNER JOIN proveedor pr ON pr.id_proveedor = s.id_proveedor
            WHERE s.id_solicitud = %s
            """,
            (id_solicitud,),
        )
        solicitud = cursor.fetchone()

    current_app.logger.info(
        "Solicitud de reposición %s generada por el usuario %s.", id_solicitud, g.usuario["id_usuario"]
    )

    # Pedido al proveedor por WhatsApp (después del COMMIT; si falla, la solicitud sigue guardada)
    enviado = avisar_proveedor(solicitud)
    
    if enviado:
        solicitud["estado"] = "Enviada"
        mensaje = "Solicitud generada y enviada al proveedor por WhatsApp."
    elif enviado is False:
        mensaje = "Solicitud generada, pero no se pudo enviar por WhatsApp. Quedó pendiente."
    else:
        mensaje = "Solicitud de reposición generada correctamente."

    return respuesta_exito(solicitud, mensaje, 201)