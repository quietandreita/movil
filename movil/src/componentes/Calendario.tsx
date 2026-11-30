import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { aFechaISO, deFechaISO, hoyISO, nombreMes } from "@/utilidades/fechas";

const DIAS_SEMANA = ["L", "M", "M", "J", "V", "S", "D"];

interface Props {
  /** Fecha seleccionada "AAAA-MM-DD" */
  seleccion: string;
  onSeleccionar: (fecha: string) => void;
}

/** Calendario mensual (semana de lunes a domingo). */
export function Calendario({ seleccion, onSeleccionar }: Props) {
  const fechaSeleccion = deFechaISO(seleccion);
  const [anio, setAnio] = useState(fechaSeleccion.getFullYear());
  const [mes, setMes] = useState(fechaSeleccion.getMonth());
  const hoy = hoyISO();

  // Si la selección cambia a otro mes desde fuera, el calendario lo sigue
  useEffect(() => {
    const fecha = deFechaISO(seleccion);
    setAnio(fecha.getFullYear());
    setMes(fecha.getMonth());
  }, [seleccion]);

  const semanas = useMemo(() => {
    const primerDia = new Date(anio, mes, 1);
    const desplazamiento = (primerDia.getDay() + 6) % 7; // lunes = 0
    const diasDelMes = new Date(anio, mes + 1, 0).getDate();

    const celdas: (string | null)[] = Array.from({ length: desplazamiento }, () => null);
    for (let dia = 1; dia <= diasDelMes; dia += 1) {
      celdas.push(aFechaISO(new Date(anio, mes, dia)));
    }
    while (celdas.length % 7 !== 0) {
      celdas.push(null);
    }

    const filas: (string | null)[][] = [];
    for (let i = 0; i < celdas.length; i += 7) {
      filas.push(celdas.slice(i, i + 7));
    }
    return filas;
  }, [anio, mes]);

  function cambiarMes(delta: number) {
    const nueva = new Date(anio, mes + delta, 1);
    setAnio(nueva.getFullYear());
    setMes(nueva.getMonth());
  }

  return (
    <View style={estilos.contenedor}>
      <View style={estilos.encabezado}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" onPress={() => cambiarMes(-1)} hitSlop={10}>
          <Text style={estilos.flecha}>‹</Text>
        </Pressable>
        <Text style={estilos.mes}>
          {nombreMes(mes)} {anio}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" onPress={() => cambiarMes(1)} hitSlop={10}>
          <Text style={estilos.flecha}>›</Text>
        </Pressable>
      </View>

      <View style={estilos.fila}>
        {DIAS_SEMANA.map((dia, indice) => (
          <Text key={`${dia}-${indice}`} style={estilos.diaSemana}>
            {dia}
          </Text>
        ))}
      </View>

      {semanas.map((semana, indiceSemana) => (
        <View key={indiceSemana} style={estilos.fila}>
          {semana.map((fecha, indiceDia) => {
            if (!fecha) {
              return <View key={`vacio-${indiceDia}`} style={estilos.celda} />;
            }
            const seleccionada = fecha === seleccion;
            const esHoy = fecha === hoy;
            return (
              <Pressable
                key={fecha}
                accessibilityRole="button"
                accessibilityLabel={fecha}
                accessibilityState={{ selected: seleccionada }}
                onPress={() => onSeleccionar(fecha)}
                style={estilos.celda}
              >
                <View
                  style={[
                    estilos.dia,
                    esHoy && estilos.diaHoy,
                    seleccionada && estilos.diaSeleccionado,
                  ]}
                >
                  <Text
                    style={[
                      estilos.numero,
                      esHoy && estilos.numeroHoy,
                      seleccionada && estilos.numeroSeleccionado,
                    ]}
                  >
                    {Number(fecha.slice(8, 10))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      {seleccion !== hoy ? (
        <Pressable accessibilityRole="button" onPress={() => onSeleccionar(hoy)} style={estilos.hoy}>
          <Text style={estilos.textoHoy}>Ir a hoy</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    padding: espacio.md,
    backgroundColor: colores.superficie,
    gap: espacio.xs,
  },
  encabezado: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: espacio.sm,
    paddingBottom: espacio.sm,
  },
  flecha: {
    fontSize: 28,
    color: colores.primario,
    paddingHorizontal: espacio.sm,
  },
  mes: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  fila: {
    flexDirection: "row",
  },
  diaSemana: {
    flex: 1,
    textAlign: "center",
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
  },
  celda: {
    flex: 1,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dia: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  diaHoy: {
    borderWidth: 1.5,
    borderColor: colores.primario,
  },
  diaSeleccionado: {
    backgroundColor: colores.primario,
  },
  numero: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  numeroHoy: {
    fontWeight: "700",
    color: colores.primario,
  },
  numeroSeleccionado: {
    color: colores.blanco,
    fontWeight: "700",
  },
  hoy: {
    alignSelf: "center",
    paddingVertical: espacio.xs,
    paddingHorizontal: espacio.md,
  },
  textoHoy: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.primario,
  },
});
