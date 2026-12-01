import type { Rol } from "./auth";

export interface RolSistema {
  id_rol: number;
  nombre_rol: Rol;
}

/** Cuenta del personal, no incluye la contraseña */
export interface UsuarioSistema {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  id_rol: number;
  rol: Rol;
  /** true = cuenta activa */
  estatus: boolean;
  /** true = bloqueada temporalmente por intentos fallidos */
  bloqueado: boolean;
  fecha_registro: string;
}

export interface UsuarioDetalle extends UsuarioSistema {
  /** Citas programadas de hoy en adelante que atiende (solo aplica a estilistas) */
  citas_pendientes: number;
  /** Registró o atendió alguna cita: no se puede eliminar, solo desactivar */
  tiene_historial: boolean;
  /** Es la cuenta de quien tiene la sesión abierta */
  es_cuenta_propia: boolean;
}

export interface FormularioUsuario {
  nombre: string;
  apellido: string;
  correo: string;
  id_rol: number | null;
  contrasena: string;
  confirmar: string;
}
