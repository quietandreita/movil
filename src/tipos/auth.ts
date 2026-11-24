export type Rol = "Propietaria" | "Asistente" | "Estilista";

export type Modulo = "citas" | "agenda" | "cotizaciones" | "inventario" | "notificaciones";

export interface Usuario {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: Rol;
  modulos: Modulo[];
}

export interface SesionIniciada {
  token: string;
  expira_en_minutos: number;
  usuario: Usuario;
}
