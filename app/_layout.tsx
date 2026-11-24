import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { Cargando } from "@/componentes/Cargando";
import { AuthProvider, useAuth } from "@/contexto/AuthContext";

function NavegacionRaiz() {
  const { restaurando } = useAuth();

  // Mientras se valida una sesión guardada no se muestra ninguna pantalla
  if (restaurando) {
    return <Cargando texto="Verificando sesión..." completo />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <NavegacionRaiz />
    </AuthProvider>
  );
}
