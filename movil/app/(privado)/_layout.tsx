import { Redirect, Stack, useSegments } from "expo-router";

import { colores } from "@/constantes/tema";
import { useAuth } from "@/contexto/AuthContext";
import { esModulo } from "@/utilidades/modulos";

/**
 * Protección de rutas privadas:
 * 1. Sin sesión -> Login.
 * 2. Ruta de un módulo que el rol no tiene -> Menú Principal.
 * (El backend vuelve a comprobar los permisos en cada endpoint.)
 */
export default function LayoutPrivado() {
  const { usuario, tieneModulo } = useAuth();
  const segmentos = useSegments() as string[];

  if (!usuario) {
    return <Redirect href="/login" />;
  }

  // segmentos = ["(privado)", "citas", "registrar"] -> módulo "citas"
  const moduloActual = segmentos[1];
  if (esModulo(moduloActual) && !tieneModulo(moduloActual)) {
    return <Redirect href="/menu" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colores.primario },
        headerTintColor: colores.blanco,
        headerTitleStyle: { fontWeight: "700" },
        headerBackTitle: "Atrás",
        contentStyle: { backgroundColor: colores.fondo },
      }}
    >
      <Stack.Screen name="menu" options={{ title: "Menú principal", headerBackVisible: false }} />
      <Stack.Screen name="citas/index" options={{ title: "Gestión de citas" }} />
      <Stack.Screen name="citas/registrar" options={{ title: "Registrar cita" }} />
      <Stack.Screen name="citas/modificar" options={{ title: "Modificar cita" }} />
      <Stack.Screen name="citas/cancelar" options={{ title: "Cancelar cita" }} />
      <Stack.Screen name="agenda/index" options={{ title: "Consultar agenda" }} />
      <Stack.Screen name="agenda/[id]" options={{ title: "Detalle de la cita" }} />
      <Stack.Screen name="cotizaciones/index" options={{ title: "Gestión de cotizaciones" }} />
      <Stack.Screen name="cotizaciones/generar" options={{ title: "Generar cotización" }} />
      <Stack.Screen name="cotizaciones/modificar" options={{ title: "Modificar cotización" }} />
      <Stack.Screen name="cotizaciones/historial" options={{ title: "Historial de cotizaciones" }} />
      <Stack.Screen name="cotizaciones/[id]" options={{ title: "Detalle de la cotización" }} />
    </Stack>
  );
}
