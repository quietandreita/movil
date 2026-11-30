"""Sprint 5 – Consultar agenda (CU-05): citas de una fecha ordenadas por hora.

GET /api/agenda?fecha=AAAA-MM-DD[&id_estilista=N]

La estilista ve solo las citas que ella atiende; la propietaria y la asistente
ven todas y pueden filtrar por estilista.
"""

from flask import Blueprint, g

from app.citas import SELECT_CITA
from app.comunes import ErrorValidacion, Validador, parametros, respuesta_exito
from app.db import transaccion
from app.seguridad import MODULO_AGENDA, ROL_ESTILISTA, requiere_modulo

agenda_bp = Blueprint("agenda", __name__, url_prefix="/api/agenda")


@agenda_bp.get("")
@requiere_modulo(MODULO_AGENDA)
def consultar_agenda():
    validador = Validador(parametros())
    fecha = validador.fecha("fecha", "fecha")
    id_estilista = validador.entero_positivo("id_estilista", "estilista", requerido=False)
    validador.verificar()
    if fecha is None:
        raise ErrorValidacion("La fecha es obligatoria.")

    if g.usuario["rol"] == ROL_ESTILISTA:
        id_estilista = g.usuario["id_usuario"]  # se ignora cualquier filtro enviado por la app

    with transaccion() as cursor:
        if id_estilista:
            cursor.execute(
                SELECT_CITA + " WHERE c.fecha = %s AND c.id_estilista = %s ORDER BY c.hora ASC",
                (fecha, id_estilista),
            )
        else:
            cursor.execute(
                SELECT_CITA + " WHERE c.fecha = %s ORDER BY c.hora ASC, estilista ASC", (fecha,)
            )
        citas = list(cursor.fetchall())
    return respuesta_exito(citas)
