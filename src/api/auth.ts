import type { SesionIniciada, Usuario } from "@/tipos/auth";

import { api } from "./cliente";

export async function iniciarSesion(correo: string, contrasena: string): Promise<SesionIniciada> {
  const { datos } = await api.post<SesionIniciada>("/auth/login", {
    correo: correo.trim(),
    contrasena,
  });
  return datos;
}

export async function obtenerUsuarioActual(): Promise<Usuario> {
  const { datos } = await api.get<Usuario>("/auth/yo");
  return datos;
}

export async function cerrarSesion(): Promise<void> {
  await api.post<null>("/auth/logout");
}
