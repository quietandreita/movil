import { Redirect } from "expo-router";

import { useAuth } from "@/contexto/AuthContext";

export default function Inicio() {
  const { usuario } = useAuth();
  return <Redirect href={usuario ? "/menu" : "/login"} />;
}
