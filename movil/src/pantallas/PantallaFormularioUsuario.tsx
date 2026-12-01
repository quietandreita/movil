import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { ErrorApi, mensajeDeError } from "@/api/cliente";
import {
  cambiarEstatusUsuario,
  eliminarUsuario,
  listarRoles,
  modificarUsuario,
  obtenerUsuario,
  registrarUsuario,
} from "@/api/usuarios";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { ControlSegmentado } from "@/componentes/ControlSegmentado";
import { InsigniaEstado } from "@/componentes/InsigniaEstado";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { Rol } from "@/tipos/auth";
import type { FormularioUsuario, UsuarioDetalle } from "@/tipos/usuarios";
import { hayErrores, MIN_CONTRASENA, validarUsuario, type ErroresFormulario } from "@/utilidades/validaciones";

const FORMULARIO_VACIO: FormularioUsuario = {
  nombre: "",
  apellido: "",
  correo: "",
  id_rol: null,
  contrasena: "",
  confirmar: "",
};

const DESCRIPCION_ROL: Record<Rol, string> = {
  Propietaria: "Acceso a todo, incluidas las alertas y los usuarios.",
  Asistente: "Citas, agenda, cotizaciones, clientas e inventario.",
  Estilista: "Solo su propia agenda.",
};

interface Props {
  /** Sin id: registrar usuario nuevo. Con id: ver, modificar, activar/desactivar o eliminar. */
  idUsuario?: number;
}

