"""Pedido de reposición al proveedor por WhatsApp.

Se envía al generar una solicitud de reposición (POST /api/reposiciones). Si WhatsApp
responde bien, la solicitud pasa de 'Pendiente' a 'Enviada'. Si falla, la solicitud ya quedó
guardada como 'Pendiente' y la respuesta de la API lo indica; nunca se pierde la solicitud.
"""

from typing import Any, Optional

from flask import current_app

from app.avisos_citas import normalizar_telefono
from app.db import transaccion
from app.notificaciones import obtener_notificador


def construir_mensaje(contacto: str, cantidad: int, producto: str) -> tuple[str, list[str]]:
    """Texto completo y variables de la plantilla de Meta:
    {{1}} contacto, {{2}} cantidad, {{3}} producto."""
    piezas = "pieza" if cantidad == 1 else "piezas"
    texto = (
        f"Hola {contacto}, Te escribo para hacerte un pedido de {cantidad} {piezas} de {producto}. "
        f"Por favor, confírmame el precio total. ¡Muchas gracias!"
    )
    return texto, [contacto, str(cantidad), producto]


def avisar_proveedor(solicitud: dict[str, Any]) -> Optional[bool]:
    """Envía el pedido al proveedor. Devuelve True si se envió, False si falló y None si el
    canal de WhatsApp no está activo (NOTIFICADOR distinto de 'whatsapp'). Nunca lanza errores."""
    try:
        config = current_app.config
        if config.get("NOTIFICADOR") != "whatsapp":
            current_app.logger.info(
                "Solicitud %s: WhatsApp no está activo, el pedido queda pendiente.", solicitud["id_solicitud"]
            )
            return None

        with transaccion() as cursor:
            # SELECT * para que funcione aunque la columna opcional 'contacto' no exista todavía
            cursor.execute("SELECT * FROM proveedor WHERE id_proveedor = %s", (solicitud["id_proveedor"],))
            proveedor = cursor.fetchone()
        if proveedor is None:
            return False

        telefono = normalizar_telefono(proveedor.get("telefono"), config.get("WHATSAPP_PREFIJO_PAIS", "52"))
        if telefono is None:
            current_app.logger.warning(
                "Solicitud %s: el proveedor %s no tiene un teléfono válido.",
                solicitud["id_solicitud"], solicitud["id_proveedor"],
            )
            return False

        contacto = (proveedor.get("contacto") or "").strip() or proveedor["nombre"]
        texto, parametros = construir_mensaje(contacto, solicitud["cantidad"], solicitud["producto"])
        enviada = obtener_notificador().enviar_a(
            telefono, texto, config.get("WHATSAPP_PLANTILLA_PEDIDO", ""), parametros
        )

        if enviada:
            with transaccion() as cursor:
                cursor.execute(
                    "UPDATE solicitud_reposicion SET estado = 'Enviada' WHERE id_solicitud = %s",
                    (solicitud["id_solicitud"],),
                )
        return bool(enviada)
    except Exception:  # noqa: BLE001 - un fallo de WhatsApp no debe afectar a la solicitud
        current_app.logger.exception("No fue posible enviar el pedido de la solicitud %s.", solicitud["id_solicitud"])
        return False
