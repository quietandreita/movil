// Define los roles disponibles para los usuarios
export type Rol = "Propietaria" | "Asistente" | "Estilista";


// Define los módulos disponibles en el sistema
export type Modulo =
  | "citas"
  | "agenda"
  | "cotizaciones"
  | "inventario"
  | "notificaciones"
  | "clientas"
  | "usuarios";

  // Define los datos de un usuario
export interface Usuario {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: Rol;
  modulos: Modulo[];
}

// Define los datos recibidos al iniciar sesión
export interface SesionIniciada {
  token: string;
  expira_en_minutos: number;
  usuario: Usuario;
}