export function PantallaFormularioUsuario({ idUsuario }: Props) {
  const esNuevo = idUsuario === undefined;
  const router = useRouter();
  const roles = useConsulta(listarRoles, []);

  const [formulario, setFormulario] = useState<FormularioUsuario>(FORMULARIO_VACIO);
  const [usuario, setUsuario] = useState<UsuarioDetalle | null>(null);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  // Al editar se cargan los datos una sola vez (así no se pierde lo capturado)
  useEffect(() => {
    if (idUsuario === undefined) {
      return;
    }
    let activo = true;
    setErrorCarga(null);
    obtenerUsuario(idUsuario)
      .then((datos) => {
        if (activo) {
          mostrar(datos);
        }
      })
      .catch((error: unknown) => {
        if (activo) {
          setErrorCarga(mensajeDeError(error));
        }
      });
    return () => {
      activo = false;
    };
  }, [idUsuario, intento]);

  function mostrar(datos: UsuarioDetalle) {
    setUsuario(datos);
    setFormulario({
      nombre: datos.nombre,
      apellido: datos.apellido,
      correo: datos.correo,
      id_rol: datos.id_rol,
      contrasena: "",
      confirmar: "",
    });
  }

  function cambiar<K extends keyof FormularioUsuario>(campo: K, valor: FormularioUsuario[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
    setExito(null);
  }

  function manejarError(error: unknown) {
    if (error instanceof ErrorApi && error.detalles) {
      setErrores(error.detalles);
    }
    setErrorGeneral(mensajeDeError(error));
  }

  async function guardar() {
    setErrorGeneral(null);
    setExito(null);
    const erroresLocales = validarUsuario(formulario, esNuevo);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    const datos = {
      nombre: formulario.nombre.trim(),
      apellido: formulario.apellido.trim(),
      correo: formulario.correo.trim().toLowerCase(),
      id_rol: formulario.id_rol as number,
      // Al modificar, la contraseña solo se envía si se escribió una nueva
      ...(formulario.contrasena !== "" ? { contrasena: formulario.contrasena } : {}),
    };

    setGuardando(true);
    try {
      if (esNuevo) {
        const { datos: nuevo, mensaje } = await registrarUsuario(datos);
        Alert.alert(
          mensaje ?? "Usuario registrado",
          `${nuevo.nombre} ${nuevo.apellido} (${nuevo.rol}) ya puede iniciar sesión con ${nuevo.correo}.`,
          [
            { text: "Registrar otro", onPress: () => setFormulario(FORMULARIO_VACIO) },
            { text: "Volver", onPress: () => router.back() },
          ],
        );
      } else {
        const { datos: actualizado, mensaje } = await modificarUsuario(idUsuario as number, datos);
        mostrar(actualizado);
        setExito(mensaje ?? "Datos del usuario actualizados.");
      }
    } catch (error) {
      manejarError(error);
    } finally {
      setGuardando(false);
    }
  }

  async function aplicarEstatus(activo: boolean) {
    if (!usuario) {
      return;
    }
    setGuardando(true);
    setErrorGeneral(null);
    setExito(null);
    try {
      const { datos, mensaje } = await cambiarEstatusUsuario(usuario.id_usuario, activo);
      mostrar(datos);
      setExito(mensaje);
    } catch (error) {
      manejarError(error);
    } finally {
      setGuardando(false);
    }
  }

  function confirmarDesactivar() {
    if (!usuario) {
      return;
    }
    Alert.alert(
      "Desactivar usuario",
      `${usuario.nombre} ya no podrá iniciar sesión. Su historial se conserva y puedes activarlo de nuevo cuando quieras.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Desactivar", style: "destructive", onPress: () => void aplicarEstatus(false) },
      ],
    );
  }

  function confirmarEliminar() {
    if (!usuario) {
      return;
    }
    Alert.alert(
      "Eliminar usuario",
      `¿Deseas eliminar la cuenta de ${usuario.nombre} ${usuario.apellido}? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            setGuardando(true);
            setErrorGeneral(null);
            try {
              const { mensaje } = await eliminarUsuario(usuario.id_usuario);
              Alert.alert(mensaje ?? "Usuario eliminado", undefined, [{ text: "Aceptar", onPress: () => router.back() }]);
            } catch (error) {
              manejarError(error);
            } finally {
              setGuardando(false);
            }
          },
        },
      ],
    );
  }

  if (!esNuevo && !usuario) {
    return (
      <Pantalla>
        {errorCarga ? (
          <View style={estilos.bloque}>
            <Mensaje tipo="error" texto={errorCarga} />
            <Boton titulo="Reintentar" variante="secundario" onPress={() => setIntento((n) => n + 1)} />
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          </View>
        ) : (
          <Cargando texto="Cargando datos del usuario..." />
        )}
      </Pantalla>
    );
  }

  const listaRoles = roles.datos ?? [];
  const rolElegido = listaRoles.find((rol) => rol.id_rol === formulario.id_rol);
  const cuentaPropia = usuario?.es_cuenta_propia ?? false;

  return (
    <Pantalla>
      {usuario ? (
        <View style={estilos.resumen}>
          <View style={estilos.insignias}>
            <InsigniaEstado estado={usuario.estatus ? "Activo" : "Inactivo"} />
            {usuario.bloqueado ? <InsigniaEstado estado="Bloqueado" /> : null}
            {cuentaPropia ? <InsigniaEstado estado="Tu cuenta" /> : null}
          </View>
          {usuario.rol === "Estilista" ? (
            <Text style={estilos.resumenTexto}>
              Citas programadas pendientes: {usuario.citas_pendientes}
            </Text>
          ) : null}
        </View>
      ) : null}

      {usuario?.bloqueado ? (
        <Mensaje
          tipo="aviso"
          texto="La cuenta está bloqueada por varios intentos fallidos. Puedes desbloquearla ahora o asignarle una contraseña nueva."
        />
      ) : null}

      <View style={estilos.fila}>
        <View style={estilos.columna}>
          <CampoTexto
            etiqueta="Nombre"
            value={formulario.nombre}
            onChangeText={(texto) => cambiar("nombre", texto)}
            autoCapitalize="words"
            maxLength={100}
            editable={!guardando}
            error={errores.nombre || undefined}
          />
        </View>
        <View style={estilos.columna}>
          <CampoTexto
            etiqueta="Apellido"
            value={formulario.apellido}
            onChangeText={(texto) => cambiar("apellido", texto)}
            autoCapitalize="words"
            maxLength={100}
            editable={!guardando}
            error={errores.apellido || undefined}
          />
        </View>
      </View>

      <CampoTexto
        etiqueta="Correo electrónico"
        value={formulario.correo}
        onChangeText={(texto) => cambiar("correo", texto)}
        placeholder="nombre@geosalon.mx"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
        editable={!guardando}
        error={errores.correo || undefined}
      />

      {roles.cargando && !roles.datos ? (
        <Cargando texto="Cargando roles..." />
      ) : roles.error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={roles.error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={roles.recargar} />
        </View>
      ) : (
        <View style={estilos.bloque}>
          <ControlSegmentado<string>
            etiqueta="Rol"
            opciones={listaRoles.map((rol) => rol.nombre_rol)}
            valor={rolElegido?.nombre_rol ?? ""}
            onCambiar={(nombre) => {
              const rol = listaRoles.find((opcion) => opcion.nombre_rol === nombre);
              if (rol) {
                cambiar("id_rol", rol.id_rol);
              }
            }}
            deshabilitado={guardando || cuentaPropia}
          />
          {rolElegido ? <Text style={estilos.ayuda}>{DESCRIPCION_ROL[rolElegido.nombre_rol]}</Text> : null}
          {cuentaPropia ? <Text style={estilos.ayuda}>No puedes cambiar el rol de tu propia cuenta.</Text> : null}
          {errores.id_rol ? <Text style={estilos.error}>{errores.id_rol}</Text> : null}
        </View>
      )}

      <Text style={estilos.seccion}>{esNuevo ? "Contraseña" : "Cambiar contraseña (opcional)"}</Text>
      <Text style={estilos.ayuda}>
        Mínimo {MIN_CONTRASENA} caracteres, con al menos una letra y un número.
        {esNuevo ? "" : " Déjala vacía para conservar la actual."}
      </Text>
      <CampoTexto
        etiqueta={esNuevo ? "Contraseña" : "Nueva contraseña"}
        value={formulario.contrasena}
        onChangeText={(texto) => cambiar("contrasena", texto)}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={128}
        editable={!guardando}
        error={errores.contrasena || undefined}
      />
      <CampoTexto
        etiqueta="Confirmar contraseña"
        value={formulario.confirmar}
        onChangeText={(texto) => cambiar("confirmar", texto)}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={128}
        editable={!guardando}
        error={errores.confirmar || undefined}
      />

      <Mensaje tipo="error" texto={errorGeneral} />
      <Mensaje tipo="exito" texto={exito} />

      <View style={estilos.botones}>
        <Boton titulo={esNuevo ? "Registrar usuario" : "Guardar cambios"} onPress={guardar} cargando={guardando} />

        {usuario && usuario.estatus && usuario.bloqueado ? (
          <Boton
            titulo="Desbloquear cuenta"
            variante="secundario"
            onPress={() => void aplicarEstatus(true)}
            deshabilitado={guardando}
          />
        ) : null}

        {usuario && !cuentaPropia ? (
          usuario.estatus ? (
            <Boton titulo="Desactivar usuario" variante="secundario" onPress={confirmarDesactivar} deshabilitado={guardando} />
          ) : (
            <Boton titulo="Activar usuario" variante="secundario" onPress={() => void aplicarEstatus(true)} deshabilitado={guardando} />
          )
        ) : null}

        {usuario && !cuentaPropia && !usuario.tiene_historial ? (
          <Boton titulo="Eliminar usuario" variante="peligro" onPress={confirmarEliminar} deshabilitado={guardando} />
        ) : null}

        <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} deshabilitado={guardando} />
      </View>

      {usuario && !cuentaPropia && usuario.tiene_historial ? (
        <Text style={estilos.nota}>
          Este usuario tiene citas en su historial, por eso no se puede eliminar. Si ya no trabaja en el salón,
          desactívalo.
        </Text>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: espacio.sm,
  },
  resumen: {
    backgroundColor: colores.primarioClaro,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: espacio.sm,
  },
  insignias: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: espacio.xs,
  },
  resumenTexto: {
    fontSize: tipografia.pequeno,
    color: colores.primario,
    fontWeight: "600",
  },
  fila: {
    flexDirection: "row",
    gap: espacio.md,
  },
  columna: {
    flex: 1,
  },
  seccion: {
    marginTop: espacio.sm,
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  ayuda: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
  },
  error: {
    fontSize: tipografia.mini,
    color: colores.error,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
  nota: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
    textAlign: "center",
  },
});
