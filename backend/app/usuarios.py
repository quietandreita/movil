"""Gestión de usuarios (solo la propietaria): consultar, registrar, modificar,
activar o desactivar y eliminar cuentas del personal.

GET    /api/roles                    roles disponibles
GET    /api/usuarios                 lista de usuarios (búsqueda por nombre o correo)
GET    /api/usuarios/<id>            detalle de un usuario
POST   /api/usuarios                 registrar usuario
PUT    /api/usuarios/<id>            modificar datos (la contraseña es opcional)
PATCH  /api/usuarios/<id>/estatus    activar o desactivar la cuenta
DELETE /api/usuarios/<id>            eliminar (solo si nunca registró ni atendió citas)

Reglas:
  - La contraseña se guarda solo como hash; nunca se devuelve.
  - El correo no se puede repetir.
  - La propietaria no puede desactivarse, eliminarse ni quitarse su rol.
  - Una estilista con citas programadas pendientes no se puede desactivar ni cambiar de rol.
  - Quien tiene citas en su historial no se elimina: se desactiva.
"""

import re
from typing import Any, Optional

import pymysql
from flask import Blueprint, current_app, g
from werkzeug.security import generate_password_hash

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
from app.seguridad import ROL_ESTILISTA, ROL_PROPIETARIA, MODULO_USUARIOS, requiere_modulo

usuarios_bp = Blueprint("usuarios", __name__, url_prefix="/api")

MIN_CONTRASENA = 8
MAX_CONTRASENA = 128
ERROR_DUPLICADO_MYSQL = 1062
ERROR_REGISTRO_RELACIONADO_MYSQL = 1451
MENSAJE_CORREO_DUPLICADO = "Ya existe un usuario con ese correo electrónico."
MENSAJE_CON_HISTORIAL = (
    "No se puede eliminar porque este usuario tiene citas registradas o asignadas. "
    "Desactívalo para que ya no pueda entrar; su historial se conserva."
)

# ---------------------------------------------------------------------------
# Consultas a la base de datos

# Nunca se selecciona la columna contrasena
SELECT_USUARIO = """
    SELECT u.id_usuario, u.nombre, u.apellido, u.correo, u.id_rol, r.nombre_rol AS rol,
           u.estatus, u.fecha_registro,
           (u.bloqueado_hasta IS NOT NULL AND u.bloqueado_hasta > NOW()) AS bloqueado
    FROM usuario u
    INNER JOIN rol r ON r.id_rol = u.id_rol
"""


