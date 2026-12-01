import { useLocalSearchParams } from "expo-router";

import { PantallaFormularioClienta } from "@/pantallas/PantallaFormularioClienta";

export default function RutaEditarClienta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PantallaFormularioClienta idCliente={Number(id)} />;
}
