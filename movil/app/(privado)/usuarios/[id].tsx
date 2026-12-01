import { useLocalSearchParams } from "expo-router";

import { PantallaFormularioUsuario } from "@/pantallas/PantallaFormularioUsuario";

export default function RutaEditarUsuario() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PantallaFormularioUsuario idUsuario={Number(id)} />;
}
