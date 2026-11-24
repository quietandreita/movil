import { Redirect } from "expo-router";

import { useAuth } from "@/contexto/AuthContext";

// Redirige al usuario según el estado de su sesión
export default function Inicio() {
  const { usuario } = useAuth();
  return <Redirect href={usuario ? "/menu" : "/login"} />;
}