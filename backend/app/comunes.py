"""Piezas que usan todos los módulos: errores, respuestas JSON y validación de datos."""

import re
from datetime import date, datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from typing import Any, Optional

from flask import jsonify, request
from flask.json.provider import DefaultJSONProvider


# ---------------------------------------------------------------------------
# Errores controlados: cada uno se convierte en una respuesta con su código HTTP
# ---------------------------------------------------------------------------

class ErrorAPI(Exception):
    estado = 400
    codigo = "SOLICITUD_INVALIDA"

    def __init__(
        self,
        mensaje: str,
        estado: Optional[int] = None,
        codigo: Optional[str] = None,
        detalles: Optional[dict[str, Any]] = None,
    ):
        super().__init__(mensaje)
        self.mensaje = mensaje
        if estado is not None:
            self.estado = estado
        if codigo is not None:
            self.codigo = codigo
        self.detalles = detalles


class ErrorValidacion(ErrorAPI):
    estado = 400
    codigo = "VALIDACION"


class ErrorNoAutenticado(ErrorAPI):
    estado = 401
    codigo = "NO_AUTENTICADO"


class ErrorPermiso(ErrorAPI):
    estado = 403
    codigo = "SIN_PERMISO"


class ErrorNoEncontrado(ErrorAPI):
    estado = 404
    codigo = "NO_ENCONTRADO"


class ErrorConflicto(ErrorAPI):
    estado = 409
    codigo = "CONFLICTO"


class ErrorBloqueado(ErrorAPI):
    estado = 423
    codigo = "CUENTA_BLOQUEADA"


class ErrorBaseDatos(ErrorAPI):
    estado = 503
    codigo = "BASE_DATOS_NO_DISPONIBLE"


def error_de_campo(campo: str, mensaje: str) -> ErrorValidacion:
    """Error de validación de un solo campo, con el formato que entiende la app."""
    return ErrorValidacion("Revisa los datos capturados.", detalles={campo: mensaje})


# ---------------------------------------------------------------------------
# Respuestas: siempre {ok, datos, mensaje} o {ok: false, error: {...}}
# ---------------------------------------------------------------------------

def respuesta_exito(datos: Any = None, mensaje: Optional[str] = None, estado: int = 200):
    return jsonify({"ok": True, "datos": datos, "mensaje": mensaje}), estado


def respuesta_error(
    mensaje: str,
    estado: int,
    codigo: str,
    detalles: Optional[dict[str, Any]] = None,
):
    cuerpo = {"ok": False, "error": {"codigo": codigo, "mensaje": mensaje}}
    if detalles:
        cuerpo["error"]["detalles"] = detalles
    return jsonify(cuerpo), estado


class ProveedorJSON(DefaultJSONProvider):
    """Convierte los tipos que devuelve MySQL a formatos fáciles de usar en la app:
    fecha "AAAA-MM-DD", fecha y hora "AAAA-MM-DDTHH:MM:SS", hora "HH:MM" y DECIMAL a número."""

    ensure_ascii = False
    sort_keys = False

    @staticmethod
    def default(o):
        if isinstance(o, datetime):
            return o.isoformat(timespec="seconds")
        if isinstance(o, date):
            return o.isoformat()
        if isinstance(o, time):
            return o.strftime("%H:%M")
        if isinstance(o, timedelta):  # PyMySQL entrega TIME como timedelta
            segundos = int(o.total_seconds())
            return f"{segundos // 3600:02d}:{(segundos % 3600) // 60:02d}"
        if isinstance(o, Decimal):
            return float(o)
        return DefaultJSONProvider.default(o)


# ---------------------------------------------------------------------------
# Validación de datos recibidos (el servidor nunca confía en lo que manda la app)
# ---------------------------------------------------------------------------

PATRON_CORREO = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PATRON_HORA = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def obtener_json() -> dict[str, Any]:
    """Devuelve el cuerpo JSON de la petición; debe ser un objeto."""
    datos = request.get_json(silent=True)
    if not isinstance(datos, dict):
        raise ErrorValidacion("El cuerpo de la solicitud debe ser un objeto JSON.")
    return datos


def parametros() -> dict[str, Any]:
    """Parámetros de la dirección (?fecha=...&busqueda=...)."""
    return request.args.to_dict()


