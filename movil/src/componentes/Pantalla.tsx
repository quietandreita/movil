import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { colores, espacio } from "@/constantes/tema";

interface Props {
  children: ReactNode;
  /** false para pantallas que manejan su propio scroll (por ejemplo, con FlatList) */
  desplazable?: boolean;
  /** Bordes con área segura; cuando hay encabezado de navegación solo se usa el inferior */
  bordes?: Edge[];
}

export function Pantalla({ children, desplazable = true, bordes = ["bottom"] }: Props) {
  return (
    <SafeAreaView style={estilos.area} edges={bordes}>
      <KeyboardAvoidingView
        style={estilos.area}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {desplazable ? (
          <ScrollView
            contentContainerStyle={estilos.contenido}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[estilos.area, estilos.contenido]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  area: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  contenido: {
    flexGrow: 1,
    padding: espacio.lg,
    gap: espacio.md,
  },
});