def _normalizar(fila: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if fila is not None:
        fila["estatus"] = bool(fila["estatus"])
        fila["bloqueado"] = bool(fila["bloqueado"])
    return fila


def obtener_usuario(cursor, id_usuario: int, bloquear: bool = False) -> Optional[dict[str, Any]]:
    sql = SELECT_USUARIO + " WHERE u.id_usuario = %s"
    if bloquear:
        sql += " FOR UPDATE"
    cursor.execute(sql, (id_usuario,))
    return _normalizar(cursor.fetchone())


def obtener_rol(cursor, id_rol: int) -> Optional[dict[str, Any]]:
    cursor.execute("SELECT id_rol, nombre_rol FROM rol WHERE id_rol = %s", (id_rol,))
    return cursor.fetchone()


def correo_en_uso(cursor, correo: str, excluir_id: Optional[int] = None) -> bool:
    cursor.execute(
        """
        SELECT id_usuario
        FROM usuario
        WHERE correo = %s AND (%s IS NULL OR id_usuario <> %s)
        LIMIT 1
        """,
        (correo, excluir_id, excluir_id),
    )
    return cursor.fetchone() is not None


def citas_pendientes(cursor, id_usuario: int) -> int:
    """Citas programadas de hoy en adelante que atiende esta persona."""
    cursor.execute(
        """
        SELECT COUNT(*) AS total
        FROM cita
        WHERE id_estilista = %s AND estado = 'Programada' AND fecha >= CURDATE()
        """,
        (id_usuario,),
    )
    return int(cursor.fetchone()["total"])


def tiene_historial(cursor, id_usuario: int) -> bool:
    """Registró o atendió al menos una cita (de cualquier estado)."""
    cursor.execute(
        "SELECT COUNT(*) AS total FROM cita WHERE id_usuario = %s OR id_estilista = %s",
        (id_usuario, id_usuario),
    )
    return int(cursor.fetchone()["total"]) > 0


def guardar_contrasena(cursor, id_usuario: int, contrasena: str) -> None:
    """Al poner una contraseña nueva también se quita cualquier bloqueo por intentos."""
    cursor.execute(
        """
        UPDATE usuario
        SET contrasena = %s, intentos_fallidos = 0, bloqueado_hasta = NULL
        WHERE id_usuario = %s
        """,
        (generate_password_hash(contrasena), id_usuario),
    )


def detalle_completo(cursor, id_usuario: int) -> dict[str, Any]:
    usuario = obtener_usuario(cursor, id_usuario)
    usuario["citas_pendientes"] = citas_pendientes(cursor, id_usuario)
    usuario["tiene_historial"] = tiene_historial(cursor, id_usuario)
    usuario["es_cuenta_propia"] = id_usuario == g.usuario["id_usuario"]
    return usuario


# ---------------------------------------------------------------------------
# Validación y reglas
# ---------------------------------------------------------------------------

def revisar_contrasena(validador: Validador, contrasena: Any) -> None:
    """Mínimo 8 caracteres, con al menos una letra y un número."""
    if not isinstance(contrasena, str) or contrasena == "":
        validador.agregar_error("contrasena", "El campo contraseña es obligatorio.")
    elif len(contrasena) < MIN_CONTRASENA:
        validador.agregar_error("contrasena", f"La contraseña debe tener al menos {MIN_CONTRASENA} caracteres.")
    elif len(contrasena) > MAX_CONTRASENA:
        validador.agregar_error("contrasena", f"La contraseña admite máximo {MAX_CONTRASENA} caracteres.")
    elif not re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ]", contrasena) or not re.search(r"\d", contrasena):
        validador.agregar_error("contrasena", "La contraseña debe incluir al menos una letra y un número.")


def leer_datos_usuario(datos: dict[str, Any], contrasena_obligatoria: bool) -> dict[str, Any]:
    validador = Validador(datos)
    usuario = {
        "nombre": validador.texto("nombre", "nombre", max_longitud=100),
        "apellido": validador.texto("apellido", "apellido", max_longitud=100),
        "correo": validador.correo("correo", "correo electrónico"),
        "id_rol": validador.entero_positivo("id_rol", "rol"),
        "contrasena": None,
    }
    contrasena = datos.get("contrasena")
    if contrasena_obligatoria or contrasena not in (None, ""):  # al modificar es opcional
        revisar_contrasena(validador, contrasena)
        usuario["contrasena"] = contrasena
    validador.verificar()

    usuario["nombre"] = " ".join(usuario["nombre"].split())
    usuario["apellido"] = " ".join(usuario["apellido"].split())
    return usuario


def revisar_estilista_sin_pendientes(cursor, usuario: dict[str, Any], accion: str) -> None:
    if usuario["rol"] != ROL_ESTILISTA:
        return
    pendientes = citas_pendientes(cursor, usuario["id_usuario"])
    if pendientes:
        unidad = "cita programada" if pendientes == 1 else "citas programadas"
        raise ErrorConflicto(
            f"No se puede {accion}: tiene {pendientes} {unidad}. "
            "Asigna esas citas a otra estilista o cancélalas primero.",
            codigo="ESTILISTA_CON_CITAS",
        )


def es_cuenta_propia(id_usuario: int) -> bool:
    return id_usuario == g.usuario["id_usuario"]


# ---------------------------------------------------------------------------
# Rutas

@usuarios_bp.get("/roles")
@requiere_modulo(MODULO_USUARIOS)
def listar_roles():
    with transaccion() as cursor:
        cursor.execute("SELECT id_rol, nombre_rol FROM rol ORDER BY id_rol")
        roles = list(cursor.fetchall())
    return respuesta_exito(roles)


