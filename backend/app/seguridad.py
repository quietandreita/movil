"""Seguridad: permisos por rol, contraseñas, tokens de sesión y protección de las rutas.

Uso en las rutas:
    @requiere_auth             -> cualquier usuario con sesión válida y cuenta activa.
    @requiere_modulo("citas")  -> además, su rol debe tener acceso a alguno de esos módulos.

El rol SIEMPRE se lee de la base de datos; nunca se confía en lo que envíe la app.
"""

import secrets
import threading
import time
from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Callable, Optional

import jwt
from flask import current_app, g, request
from werkzeug.security import check_password_hash, generate_password_hash

from app.comunes import ErrorNoAutenticado, ErrorPermiso
from app.db import transaccion

# ---------------------------------------------------------------------------
# Permisos por rol (única fuente de verdad; la app recibe esta lista al iniciar sesión)
# ---------------------------------------------------------------------------

ROL_PROPIETARIA = "Propietaria"
ROL_ASISTENTE = "Asistente"
ROL_ESTILISTA = "Estilista"

MODULO_CITAS = "citas"
MODULO_AGENDA = "agenda"
MODULO_COTIZACIONES = "cotizaciones"
MODULO_INVENTARIO = "inventario"
MODULO_NOTIFICACIONES = "notificaciones"

MODULOS_POR_ROL: dict[str, tuple[str, ...]] = {
    ROL_PROPIETARIA: (
        MODULO_CITAS,
        MODULO_AGENDA,
        MODULO_COTIZACIONES,
        MODULO_INVENTARIO,
        MODULO_NOTIFICACIONES,  # HU-22: las alertas de inventario son para la propietaria
    ),
    ROL_ASISTENTE: (MODULO_CITAS, MODULO_AGENDA, MODULO_COTIZACIONES, MODULO_INVENTARIO),
    ROL_ESTILISTA: (MODULO_AGENDA,),
}


def modulos_de(rol: str) -> list[str]:
    return list(MODULOS_POR_ROL.get(rol, ()))


def tiene_acceso(rol: str, modulo: str) -> bool:
    return modulo in MODULOS_POR_ROL.get(rol, ())


# ---------------------------------------------------------------------------
# Contraseñas: solo se guarda su hash, nunca la contraseña
# ---------------------------------------------------------------------------

# Hash de una contraseña de relleno. Se revisa cuando el correo no existe,
# para que la respuesta tarde lo mismo y no revele qué correos están registrados.
_HASH_FICTICIO = generate_password_hash("geo-salon-hash-de-relleno")


def verificar_contrasena(hash_guardado: str, contrasena: str) -> bool:
    try:
        return check_password_hash(hash_guardado, contrasena)
    except (ValueError, TypeError):
        return False


def simular_verificacion(contrasena: str) -> None:
    check_password_hash(_HASH_FICTICIO, contrasena)


# ---------------------------------------------------------------------------
# Tokens de sesión (JWT firmados con HS256)
#  - Cada token dura SESION_MINUTOS_INACTIVIDAD minutos.
#  - En cada petición autenticada se entrega uno nuevo (encabezado X-Token-Renovado),
#    así la sesión solo expira por inactividad.
#  - Los tokens de una misma sesión comparten un identificador 'sid'; al cerrar sesión
#    ese 'sid' se revoca y ninguno de sus tokens vuelve a servir.
# ---------------------------------------------------------------------------

_ALGORITMO = "HS256"
_sesiones_cerradas: dict[str, float] = {}  # sid -> momento en que ya no hace falta recordarlo
_candado = threading.Lock()


def _minutos_sesion() -> int:
    return int(current_app.config["SESION_MINUTOS_INACTIVIDAD"])


def generar_token(id_usuario: int, sid: Optional[str] = None) -> str:
    ahora = datetime.now(timezone.utc)
    carga = {
        "sub": str(id_usuario),
        "sid": sid or secrets.token_urlsafe(16),
        "iat": ahora,
        "exp": ahora + timedelta(minutes=_minutos_sesion()),
    }
    return jwt.encode(carga, current_app.config["JWT_SECRETO"], algorithm=_ALGORITMO)


