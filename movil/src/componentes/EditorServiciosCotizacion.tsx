import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Servicio } from "@/tipos/catalogos";
import type { RenglonFormulario } from "@/tipos/cotizaciones";
import { calcularCotizacion } from "@/utilidades/calculos";
import { formatoMoneda } from "@/utilidades/formatos";
import { MAX_CANTIDAD } from "@/utilidades/validaciones";

import { EstadoVacio } from "./EstadoVacio";
import { Selector } from "./Selector";

interface Props {
  renglones: RenglonFormulario[];
  onCambiar: (renglones: RenglonFormulario[]) => void;
  servicios: Servicio[];
  cargandoServicios: boolean;
  error?: string;
  deshabilitado?: boolean;
}

/** Servicios de la cotización: agregar, quitar, cambiar cantidad y ver subtotales y total. */
export function EditorServiciosCotizacion({
  renglones,
  onCambiar,
  servicios,
  cargandoServicios,
  error,
  deshabilitado = false,
}: Props) {
  const { renglones: calculados, total } = calcularCotizacion(renglones, servicios);
  const disponibles = servicios.filter(
    (servicio) => !renglones.some((renglon) => renglon.id_servicio === servicio.id_servicio),
  );

  function agregar(idServicio: number) {
    onCambiar([...renglones, { id_servicio: idServicio, cantidad: 1 }]);
  }

  function cambiarCantidad(idServicio: number, delta: number) {
    onCambiar(
      renglones.map((renglon) =>
        renglon.id_servicio === idServicio
          ? { ...renglon, cantidad: Math.min(MAX_CANTIDAD, Math.max(1, renglon.cantidad + delta)) }
          : renglon,
      ),
    );
  }

  function quitar(idServicio: number) {
    onCambiar(renglones.filter((renglon) => renglon.id_servicio !== idServicio));
  }

  return (
    <View style={estilos.contenedor}>
      <Selector
        etiqueta="Agregar servicio"
        placeholder={disponibles.length ? "Selecciona un servicio" : "Ya agregaste todos los servicios"}
        opciones={disponibles.map((servicio) => ({
          valor: servicio.id_servicio,
          titulo: servicio.nombre,
          subtitulo: formatoMoneda(Number(servicio.precio_base)),
        }))}
        valor={null}
        onCambiar={agregar}
        cargando={cargandoServicios}
        deshabilitado={deshabilitado || disponibles.length === 0}
        buscable
      />

      <Text style={estilos.subtitulo}>Servicios cotizados</Text>

      {calculados.length === 0 ? (
        <EstadoVacio titulo="Sin servicios" texto="Agrega uno o varios servicios a la cotización." />
      ) : (
        calculados.map((renglon) => (
          <View key={renglon.id_servicio} style={estilos.renglon}>
            <View style={estilos.filaSuperior}>
              <Text style={estilos.nombre}>{renglon.nombre}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar ${renglon.nombre}`}
                onPress={() => quitar(renglon.id_servicio)}
                disabled={deshabilitado}
                hitSlop={8}
              >
                <Text style={estilos.quitar}>Quitar</Text>
              </Pressable>
            </View>

            <Text style={estilos.precio}>Precio unitario: {formatoMoneda(renglon.precio_unitario)}</Text>

            <View style={estilos.filaInferior}>
              <View style={estilos.cantidad}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Disminuir cantidad"
                  onPress={() => cambiarCantidad(renglon.id_servicio, -1)}
                  disabled={deshabilitado || renglon.cantidad <= 1}
                  style={[estilos.botonCantidad, renglon.cantidad <= 1 && estilos.botonInactivo]}
                >
                  <Text style={estilos.textoBotonCantidad}>−</Text>
                </Pressable>
                <Text style={estilos.numeroCantidad}>{renglon.cantidad}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar cantidad"
                  onPress={() => cambiarCantidad(renglon.id_servicio, 1)}
                  disabled={deshabilitado || renglon.cantidad >= MAX_CANTIDAD}
                  style={estilos.botonCantidad}
                >
                  <Text style={estilos.textoBotonCantidad}>+</Text>
                </Pressable>
              </View>
              <Text style={estilos.subtotal}>{formatoMoneda(renglon.subtotal)}</Text>
            </View>
          </View>
        ))
      )}

      {error ? <Text style={estilos.error}>{error}</Text> : null}

      <View style={estilos.total}>
        <Text style={estilos.etiquetaTotal}>Total</Text>
        <Text style={estilos.valorTotal}>{formatoMoneda(total)}</Text>
      </View>
      <Text style={estilos.nota}>
        Los importes usan los precios vigentes del catálogo y se recalculan al guardar.
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.md,
  },
  subtitulo: {
    marginTop: espacio.sm,
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  renglon: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: espacio.xs,
    backgroundColor: colores.superficie,
  },
  filaSuperior: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: espacio.sm,
  },
  nombre: {
    flex: 1,
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  quitar: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.error,
  },
  precio: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  filaInferior: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: espacio.xs,
  },
  cantidad: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.md,
  },
  botonCantidad: {
    width: 36,
    height: 36,
    borderRadius: radio.sm,
    borderWidth: 1,
    borderColor: colores.primario,
    alignItems: "center",
    justifyContent: "center",
  },
  botonInactivo: {
    opacity: 0.4,
  },
  textoBotonCantidad: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.primario,
  },
  numeroCantidad: {
    minWidth: 28,
    textAlign: "center",
    fontSize: tipografia.cuerpo,
    fontWeight: "700",
    color: colores.texto,
  },
  subtotal: {
    fontSize: tipografia.cuerpo,
    fontWeight: "700",
    color: colores.texto,
  },
  error: {
    fontSize: tipografia.mini,
    color: colores.error,
  },
  total: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colores.primario,
    borderRadius: radio.md,
    padding: espacio.lg,
  },
  etiquetaTotal: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.blanco,
  },
  valorTotal: {
    fontSize: tipografia.titulo,
    fontWeight: "700",
    color: colores.blanco,
  },
  nota: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
  },
});
