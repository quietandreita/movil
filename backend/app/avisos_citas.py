"""Avisos a las clientas por WhatsApp: confirmación de cita y recordatorio previo.

  - Confirmación: se envía al registrar o modificar una cita (desde citas.py).
  - Recordatorio: un proceso en segundo plano revisa cada RECORDATORIO_INTERVALO_SEGUNDOS las
    citas programadas que empiezan dentro de los próximos RECORDATORIO_MINUTOS_ANTES minutos
    (1440 = 24 horas) y les manda un aviso, una sola vez por cita y horario.

Cada aviso queda en la tabla notificacion (tipos 'Confirmacion' y 'Recordatorio') con su estado.
Un fallo de WhatsApp nunca deshace ni retrasa el registro de la cita.

El proceso de recordatorios corre dentro de la API: debe haber UN solo proceso del servidor.
"""

import os
import re
import threading
import time as reloj
from datetime import date, datetime, time, timedelta
from typing import Any, Optional

from flask import Flask, current_app

from app.db import transaccion
from app.notificaciones import obtener_notificador

TIPO_CONFIRMACION = "Confirmacion"
TIPO_RECORDATORIO = "Recordatorio"


# ---------------------------------------------------------------------------
# Texto del mensaje y teléfono
# ---------------------------------------------------------------------------

def normalizar_telefono(telefono: Optional[str], prefijo: str) -> Optional[str]:
    """Solo dígitos y con código de país, como lo pide WhatsApp (sin '+').
    10 dígitos = número de México sin código: se le antepone el prefijo (52 por defecto)."""
    digitos = re.sub(r"\D", "", telefono or "")
    if len(digitos) == 10:
        return prefijo + digitos
    if 11 <= len(digitos) <= 15:
        return digitos  # ya trae el código de país
    return None


def _hora_texto(hora: Any) -> str:
    """PyMySQL entrega la hora como timedelta."""
    if isinstance(hora, timedelta):
        segundos = int(hora.total_seconds())
        return f"{segundos // 3600:02d}:{(segundos % 3600) // 60:02d}"
    if isinstance(hora, time):
        return hora.strftime("%H:%M")
    return str(hora)


def construir_mensaje(fila: dict[str, Any], tipo: str) -> tuple[str, list[str]]:
    """Devuelve el texto completo y la lista de variables de la plantilla.
    Las plantillas de Meta deben tener 5 variables, en este orden:
    {{1}} nombre, {{2}} servicio, {{3}} fecha, {{4}} hora, {{5}} estilista."""
    partes = (fila["cliente"] or "").split()
    nombre = partes[0] if partes else "clienta"
    fecha = fila["fecha"].strftime("%d/%m/%Y") if isinstance(fila["fecha"], (date, datetime)) else str(fila["fecha"])
    hora = _hora_texto(fila["hora"])
    servicio, estilista = fila["servicio"], fila["estilista"]

    if tipo == TIPO_CONFIRMACION:
        texto = (
            f"Hola {nombre},"
            f"Se ha confirmado tu cita para el servicio de {servicio} el {fecha} a las {hora} con {estilista}. Si necesitas cambiarla, respóndenos por este medio."
            f"¡Gracias por tu preferencia!"
        )
    else:
        texto = (
            f"Hola {nombre}, te recordamos tu próxima cita en Geo Salon: {servicio} el {fecha} "
            f"a las {hora} con {estilista}. ¡Te esperamos!"

            f"Hola de nuevo {nombre},"
            f"Te recordamos que tienes una cita el {fecha} a las {hora} para el servicio de {servicio}."
            f"Por favor, confirma tu asistencia respondiendo SÍ o avísanos hoy si necesitas reprogramar."
            f"¡Te esperamos!"
        )
    return texto, [nombre, servicio, fecha, hora, estilista]


# ---------------------------------------------------------------------------
# Registro de los avisos (dentro de la transacción de quien los pide)
# ---------------------------------------------------------------------------