class Validador:
    """Revisa campo por campo y junta todos los errores para devolverlos en 'detalles'."""

    def __init__(self, datos: dict[str, Any]):
        self.datos = datos
        self.errores: dict[str, str] = {}

    def agregar_error(self, campo: str, mensaje: str) -> None:
        self.errores.setdefault(campo, mensaje)

    def verificar(self) -> None:
        if self.errores:
            raise ErrorValidacion("Revisa los datos capturados.", detalles=self.errores)

    def texto(
        self,
        campo: str,
        etiqueta: str,
        requerido: bool = True,
        max_longitud: Optional[int] = None,
    ) -> Optional[str]:
        valor = self.datos.get(campo)
        if valor is None or (isinstance(valor, str) and valor.strip() == ""):
            if requerido:
                self.agregar_error(campo, f"El campo {etiqueta} es obligatorio.")
            return None
        if not isinstance(valor, str):
            self.agregar_error(campo, f"El campo {etiqueta} debe ser texto.")
            return None
        valor = valor.strip()
        if max_longitud is not None and len(valor) > max_longitud:
            self.agregar_error(campo, f"El campo {etiqueta} admite máximo {max_longitud} caracteres.")
            return None
        return valor

    def correo(self, campo: str = "correo", etiqueta: str = "correo electrónico") -> Optional[str]:
        valor = self.texto(campo, etiqueta, max_longitud=100)
        if valor is None:
            return None
        if not PATRON_CORREO.match(valor):
            self.agregar_error(campo, "El correo electrónico no tiene un formato válido.")
            return None
        return valor.lower()

    def _leer_entero(self, campo: str, etiqueta: str, requerido: bool) -> Optional[int]:
        valor = self.datos.get(campo)
        if valor is None or valor == "":
            if requerido:
                self.agregar_error(campo, f"El campo {etiqueta} es obligatorio.")
            return None
        if isinstance(valor, bool):
            self.agregar_error(campo, f"El campo {etiqueta} debe ser un número entero.")
            return None
        if isinstance(valor, int):
            return valor
        if isinstance(valor, str) and re.fullmatch(r"-?\d+", valor.strip()):
            return int(valor.strip())
        self.agregar_error(campo, f"El campo {etiqueta} debe ser un número entero.")
        return None

    def entero_positivo(
        self, campo: str, etiqueta: str, requerido: bool = True, maximo: Optional[int] = None
    ) -> Optional[int]:
        valor = self._leer_entero(campo, etiqueta, requerido)
        if valor is None:
            return None
        if valor <= 0:
            self.agregar_error(campo, f"El campo {etiqueta} debe ser mayor a cero.")
            return None
        if maximo is not None and valor > maximo:
            self.agregar_error(campo, f"El campo {etiqueta} admite como máximo {maximo}.")
            return None
        return valor

    def entero_no_negativo(
        self, campo: str, etiqueta: str, requerido: bool = True, maximo: Optional[int] = None
    ) -> Optional[int]:
        valor = self._leer_entero(campo, etiqueta, requerido)
        if valor is None:
            return None
        if valor < 0:
            self.agregar_error(campo, f"El campo {etiqueta} no puede ser negativo.")
            return None
        if maximo is not None and valor > maximo:
            self.agregar_error(campo, f"El campo {etiqueta} admite como máximo {maximo}.")
            return None
        return valor

    def importe_positivo(
        self, campo: str, etiqueta: str, requerido: bool = True, maximo: Decimal = Decimal("99999999.99")
    ) -> Optional[Decimal]:
        """Importe en pesos: mayor a cero y con máximo dos decimales."""
        valor = self.datos.get(campo)
        if valor is None or valor == "":
            if requerido:
                self.agregar_error(campo, f"El campo {etiqueta} es obligatorio.")
            return None
        if isinstance(valor, bool) or not isinstance(valor, (int, float, str)):
            self.agregar_error(campo, f"El campo {etiqueta} debe ser un número.")
            return None
        try:
            importe = Decimal(str(valor).strip())
        except InvalidOperation:
            self.agregar_error(campo, f"El campo {etiqueta} debe ser un número.")
            return None
        if not importe.is_finite():
            self.agregar_error(campo, f"El campo {etiqueta} debe ser un número.")
            return None
        if importe <= 0:
            self.agregar_error(campo, f"El campo {etiqueta} debe ser mayor a cero.")
            return None
        if importe != importe.quantize(Decimal("0.01")):
            self.agregar_error(campo, f"El campo {etiqueta} admite máximo dos decimales.")
            return None
        if importe > maximo:
            self.agregar_error(campo, f"El campo {etiqueta} es demasiado grande.")
            return None
        return importe.quantize(Decimal("0.01"))

    def fecha(self, campo: str, etiqueta: str, requerido: bool = True) -> Optional[date]:
        valor = self.texto(campo, etiqueta, requerido=requerido, max_longitud=10)
        if valor is None:
            return None
        try:
            return date.fromisoformat(valor)
        except ValueError:
            self.agregar_error(campo, f"El campo {etiqueta} debe tener el formato AAAA-MM-DD.")
            return None

    def hora(self, campo: str, etiqueta: str, requerido: bool = True) -> Optional[time]:
        valor = self.texto(campo, etiqueta, requerido=requerido, max_longitud=5)
        if valor is None:
            return None
        coincidencia = PATRON_HORA.match(valor)
        if not coincidencia:
            self.agregar_error(campo, f"El campo {etiqueta} debe tener el formato HH:MM (24 horas).")
            return None
        return time(int(coincidencia.group(1)), int(coincidencia.group(2)))
