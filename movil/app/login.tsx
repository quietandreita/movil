import { Redirect } from "expo-router";

import { useAuth } from "@/contexto/AuthContext";
import { PantallaLogin } from "@/pantallas/PantallaLogin";

export default function RutaLogin() {
  const { usuario } = useAuth();

  // Con sesión activa no tiene sentido mostrar el Login
  if (usuario) {
    return <Redirect href="/menu" />;
  }
  return <PantallaLogin />;
}
