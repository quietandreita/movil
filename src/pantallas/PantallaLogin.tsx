import { useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { useAuth } from "@/contexto/AuthContext";
import { hayErrores, validarLogin, type ErroresFormulario } from "@/utilidades/validaciones";


// Muestra el formulario para iniciar sesión
export function PantallaLogin() {
  const { iniciarSesion, avisoSesion, limpiarAviso } = useAuth();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const refContrasena = useRef<TextInput>(null);

  // Valida los datos e intenta iniciar la sesión
  async function manejarIngreso() {
    limpiarAviso();
    setErrorGeneral(null);

    const erroresLocales = validarLogin(correo, contrasena);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    setEnviando(true);
    try {
      // Al iniciar sesión, la ruta /login redirige sola al Menú Principal
      await iniciarSesion(correo, contrasena);
    } catch (error) {
      setErrorGeneral(mensajeDeError(error));
      setContrasena("");
      setEnviando(false);
    }
  }

  return (
    <Pantalla bordes={["top", "bottom"]}>
      <View style={estilos.centro}>
        <View style={estilos.encabezado}>
          <Text style={estilos.marca}>Geo Salon App</Text>
          <Text style={estilos.titulo}>Iniciar sesión</Text>
        </View>

        <View style={estilos.tarjeta}>
          <Mensaje tipo="aviso" texto={avisoSesion} />
          <Mensaje tipo="error" texto={errorGeneral} />

          <CampoTexto
            etiqueta="Correo"
            value={correo}
            onChangeText={(texto) => {
              setCorreo(texto);
              setErrores((previos) => ({ ...previos, correo: "" }));
            }}
            error={errores.correo || undefined}
            placeholder="correo@ejemplo.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            maxLength={100}
            editable={!enviando}
            onSubmitEditing={() => refContrasena.current?.focus()}
          />

          <CampoTexto
            ref={refContrasena}
            etiqueta="Contraseña"
            value={contrasena}
            onChangeText={(texto) => {
              setContrasena(texto);
              setErrores((previos) => ({ ...previos, contrasena: "" }));
            }}
            error={errores.contrasena || undefined}
            placeholder="Tu contraseña"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            maxLength={128}
            editable={!enviando}
            onSubmitEditing={manejarIngreso}
          />

          <Boton titulo="Ingresar" onPress={manejarIngreso} cargando={enviando} />
        </View>
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  centro: {
    flex: 1,
    justifyContent: "center",
    gap: espacio.xl,
  },
  encabezado: {
    alignItems: "center",
    gap: espacio.xs,
  },
  marca: {
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    letterSpacing: 1,
    color: colores.primario,
    textTransform: "uppercase",
  },
  titulo: {
    fontSize: tipografia.titulo,
    fontWeight: "700",
    color: colores.texto,
  },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    padding: espacio.xl,
    gap: espacio.lg,
    borderWidth: 1,
    borderColor: colores.borde,
  },
});