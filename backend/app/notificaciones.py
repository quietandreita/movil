"""Sprint 6 – Alertas de inventario bajo (HU-22, ALG-10, interfaz 6.2.14).

GET /api/notificaciones   alertas de la propietaria, con el stock actual del producto

Las alertas se crean desde inventario.py cuando un producto baja al mínimo.
Se entregan por un "notificador": el local (dentro de la app) o WhatsApp (preparado,
pero sin conectar). Cuál se usa se elige con NOTIFICADOR en el archivo .env.
"""

from typing import Any

from flask import Blueprint, current_app, g

from app.comunes import respuesta_exito
from app.db import transaccion
from app.seguridad import MODULO_NOTIFICACIONES, requiere_modulo

notificaciones_bp = Blueprint("notificaciones", __name__, url_prefix="/api/notificaciones")


# ---------------------------------------------------------------------------
# Regla de alerta (ALG-10)
# ---------------------------------------------------------------------------

def debe_alertar(stock_anterior: int | None, stock_nuevo: int, stock_minimo: int) -> bool:
    """Solo se alerta cuando el producto CRUZA el mínimo (o se registra ya en el mínimo
    o por debajo). Si sigue bajo después de otra salida, no se repite la alerta;
    si se repone y vuelve a bajar, se genera una nueva."""
    if stock_nuevo > stock_minimo:
        return False
    return stock_anterior is None or stock_anterior > stock_minimo


def registrar_alerta_inventario(cursor, producto: dict[str, Any]) -> list[int]:
    """Guarda la alerta (estado Pendiente) para cada propietaria activa.
    Se llama dentro de la misma transacción del movimiento."""
    mensaje = (
        f"Inventario bajo: {producto['nombre']}. "
        f"Stock actual {producto['stock_actual']}, stock mínimo {producto['stock_minimo']}. "
        "Se recomienda generar una solicitud de reposición."
    )
    cursor.execute(
        """
        SELECT u.id_usuario
        FROM usuario u
        INNER JOIN rol r ON r.id_rol = u.id_rol
        WHERE r.nombre_rol = 'Propietaria' AND u.estatus = TRUE
        """
    )
    destinatarias = [fila["id_usuario"] for fila in cursor.fetchall()] or [None]

    ids: list[int] = []
    for id_usuario in destinatarias:
        cursor.execute(
            """
            INSERT INTO notificacion (id_usuario, id_producto, tipo, mensaje, fecha_registro, estado)
            VALUES (%s, %s, 'Aviso', %s, NOW(), 'Pendiente')
            """,
            (id_usuario, producto["id_producto"], mensaje),
        )
        ids.append(cursor.lastrowid)
    return ids


# ---------------------------------------------------------------------------
# Notificadores: el canal por el que se entrega una alerta ya guardada
# ---------------------------------------------------------------------------

class NotificadorLocal:
    """Entrega dentro del sistema: la alerta ya está guardada y la propietaria
    la ve en la pantalla de Alertas de inventario. No requiere servicios externos."""

    def enviar(self, notificacion: dict[str, Any]) -> bool:
        current_app.logger.info(
            "Alerta %s disponible en el sistema: %s",
            notificacion["id_notificacion"],
            notificacion["mensaje"],
        )
        return True


class NotificadorWhatsApp:
    """Punto de integración para WhatsApp.

    Queda preparado para el proveedor que contrate el salón (por ejemplo, la API de
    WhatsApp Business). Las credenciales van en el .env, nunca en el código.
    Mientras no esté implementado, la alerta se marca como Fallida, pero sigue
    visible dentro del sistema.
    """

    def __init__(self, url: str, token: str, telefono_destino: str):
        self.url = url
        self.token = token
        self.telefono_destino = telefono_destino

    def enviar(self, notificacion: dict[str, Any]) -> bool:
        if not (self.url and self.token and self.telefono_destino):
            current_app.logger.warning(
                "WhatsApp no está configurado; la alerta %s solo queda en el sistema.",
                notificacion["id_notificacion"],
            )
            return False

        # Aquí va la petición HTTP al proveedor de WhatsApp con self.url, self.token,
        # self.telefono_destino y notificacion["mensaje"].
        current_app.logger.warning(
            "El envío por WhatsApp aún no está implementado (alerta %s).",
            notificacion["id_notificacion"],
        )
        return False


def obtener_notificador():
    """Elige el canal según NOTIFICADOR en el .env (por defecto, local)."""
    if current_app.config.get("NOTIFICADOR") == "whatsapp":
        return NotificadorWhatsApp(
            url=current_app.config.get("WHATSAPP_API_URL", ""),
            token=current_app.config.get("WHATSAPP_TOKEN", ""),
            telefono_destino=current_app.config.get("WHATSAPP_TELEFONO_DESTINO", ""),
        )
    return NotificadorLocal()


def despachar(ids_notificacion: list[int]) -> None:
    """Entrega las alertas DESPUÉS del COMMIT del movimiento.
    Un fallo aquí nunca deshace el movimiento: la alerta queda guardada como Fallida."""
    if not ids_notificacion:
        return
    notificador = obtener_notificador()
    try:
        with transaccion() as cursor:
            for id_notificacion in ids_notificacion:
                cursor.execute(
                    """
                    SELECT id_notificacion, id_usuario, id_producto, tipo, mensaje, estado
                    FROM notificacion
                    WHERE id_notificacion = %s
                    """,
                    (id_notificacion,),
                )
                notificacion = cursor.fetchone()
                if notificacion is None:
                    continue
                try:
                    enviada = notificador.enviar(notificacion)
                except Exception:  # noqa: BLE001 - un canal externo no debe tumbar la API
                    current_app.logger.exception("Error al enviar la alerta %s.", id_notificacion)
                    enviada = False
                cursor.execute(
                    """
                    UPDATE notificacion
                    SET estado = %s,
                        fecha_envio = CASE WHEN %s THEN NOW() ELSE fecha_envio END
                    WHERE id_notificacion = %s
                    """,
                    ("Enviada" if enviada else "Fallida", enviada, id_notificacion),
                )
    except Exception:  # noqa: BLE001
        current_app.logger.exception("No fue posible actualizar el estado de las alertas.")


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@notificaciones_bp.get("")
@requiere_modulo(MODULO_NOTIFICACIONES)
def listar_alertas():
    """Alertas de la usuaria, con las existencias ACTUALES del producto."""
    with transaccion() as cursor:
        cursor.execute(
            """
            SELECT n.id_notificacion, n.mensaje, n.fecha_registro, n.fecha_envio, n.estado,
                   p.id_producto, p.nombre AS producto, p.stock_actual, p.stock_minimo,
                   (p.stock_actual <= p.stock_minimo) AS sigue_bajo,
                   p.id_proveedor, pr.nombre AS proveedor
            FROM notificacion n
            INNER JOIN producto p ON p.id_producto = n.id_producto
            INNER JOIN proveedor pr ON pr.id_proveedor = p.id_proveedor
            WHERE n.tipo = 'Aviso'
              AND (n.id_usuario = %s OR n.id_usuario IS NULL)
            ORDER BY n.fecha_registro DESC, n.id_notificacion DESC
            LIMIT 200
            """,
            (g.usuario["id_usuario"],),
        )
        alertas = list(cursor.fetchall())
    for alerta in alertas:
        alerta["sigue_bajo"] = bool(alerta["sigue_bajo"])
    return respuesta_exito(alertas)