_SELECT_CITA_AVISO = """
    SELECT c.id_cita, c.id_cliente, c.fecha, c.hora,
           cl.nombre AS cliente, cl.telefono,
           s.nombre AS servicio,
           CONCAT(e.nombre, ' ', e.apellido) AS estilista
    FROM cita c
    INNER JOIN cliente cl ON cl.id_cliente = c.id_cliente
    INNER JOIN servicio s ON s.id_servicio = c.id_servicio
    INNER JOIN usuario e ON e.id_usuario = c.id_estilista
"""


_SELECT_AVISO = """
    SELECT n.tipo, c.id_cita, c.id_cliente, c.fecha, c.hora,
           cl.nombre AS cliente, cl.telefono,
           s.nombre AS servicio,
           CONCAT(e.nombre, ' ', e.apellido) AS estilista
    FROM notificacion n
    INNER JOIN cita c ON c.id_cita = n.id_cita
    INNER JOIN cliente cl ON cl.id_cliente = c.id_cliente
    INNER JOIN servicio s ON s.id_servicio = c.id_servicio
    INNER JOIN usuario e ON e.id_usuario = c.id_estilista
    WHERE n.id_notificacion = %s
"""


def registrar_aviso(cursor, id_cita: int, tipo: str) -> Optional[int]:
    """Guarda el aviso como Pendiente y devuelve su id (o None si la cita no existe).
    fecha_cita guarda el horario al que se refiere, para no repetir el recordatorio
    del mismo horario pero sí enviar uno nuevo si la cita se mueve."""
    cursor.execute(_SELECT_CITA_AVISO + " WHERE c.id_cita = %s", (id_cita,))
    fila = cursor.fetchone()
    if fila is None:
        return None
    texto, _ = construir_mensaje(fila, tipo)
    cursor.execute(
        """
        INSERT INTO notificacion
            (id_cliente, id_cita, fecha_cita, tipo, mensaje, fecha_registro, estado)
        SELECT c.id_cliente, c.id_cita, TIMESTAMP(c.fecha, c.hora), %s, %s, NOW(), 'Pendiente'
        FROM cita c
        WHERE c.id_cita = %s
        """,
        (tipo, texto, id_cita),
    )
    return cursor.lastrowid


# ---------------------------------------------------------------------------
# Entrega (DESPUÉS del COMMIT; nunca lanza errores hacia quien la llama)
# ---------------------------------------------------------------------------

def entregar(ids_notificacion: list[Optional[int]]) -> None:
    ids = [i for i in ids_notificacion if i]
    if not ids:
        return
    try:
        _entregar(ids)
    except Exception:  # noqa: BLE001 - un fallo de WhatsApp no debe afectar a la cita
        current_app.logger.exception("No fue posible entregar los avisos %s.", ids)


def _entregar(ids: list[int]) -> None:
    config = current_app.config
    notificador = obtener_notificador()
    plantillas = {
        TIPO_CONFIRMACION: config.get("WHATSAPP_PLANTILLA_CONFIRMACION", ""),
        TIPO_RECORDATORIO: config.get("WHATSAPP_PLANTILLA_RECORDATORIO", ""),
    }

    # 1. Leer lo que hay que enviar (la transacción se cierra antes de hablar con WhatsApp)
    pendientes: list[tuple[int, str, dict[str, Any]]] = []
    with transaccion() as cursor:
        for id_notificacion in ids:
            cursor.execute(_SELECT_AVISO, (id_notificacion,))
            fila = cursor.fetchone()
            if fila is not None:
                pendientes.append((id_notificacion, fila["tipo"], fila))

    # 2. Enviar
    resultados: list[tuple[int, bool]] = []
    for id_notificacion, tipo, fila in pendientes:
        telefono = normalizar_telefono(fila["telefono"], config.get("WHATSAPP_PREFIJO_PAIS", "52"))
        texto, parametros = construir_mensaje(fila, tipo)
        enviada = False
        if telefono is None:
            current_app.logger.warning(
                "Aviso %s: la clienta %s no tiene un teléfono válido.", id_notificacion, fila["id_cliente"]
            )
        else:
            try:
                enviada = notificador.enviar_a(telefono, texto, plantillas.get(tipo, ""), parametros)
            except Exception:  # noqa: BLE001
                current_app.logger.exception("Error al enviar el aviso %s.", id_notificacion)
        resultados.append((id_notificacion, enviada))

    # 3. Guardar el resultado
    with transaccion() as cursor:
        for id_notificacion, enviada in resultados:
            cursor.execute(
                """
                UPDATE notificacion
                SET estado = %s,
                    fecha_envio = CASE WHEN %s THEN NOW() ELSE fecha_envio END
                WHERE id_notificacion = %s
                """,
                ("Enviada" if enviada else "Fallida", enviada, id_notificacion),
            )


