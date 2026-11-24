import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { aFechaISO, aHora, deFechaISO, deHora, formatoFechaLarga } from "@/utilidades/fechas";

import { Boton } from "./Boton";

interface Props {
  etiqueta: string;
  modo: "date" | "time";
  /** "AAAA-MM-DD" para fecha o "HH:MM" para hora */
  valor: string | null;
  onCambiar: (valor: string) => void;
  placeholder?: string;
  error?: string;
  fechaMinima?: Date;
  deshabilitado?: boolean;
  /** Si se indica, aparece la opción "Quitar" (útil en filtros) */
  onLimpiar?: () => void;
}

export function SelectorFechaHora({
  etiqueta,
  modo,
  valor,
  onCambiar,
  placeholder,
  error,
  fechaMinima,
  deshabilitado = false,
  onLimpiar,
}: Props) {
  const [visibleIos, setVisibleIos] = useState(false);
  const [temporal, setTemporal] = useState<Date>(new Date());

  const valorComoFecha = (): Date => {
    if (!valor) {
      return fechaMinima && fechaMinima > new Date() ? fechaMinima : new Date();
    }
    return modo === "date" ? deFechaISO(valor) : deHora(valor);
  };

  const convertir = (fecha: Date) => (modo === "date" ? aFechaISO(fecha) : aHora(fecha));

  function abrir() {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: valorComoFecha(),
        mode: modo,
        is24Hour: true,
        minimumDate: modo === "date" ? fechaMinima : undefined,
        onChange: (evento: DateTimePickerEvent, fecha?: Date) => {
          if (evento.type === "set" && fecha) {
            onCambiar(convertir(fecha));
          }
        },
      });
      return;
    }
    setTemporal(valorComoFecha());
    setVisibleIos(true);
  }

  const textoMostrado = valor
    ? modo === "date"
      ? formatoFechaLarga(valor)
      : `${valor} h`
    : placeholder ?? (modo === "date" ? "Selecciona una fecha" : "Selecciona una hora");

  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <View style={estilos.fila}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={etiqueta}
          disabled={deshabilitado}
          onPress={abrir}
          style={[estilos.campo, error ? estilos.campoError : null, deshabilitado && estilos.inactivo]}
        >
          <Text style={[estilos.valor, !valor && estilos.placeholder]}>{textoMostrado}</Text>
        </Pressable>
        {onLimpiar && valor ? (
          <Pressable accessibilityRole="button" onPress={onLimpiar} hitSlop={8}>
            <Text style={estilos.limpiar}>Quitar</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={estilos.error}>{error}</Text> : null}

      {Platform.OS === "ios" ? (
        <Modal visible={visibleIos} transparent animationType="fade" onRequestClose={() => setVisibleIos(false)}>
          <View style={estilos.fondoModal}>
            <View style={estilos.hoja}>
              <Text style={estilos.tituloModal}>{etiqueta}</Text>
              <DateTimePicker
                value={temporal}
                mode={modo}
                display={modo === "date" ? "inline" : "spinner"}
                minimumDate={modo === "date" ? fechaMinima : undefined}
                locale="es-MX"
                themeVariant="light"
                onChange={(_evento: DateTimePickerEvent, fecha?: Date) => {
                  if (fecha) {
                    setTemporal(fecha);
                  }
                }}
              />
              <View style={estilos.botones}>
                <View style={estilos.boton}>
                  <Boton titulo="Cancelar" variante="secundario" onPress={() => setVisibleIos(false)} />
                </View>
                <View style={estilos.boton}>
                  <Boton
                    titulo="Aceptar"
                    onPress={() => {
                      onCambiar(convertir(temporal));
                      setVisibleIos(false);
                    }}
                  />
                </View>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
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
  fila: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.md,
  },
  campo: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
    paddingHorizontal: espacio.md,
    justifyContent: "center",
  },
  campoError: {
    borderColor: colores.error,
  },
  inactivo: {
    opacity: 0.6,
  },
  valor: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  placeholder: {
    color: colores.textoSecundario,
  },
  limpiar: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.primario,
  },
  error: {
    fontSize: tipografia.mini,
    color: colores.error,
  },
  fondoModal: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  hoja: {
    backgroundColor: colores.superficie,
    borderTopLeftRadius: radio.lg,
    borderTopRightRadius: radio.lg,
    padding: espacio.lg,
    paddingBottom: espacio.xxl,
    gap: espacio.md,
  },
  tituloModal: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  botones: {
    flexDirection: "row",
    gap: espacio.md,
  },
  boton: {
    flex: 1,
  },
});