@usuarios_bp.get("/usuarios")
@requiere_modulo(MODULO_USUARIOS)
def listar():
    validador = Validador(parametros())
    busqueda = validador.texto("busqueda", "búsqueda", requerido=False, max_longitud=100)
    validador.verificar()

    sql = SELECT_USUARIO
    valores: tuple = ()
    if busqueda:
        patron = f"%{busqueda}%"
        sql += " WHERE (u.nombre LIKE %s OR u.apellido LIKE %s OR u.correo LIKE %s)"
        valores = (patron, patron, patron)
    sql += " ORDER BY u.estatus DESC, u.nombre, u.apellido LIMIT 200"

    with transaccion() as cursor:
        cursor.execute(sql, valores)
        usuarios = [_normalizar(fila) for fila in cursor.fetchall()]
    return respuesta_exito(usuarios)


@usuarios_bp.get("/usuarios/<int:id_usuario>")
@requiere_modulo(MODULO_USUARIOS)
def detalle(id_usuario: int):
    with transaccion() as cursor:
        if obtener_usuario(cursor, id_usuario) is None:
            raise ErrorNoEncontrado("El usuario no existe.")
        usuario = detalle_completo(cursor, id_usuario)
    return respuesta_exito(usuario)


@usuarios_bp.post("/usuarios")
@requiere_modulo(MODULO_USUARIOS)
def registrar():
    datos = leer_datos_usuario(obtener_json(), contrasena_obligatoria=True)

    try:
        with transaccion() as cursor:
            if obtener_rol(cursor, datos["id_rol"]) is None:
                raise error_de_campo("id_rol", "El rol seleccionado no existe.")
            if correo_en_uso(cursor, datos["correo"]):
                raise ErrorConflicto(MENSAJE_CORREO_DUPLICADO, codigo="CORREO_DUPLICADO",
                                     detalles={"correo": MENSAJE_CORREO_DUPLICADO})
            cursor.execute(
                """
                INSERT INTO usuario (id_rol, nombre, apellido, correo, contrasena, estatus)
                VALUES (%s, %s, %s, %s, %s, TRUE)
                """,
                (
                    datos["id_rol"], datos["nombre"], datos["apellido"], datos["correo"],
                    generate_password_hash(datos["contrasena"]),
                ),
            )
            id_usuario = cursor.lastrowid
            usuario = detalle_completo(cursor, id_usuario)
    except pymysql.err.IntegrityError as error:
        if error.args and error.args[0] == ERROR_DUPLICADO_MYSQL:
            raise ErrorConflicto(MENSAJE_CORREO_DUPLICADO, codigo="CORREO_DUPLICADO",
                                 detalles={"correo": MENSAJE_CORREO_DUPLICADO}) from error
        raise

    current_app.logger.info("Usuario %s registrado por el usuario %s.", id_usuario, g.usuario["id_usuario"])
    return respuesta_exito(usuario, "Usuario registrado correctamente.", 201)


