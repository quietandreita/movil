"""Sprint 1 – Inicio y cierre de sesión (CU-01 / ALG-01).

POST /api/auth/login    inicia sesión y entrega el token
POST /api/auth/logout   cierra la sesión
GET  /api/auth/yo       datos del usuario que tiene la sesión abierta
"""

from typing import Any, Optional

from flask import Blueprint, current_app, g

from app.comunes import (
    ErrorBloqueado,
    ErrorNoAutenticado,
    ErrorPermiso,
    Validador,
    obtener_json,
    respuesta_exito,
)
from app.db import transaccion
from app.seguridad import (
    generar_token,
    modulos_de,
    requiere_auth,
    revocar_sesion,
    simular_verificacion,
    verificar_contrasena,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

MENSAJE_CREDENCIALES = "Correo o contraseña incorrectos."


# ---------------------------------------------------------------------------
# Consultas a la base de datos
# ---------------------------------------------------------------------------

def buscar_para_login(cursor, correo: str) -> Optional[dict[str, Any]]:
    """Obtiene el usuario y bloquea su fila hasta terminar la transacción,
    para que el contador de intentos no se pierda con peticiones simultáneas."""
    cursor.execute(
        """
        SELECT u.id_usuario, u.nombre, u.apellido, u.correo, u.contrasena,
               u.estatus, u.intentos_fallidos, r.nombre_rol AS rol,
               (u.bloqueado_hasta IS NOT NULL AND u.bloqueado_hasta > NOW()) AS bloqueado,
               CEIL(TIMESTAMPDIFF(SECOND, NOW(), u.bloqueado_hasta) / 60) AS minutos_bloqueo
        FROM usuario u
        INNER JOIN rol r ON r.id_rol = u.id_rol
        WHERE u.correo = %s
        FOR UPDATE
        """,
        (correo,),
    )
    return cursor.fetchone()


def guardar_intentos(cursor, id_usuario: int, intentos: int) -> None:
    cursor.execute(
        "UPDATE usuario SET intentos_fallidos = %s WHERE id_usuario = %s",
        (intentos, id_usuario),
    )


def bloquear_cuenta(cursor, id_usuario: int, minutos: int) -> None:
    cursor.execute(
        """
        UPDATE usuario
        SET intentos_fallidos = 0,
            bloqueado_hasta = DATE_ADD(NOW(), INTERVAL %s MINUTE)
        WHERE id_usuario = %s
        """,
        (minutos, id_usuario),
    )


def reiniciar_intentos(cursor, id_usuario: int) -> None:
    cursor.execute(
        """
        UPDATE usuario
        SET intentos_fallidos = 0, bloqueado_hasta = NULL
        WHERE id_usuario = %s
        """,
        (id_usuario,),
    )


# ---------------------------------------------------------------------------
# Apoyo
# ---------------------------------------------------------------------------

def usuario_publico(usuario: dict[str, Any]) -> dict[str, Any]:
    """Datos del usuario que sí pueden enviarse a la app (nunca el hash)."""
    return {
        "id_usuario": usuario["id_usuario"],
        "nombre": usuario["nombre"],
        "apellido": usuario["apellido"],
        "correo": usuario["correo"],
        "rol": usuario["rol"],
        "modulos": modulos_de(usuario["rol"]),
    }


def mensaje_bloqueo(minutos: Any) -> str:
    minutos = max(int(minutos or 1), 1)
    unidad = "minuto" if minutos == 1 else "minutos"
    return (
        "La cuenta está bloqueada temporalmente por varios intentos fallidos. "
        f"Intenta de nuevo en {minutos} {unidad}."
    )


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@auth_bp.post("/login")
def login():
    # 1. Validar: correo con formato válido y contraseña obligatoria (ENT-01)
    datos = obtener_json()
    validador = Validador(datos)
    correo = validador.correo("correo", "correo electrónico")
    contrasena = datos.get("contrasena")
    if not isinstance(contrasena, str) or contrasena == "":
        validador.agregar_error("contrasena", "El campo contraseña es obligatorio.")
    elif len(contrasena) > 128:
        validador.agregar_error("contrasena", "La contraseña admite máximo 128 caracteres.")
    validador.verificar()

    max_intentos = current_app.config["LOGIN_MAX_INTENTOS"]
    minutos_bloqueo = current_app.config["LOGIN_MINUTOS_BLOQUEO"]

    # 2. Revisar la cuenta. El error se lanza DESPUÉS del COMMIT
    #    para que el contador de intentos sí quede guardado.
    error = None
    with transaccion() as cursor:
        usuario = buscar_para_login(cursor, correo)

        if usuario is None:
            simular_verificacion(contrasena)
            error = ErrorNoAutenticado(MENSAJE_CREDENCIALES, codigo="CREDENCIALES_INVALIDAS")

        elif usuario["bloqueado"]:
            error = ErrorBloqueado(mensaje_bloqueo(usuario["minutos_bloqueo"]))

        elif not verificar_contrasena(usuario["contrasena"], contrasena):
            intentos = usuario["intentos_fallidos"] + 1
            if intentos >= max_intentos:
                bloquear_cuenta(cursor, usuario["id_usuario"], minutos_bloqueo)
                error = ErrorBloqueado(mensaje_bloqueo(minutos_bloqueo))
                current_app.logger.warning(
                    "Usuario %s bloqueado por intentos fallidos.", usuario["id_usuario"]
                )
            else:
                guardar_intentos(cursor, usuario["id_usuario"], intentos)
                error = ErrorNoAutenticado(MENSAJE_CREDENCIALES, codigo="CREDENCIALES_INVALIDAS")

        elif not usuario["estatus"]:
            # Solo se informa a quien escribió la contraseña correcta.
            error = ErrorPermiso(
                "La cuenta está inactiva. Comunícate con la propietaria del salón.",
                codigo="CUENTA_INACTIVA",
            )

        else:
            reiniciar_intentos(cursor, usuario["id_usuario"])

    if error is not None:
        raise error

    # 3. Entregar el token y los módulos que puede usar
    current_app.logger.info("Inicio de sesión del usuario %s.", usuario["id_usuario"])
    datos_sesion = {
        "token": generar_token(usuario["id_usuario"]),
        "expira_en_minutos": current_app.config["SESION_MINUTOS_INACTIVIDAD"],
        "usuario": usuario_publico(usuario),
    }
    return respuesta_exito(datos_sesion, "Inicio de sesión correcto.")


@auth_bp.post("/logout")
@requiere_auth
def logout():
    revocar_sesion(g.sid)
    current_app.logger.info("Cierre de sesión del usuario %s.", g.usuario["id_usuario"])
    g.token_renovado = None  # la sesión cerrada no debe renovarse
    return respuesta_exito(None, "Sesión cerrada correctamente.")


@auth_bp.get("/yo")
@requiere_auth
def yo():
    usuario = dict(g.usuario)
    usuario["modulos"] = modulos_de(usuario["rol"])
    return respuesta_exito(usuario)