# ---------------------------------------------------------------------------
# Recordatorios
# ---------------------------------------------------------------------------

def crear_recordatorios_pendientes() -> list[int]:
    """Registra un recordatorio por cada cita programada que empieza dentro de la ventana
    y todavía no lo tiene. No se avisa si la cita se confirmó DENTRO de la ventana (por ejemplo,
    una cita para dentro de 5 horas): la confirmación ya sirve de aviso."""
    minutos = int(current_app.config["RECORDATORIO_MINUTOS_ANTES"])
    with transaccion() as cursor:
        cursor.execute(
            """
            SELECT c.id_cita
            FROM cita c
            WHERE c.estado = 'Programada'
              AND TIMESTAMP(c.fecha, c.hora) > NOW()
              AND TIMESTAMP(c.fecha, c.hora) <= DATE_ADD(NOW(), INTERVAL %s MINUTE)
              AND NOT EXISTS (
                    SELECT 1 FROM notificacion r
                    WHERE r.id_cita = c.id_cita AND r.tipo = 'Recordatorio'
                      AND r.fecha_cita = TIMESTAMP(c.fecha, c.hora))
              AND NOT EXISTS (
                    SELECT 1 FROM notificacion k
                    WHERE k.id_cita = c.id_cita AND k.tipo = 'Confirmacion'
                      AND k.fecha_cita = TIMESTAMP(c.fecha, c.hora)
                      AND k.fecha_registro > DATE_SUB(TIMESTAMP(c.fecha, c.hora), INTERVAL %s MINUTE))
            ORDER BY c.fecha, c.hora
            LIMIT 200
            """,
            (minutos, minutos),
        )
        citas = [fila["id_cita"] for fila in cursor.fetchall()]
        return [i for i in (registrar_aviso(cursor, id_cita, TIPO_RECORDATORIO) for id_cita in citas) if i]


def _ciclo(app: Flask) -> None:
    intervalo = max(int(app.config["RECORDATORIO_INTERVALO_SEGUNDOS"]), 5)
    app.logger.info(
        "Recordatorios de cita activos: aviso %s min antes, revisión cada %s s.",
        app.config["RECORDATORIO_MINUTOS_ANTES"], intervalo,
    )
    while True:
        try:
            with app.app_context():
                ids = crear_recordatorios_pendientes()
                if ids:
                    app.logger.info("Se enviarán %s recordatorios de cita.", len(ids))
                entregar(ids)
        except Exception:  # noqa: BLE001 - el proceso nunca debe morir
            app.logger.exception("Error en la revisión de recordatorios.")
        reloj.sleep(intervalo)


def iniciar_recordatorios(app: Flask) -> None:
    if not app.config.get("RECORDATORIOS_ACTIVOS", True):
        return
    # Con el recargador de Flask (debug) el programa corre dos veces: solo se inicia en el proceso hijo
    if app.debug and os.environ.get("WERKZEUG_RUN_MAIN") != "true":
        return
    threading.Thread(target=_ciclo, args=(app,), name="recordatorios-citas", daemon=True).start()
