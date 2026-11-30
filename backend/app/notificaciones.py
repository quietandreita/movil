"""Sprint 6 – Alertas de inventario bajo (HU-22, ALG-10, interfaz 6.2.14).

GET /api/notificaciones   alertas de la propietaria, con el stock actual del producto

Las alertas se crean desde inventario.py cuando un producto baja al mínimo.
Se entregan por un "notificador": el local (dentro de la app) o WhatsApp (preparado,
pero sin conectar). Cuál se usa se elige con NOTIFICADOR en el archivo .env.
"""

import json
import urllib.error
import urllib.request
from typing import Any, Optional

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
        f"Tienes una cantidad de {producto['stock_actual']}, el stock mínimo es de {producto['stock_minimo']}. "
        f"Se recomienda generar una solicitud de reposición."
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

    def enviar_a(
        self, telefono: Optional[str], texto: str, plantilla: str = "", parametros: Optional[list[str]] = None
    ) -> bool:
        """Avisos a clientas: sin canal externo, solo queda registrado en el log."""
        current_app.logger.info("Aviso para %s (solo local): %s", telefono, texto)
        return True


class NotificadorWhatsApp:
    """Envía mensajes por la WhatsApp Cloud API de Meta.

    - Alertas de inventario (a la propietaria): enviar(). Usa WHATSAPP_PLANTILLA y, si está
      vacía, texto libre.
    - Avisos a clientas (confirmación y recordatorio): enviar_a().

    Texto libre: en modo de prueba solo se entrega si el destinatario le escribió al número de
    Meta en las últimas 24 horas. Con plantilla aprobada se entrega siempre.
    """

    def __init__(
        self,
        url: str,
        token: str,
        telefono_destino: str,
        plantilla: str = "",
        idioma: str = "es",
    ):
        self.url = url
        self.token = token
        self.telefono_destino = telefono_destino
        self.plantilla = plantilla
        self.idioma = idioma

    def _construir_cuerpo(
        self, telefono: str, texto: str, plantilla: str, parametros: list[str]
    ) -> dict[str, Any]:
        if plantilla:
            return {
                "messaging_product": "whatsapp",
                "to": telefono,
                "type": "template",
                "template": {
                    "name": plantilla,
                    "language": {"code": self.idioma},
                    "components": [
                        {
                            "type": "body",
                            "parameters": [{"type": "text", "text": valor} for valor in parametros],
                        }
                    ],
                },
            }
        return {
            "messaging_product": "whatsapp",
            "to": telefono,
            "type": "text",
            "text": {"body": texto},
        }

    def enviar_a(
        self, telefono: Optional[str], texto: str, plantilla: str = "", parametros: Optional[list[str]] = None
    ) -> bool:
        if not (self.url and self.token and telefono):
            current_app.logger.warning("WhatsApp no está configurado o falta el teléfono; no se envía.")
            return False

        # Las variables de plantilla no admiten saltos de línea ni espacios repetidos
        texto = " ".join(str(texto).split())
        parametros = [" ".join(str(valor).split()) or "-" for valor in (parametros or [texto])]

        peticion = urllib.request.Request(
            self.url,
            data=json.dumps(self._construir_cuerpo(telefono, texto, plantilla, parametros)).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.token}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(peticion, timeout=8) as respuesta:
                return 200 <= respuesta.status < 300
        except urllib.error.HTTPError as error:
            # Meta explica el motivo en el cuerpo (token vencido, fuera de ventana, etc.)
            detalle = error.read()[:500].decode("utf-8", "replace")
            current_app.logger.error("WhatsApp rechazó el mensaje (HTTP %s): %s", error.code, detalle)
            return False
        except (urllib.error.URLError, TimeoutError) as error:
            current_app.logger.error("No se pudo contactar a WhatsApp: %s", error)
            return False

    def enviar(self, notificacion: dict[str, Any]) -> bool:
        """Alerta de inventario para la propietaria."""
        if not self.telefono_destino:
            current_app.logger.warning(
                "WhatsApp no está configurado; la alerta %s solo queda en el sistema.",
                notificacion["id_notificacion"],
            )
            return False
        return self.enviar_a(
            self.telefono_destino, notificacion["mensaje"], self.plantilla, [notificacion["mensaje"]]
        )


def obtener_notificador():
    """Elige el canal según NOTIFICADOR en el .env (por defecto, local)."""
    if current_app.config.get("NOTIFICADOR") == "whatsapp":
        return NotificadorWhatsApp(
            url=current_app.config.get("WHATSAPP_API_URL", ""),
            token=current_app.config.get("WHATSAPP_TOKEN", ""),
            telefono_destino=current_app.config.get("WHATSAPP_TELEFONO_DESTINO", ""),
            plantilla=current_app.config.get("WHATSAPP_PLANTILLA", ""),
            idioma=current_app.config.get("WHATSAPP_IDIOMA", "es"),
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
