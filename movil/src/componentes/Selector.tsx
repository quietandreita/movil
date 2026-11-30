import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

import { Cargando } from "./Cargando";

export interface OpcionSelector {
  valor: number;
  titulo: string;
  subtitulo?: string;
}

interface Props {
  etiqueta: string;
  placeholder: string;
  opciones: OpcionSelector[];
  valor: number | null;
  onCambiar: (valor: number) => void;
  error?: string;
  cargando?: boolean;
  deshabilitado?: boolean;
  /** Muestra un campo para filtrar la lista */
  buscable?: boolean;
}

/** Lista desplegable: abre una ventana con las opciones (y búsqueda opcional). */
export function Selector({
  etiqueta,
  placeholder,
  opciones,
  valor,
  onCambiar,
  error,
  cargando = false,
  deshabilitado = false,
  buscable = false,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState("");

  const seleccionada = opciones.find((opcion) => opcion.valor === valor);

  const filtradas = useMemo(() => {
    const texto = filtro.trim().toLowerCase();
    if (!texto) {
      return opciones;
    }
    return opciones.filter(
      (opcion) =>
        opcion.titulo.toLowerCase().includes(texto) ||
        (opcion.subtitulo ?? "").toLowerCase().includes(texto),
    );
  }, [opciones, filtro]);

  function cerrar() {
    setAbierto(false);
    setFiltro("");
  }

  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        disabled={deshabilitado || cargando}
        onPress={() => setAbierto(true)}
        style={[estilos.campo, error ? estilos.campoError : null, deshabilitado && estilos.inactivo]}
      >
        <Text
          style={[estilos.valor, !seleccionada && estilos.placeholder]}
          numberOfLines={1}
        >
          {cargando ? "Cargando..." : seleccionada ? seleccionada.titulo : placeholder}
        </Text>
        <Text style={estilos.icono}>▾</Text>
      </Pressable>
      {error ? <Text style={estilos.error}>{error}</Text> : null}

      <Modal visible={abierto} animationType="slide" onRequestClose={cerrar}>
        <SafeAreaView style={estilos.modal}>
          <View style={estilos.encabezado}>
            <Text style={estilos.tituloModal}>{etiqueta}</Text>
            <Pressable accessibilityRole="button" onPress={cerrar} hitSlop={12}>
              <Text style={estilos.cerrar}>Cerrar</Text>
            </Pressable>
          </View>

          {buscable ? (
            <TextInput
              value={filtro}
              onChangeText={setFiltro}
              placeholder="Buscar..."
              placeholderTextColor={colores.textoSecundario}
              autoCorrect={false}
              style={estilos.buscador}
            />
          ) : null}

          {cargando ? (
            <Cargando />
          ) : (
            <FlatList
              data={filtradas}
              keyExtractor={(opcion) => String(opcion.valor)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={estilos.lista}
              ListEmptyComponent={<Text style={estilos.sinResultados}>Sin resultados.</Text>}
              renderItem={({ item }) => {
                const activa = item.valor === valor;
                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onCambiar(item.valor);
                      cerrar();
                    }}
                    style={({ pressed }) => [
                      estilos.opcion,
                      activa && estilos.opcionActiva,
                      pressed && estilos.opcionPresionada,
                    ]}
                  >
                    <Text style={[estilos.opcionTitulo, activa && estilos.opcionTituloActiva]}>
                      {item.titulo}
                    </Text>
                    {item.subtitulo ? <Text style={estilos.opcionSubtitulo}>{item.subtitulo}</Text> : null}
                  </Pressable>
                );
              }}
            />
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.xs,
  },
  etiqueta: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.texto,
  },
  campo: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
    paddingHorizontal: espacio.md,
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.sm,
  },
  campoError: {
    borderColor: colores.error,
  },
  inactivo: {
    opacity: 0.6,
  },
  valor: {
    flex: 1,
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  placeholder: {
    color: colores.textoSecundario,
  },
  icono: {
    fontSize: tipografia.cuerpo,
    color: colores.textoSecundario,
  },
  error: {
    fontSize: tipografia.mini,
    color: colores.error,
  },
  modal: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  encabezado: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: espacio.lg,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
  },
  tituloModal: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  cerrar: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.primario,
  },
  buscador: {
    margin: espacio.lg,
    marginBottom: 0,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    paddingHorizontal: espacio.md,
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  lista: {
    padding: espacio.lg,
    gap: espacio.sm,
  },
  sinResultados: {
    textAlign: "center",
    color: colores.textoSecundario,
    padding: espacio.xl,
  },
  opcion: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: 2,
  },
  opcionActiva: {
    borderColor: colores.primario,
    backgroundColor: colores.primarioClaro,
  },
  opcionPresionada: {
    backgroundColor: colores.primarioClaro,
  },
  opcionTitulo: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  opcionTituloActiva: {
    fontWeight: "700",
  },
  opcionSubtitulo: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
});