@usuarios_bp.put("/usuarios/<int:id_usuario>")
@requiere_modulo(MODULO_USUARIOS)
def modificar(id_usuario: int):
    datos = leer_datos_usuario(obtener_json(), contrasena_obligatoria=False)

    try:
        with transaccion() as cursor:
            actual = obtener_usuario(cursor, id_usuario, bloquear=True)
            if actual is None:
                raise ErrorNoEncontrado("El usuario no existe.")
            rol = obtener_rol(cursor, datos["id_rol"])
            if rol is None:
                raise error_de_campo("id_rol", "El rol seleccionado no existe.")

            if rol["id_rol"] != actual["id_rol"]:
                if es_cuenta_propia(id_usuario) and rol["nombre_rol"] != ROL_PROPIETARIA:
                    raise ErrorConflicto(
                        "No puedes quitarte el rol de propietaria.", codigo="CUENTA_PROPIA"
                    )
                revisar_estilista_sin_pendientes(cursor, actual, "cambiar su rol")

            if correo_en_uso(cursor, datos["correo"], excluir_id=id_usuario):
                raise ErrorConflicto(MENSAJE_CORREO_DUPLICADO, codigo="CORREO_DUPLICADO",
                                     detalles={"correo": MENSAJE_CORREO_DUPLICADO})

            cursor.execute(
                """
                UPDATE usuario
                SET id_rol = %s, nombre = %s, apellido = %s, correo = %s
                WHERE id_usuario = %s
                """,
                (datos["id_rol"], datos["nombre"], datos["apellido"], datos["correo"], id_usuario),
            )
            if datos["contrasena"]:
                guardar_contrasena(cursor, id_usuario, datos["contrasena"])
            usuario = detalle_completo(cursor, id_usuario)
    except pymysql.err.IntegrityError as error:
        if error.args and error.args[0] == ERROR_DUPLICADO_MYSQL:
            raise ErrorConflicto(MENSAJE_CORREO_DUPLICADO, codigo="CORREO_DUPLICADO",
                                 detalles={"correo": MENSAJE_CORREO_DUPLICADO}) from error
        raise

    current_app.logger.info("Usuario %s modificado por el usuario %s.", id_usuario, g.usuario["id_usuario"])
    mensaje = "Datos del usuario actualizados."
    if datos["contrasena"]:
        mensaje = "Datos y contraseña del usuario actualizados."
    return respuesta_exito(usuario, mensaje)


@usuarios_bp.patch("/usuarios/<int:id_usuario>/estatus")
@requiere_modulo(MODULO_USUARIOS)
def cambiar_estatus(id_usuario: int):
    datos = obtener_json()
    activo = datos.get("activo")
    if not isinstance(activo, bool):
        raise error_de_campo("activo", "Indica si la cuenta queda activa (true) o inactiva (false).")

    with transaccion() as cursor:
        actual = obtener_usuario(cursor, id_usuario, bloquear=True)
        if actual is None:
            raise ErrorNoEncontrado("El usuario no existe.")
        if not activo:
            if es_cuenta_propia(id_usuario):
                raise ErrorConflicto("No puedes desactivar tu propia cuenta.", codigo="CUENTA_PROPIA")
            revisar_estilista_sin_pendientes(cursor, actual, "desactivar")

        # Al activar o desactivar también se quita cualquier bloqueo por intentos
        cursor.execute(
            """
            UPDATE usuario
            SET estatus = %s, intentos_fallidos = 0, bloqueado_hasta = NULL
            WHERE id_usuario = %s
            """,
            (activo, id_usuario),
        )
        usuario = detalle_completo(cursor, id_usuario)

    accion = "activado" if activo else "desactivado"
    current_app.logger.info("Usuario %s %s por el usuario %s.", id_usuario, accion, g.usuario["id_usuario"])
    mensaje = "Usuario activado. Ya puede iniciar sesión." if activo else (
        "Usuario desactivado. Ya no podrá iniciar sesión."
    )
    return respuesta_exito(usuario, mensaje)


@usuarios_bp.delete("/usuarios/<int:id_usuario>")
@requiere_modulo(MODULO_USUARIOS)
def eliminar(id_usuario: int):
    try:
        with transaccion() as cursor:
            if obtener_usuario(cursor, id_usuario, bloquear=True) is None:
                raise ErrorNoEncontrado("El usuario no existe.")
            if es_cuenta_propia(id_usuario):
                raise ErrorConflicto("No puedes eliminar tu propia cuenta.", codigo="CUENTA_PROPIA")
            if tiene_historial(cursor, id_usuario):
                raise ErrorConflicto(MENSAJE_CON_HISTORIAL, codigo="USUARIO_CON_HISTORIAL")
            cursor.execute("DELETE FROM usuario WHERE id_usuario = %s", (id_usuario,))
    except pymysql.err.IntegrityError as error:
        if error.args and error.args[0] == ERROR_REGISTRO_RELACIONADO_MYSQL:
            raise ErrorConflicto(MENSAJE_CON_HISTORIAL, codigo="USUARIO_CON_HISTORIAL") from error
        raise

    current_app.logger.info("Usuario %s eliminado por el usuario %s.", id_usuario, g.usuario["id_usuario"])
    return respuesta_exito(None, "Usuario eliminado correctamente.")
