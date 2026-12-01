import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { UsuarioSistema } from "@/tipos/usuarios";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  usuario: UsuarioSistema;
  onPress: () => void;
}

/** Renglón de la lista de usuarios: nombre, correo, rol y estado de la cuenta. */
export function TarjetaUsuario({ usuario, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Usuario ${usuario.nombre} ${usuario.apellido}`}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.tarjeta,
        !usuario.estatus && estilos.inactiva,
        pressed && estilos.presionada,
      ]}
    >
      <View style={estilos.textos}>
        <Text style={estilos.nombre} numberOfLines={1}>
          {usuario.nombre} {usuario.apellido}
        </Text>
        <Text style={estilos.secundario} numberOfLines={1}>
          {usuario.correo}
        </Text>
        <View style={estilos.insignias}>
          <InsigniaEstado estado={usuario.rol} />
          <InsigniaEstado estado={usuario.estatus ? "Activo" : "Inactivo"} />
          {usuario.bloqueado ? <InsigniaEstado estado="Bloqueado" /> : null}
        </View>
      </View>
      <Text style={estilos.flecha}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    backgroundColor: colores.superficie,
  },
  inactiva: {
    opacity: 0.7,
  },
  presionada: {
    backgroundColor: colores.primarioClaro,
  },
  textos: {
    flex: 1,
    gap: espacio.xs,
  },
  nombre: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  secundario: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  insignias: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: espacio.xs,
  },
  flecha: {
    fontSize: tipografia.titulo,
    color: colores.textoSecundario,
  },
});