def revocar_sesion(sid: str) -> None:
    """Basta con recordarla mientras dura un token: después, sus tokens expiran solos."""
    with _candado:
        _sesiones_cerradas[sid] = time.time() + _minutos_sesion() * 60


def _sesion_cerrada(sid: str) -> bool:
    ahora = time.time()
    with _candado:
        for clave in [clave for clave, hasta in _sesiones_cerradas.items() if hasta <= ahora]:
            del _sesiones_cerradas[clave]
        return sid in _sesiones_cerradas


def decodificar_token(token: str) -> dict[str, Any]:
    try:
        carga = jwt.decode(
            token,
            current_app.config["JWT_SECRETO"],
            algorithms=[_ALGORITMO],
            options={"require": ["sub", "sid", "iat", "exp"]},
        )
    except jwt.ExpiredSignatureError as error:
        raise ErrorNoAutenticado(
            "Tu sesión expiró por inactividad. Inicia sesión de nuevo.",
            codigo="SESION_EXPIRADA",
        ) from error
    except jwt.InvalidTokenError as error:
        raise ErrorNoAutenticado(
            "La sesión no es válida. Inicia sesión de nuevo.", codigo="TOKEN_INVALIDO"
        ) from error

    if _sesion_cerrada(carga["sid"]):
        raise ErrorNoAutenticado(
            "La sesión fue cerrada. Inicia sesión de nuevo.", codigo="SESION_CERRADA"
        )
    return carga


# ---------------------------------------------------------------------------
# Protección de las rutas
# ---------------------------------------------------------------------------

def _usuario_por_id(cursor, id_usuario: int) -> Optional[dict[str, Any]]:
    cursor.execute(
        """
        SELECT u.id_usuario, u.nombre, u.apellido, u.correo, u.estatus,
               r.nombre_rol AS rol
        FROM usuario u
        INNER JOIN rol r ON r.id_rol = u.id_rol
        WHERE u.id_usuario = %s
        """,
        (id_usuario,),
    )
    return cursor.fetchone()


def _autenticar() -> None:
    encabezado = request.headers.get("Authorization", "")
    if not encabezado.startswith("Bearer "):
        raise ErrorNoAutenticado("Debes iniciar sesión para continuar.")

    carga = decodificar_token(encabezado[len("Bearer "):].strip())

    try:
        id_usuario = int(carga["sub"])
    except (TypeError, ValueError) as error:
        raise ErrorNoAutenticado(
            "La sesión no es válida. Inicia sesión de nuevo.", codigo="TOKEN_INVALIDO"
        ) from error

    with transaccion() as cursor:
        usuario = _usuario_por_id(cursor, id_usuario)

    if usuario is None or not usuario["estatus"]:
        raise ErrorNoAutenticado(
            "Tu cuenta no está activa. Inicia sesión de nuevo.", codigo="CUENTA_INACTIVA"
        )

    g.usuario = {
        "id_usuario": usuario["id_usuario"],
        "nombre": usuario["nombre"],
        "apellido": usuario["apellido"],
        "correo": usuario["correo"],
        "rol": usuario["rol"],
    }
    g.sid = carga["sid"]
    g.token_renovado = generar_token(id_usuario, carga["sid"])


def requiere_auth(funcion: Callable) -> Callable:
    @wraps(funcion)
    def envoltura(*args, **kwargs):
        _autenticar()
        return funcion(*args, **kwargs)

    return envoltura


def requiere_modulo(*modulos: str) -> Callable:
    def decorador(funcion: Callable) -> Callable:
        @wraps(funcion)
        def envoltura(*args, **kwargs):
            _autenticar()
            if not any(tiene_acceso(g.usuario["rol"], modulo) for modulo in modulos):
                raise ErrorPermiso("No tienes permiso para realizar esta acción.")
            return funcion(*args, **kwargs)

        return envoltura

    return decorador
