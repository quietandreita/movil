import type { RolSistema, UsuarioDetalle, UsuarioSistema } from "@/tipos/usuarios";

import { api } from "./cliente";

export interface DatosUsuario {
  nombre: string;
  apellido: string;
  correo: string;
  id_rol: number;
  /** Obligatoria al registrar; al modificar solo se envía si se quiere cambiar */
  contrasena?: string;
}

export async function listarRoles(): Promise<RolSistema[]> {
  const { datos } = await api.get<RolSistema[]>("/roles");
  return datos;
}

export async function listarUsuarios(busqueda?: string): Promise<UsuarioSistema[]> {
  const { datos } = await api.get<UsuarioSistema[]>("/usuarios", { busqueda: busqueda?.trim() });
  return datos;
}

export async function obtenerUsuario(idUsuario: number): Promise<UsuarioDetalle> {
  const { datos } = await api.get<UsuarioDetalle>(`/usuarios/${idUsuario}`);
  return datos;
}

export async function registrarUsuario(datos: DatosUsuario) {
  return api.post<UsuarioDetalle>("/usuarios", datos);
}

export async function modificarUsuario(idUsuario: number, datos: DatosUsuario) {
  return api.put<UsuarioDetalle>(`/usuarios/${idUsuario}`, datos);
}

export async function cambiarEstatusUsuario(idUsuario: number, activo: boolean) {
  return api.patch<UsuarioDetalle>(`/usuarios/${idUsuario}/estatus`, { activo });
}

export async function eliminarUsuario(idUsuario: number) {
  return api.delete<null>(`/usuarios/${idUsuario}`);
}
