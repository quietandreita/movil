import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import * as authApi from "@/api/auth";
import { establecerToken, registrarManejadorSesionInvalida } from "@/api/cliente";
import type { Modulo, Usuario } from "@/tipos/auth";
import { eliminarToken, guardarToken, obtenerToken } from "@/utilidades/almacenamiento";


// Define los datos y funciones disponibles en el contexto de autenticación
interface ValorAuth {
  usuario: Usuario | null;
  /** true mientras se revisa si había una sesión guardada al abrir la app */
  restaurando: boolean;
  /** Mensaje para el Login cuando la sesión terminó sin que el usuario la cerrara */
  avisoSesion: string | null;
  iniciarSesion: (correo: string, contrasena: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
  tieneModulo: (modulo: Modulo) => boolean;
  limpiarAviso: () => void;
}


const AuthContext = createContext<ValorAuth | undefined>(undefined);


// Administra la sesión y los datos del usuario autenticado
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [restaurando, setRestaurando] = useState(true);
  const [avisoSesion, setAvisoSesion] = useState<string | null>(null);

  // Elimina la sesión almacenada en el dispositivo
  const limpiarSesionLocal = useCallback(async () => {
    establecerToken(null);
    setUsuario(null);
    await eliminarToken().catch(() => undefined);
  }, []);

  // El servidor rechazó la sesión (expirada por inactividad, cerrada o cuenta inactiva)
  useEffect(() => {
    registrarManejadorSesionInvalida((mensaje) => {
      setAvisoSesion(mensaje);
      void limpiarSesionLocal();
    });
    return () => registrarManejadorSesionInvalida(null);
  }, [limpiarSesionLocal]);

  // Al abrir la app: si hay un token guardado, se valida con el servidor
  useEffect(() => {
    let activo = true;

    (async () => {
      try {
        const token = await obtenerToken();
        if (!token) {
          return;
        }
        establecerToken(token);
        const usuarioActual = await authApi.obtenerUsuarioActual();
        if (activo) {
          setUsuario(usuarioActual);
        }
      } catch {
        // Token vencido o servidor sin conexión: se pide iniciar sesión otra vez
        establecerToken(null);
        await eliminarToken().catch(() => undefined);
      } finally {
        if (activo) {
          setRestaurando(false);
        }
      }
    })();

    return () => {
      activo = false;
    };
  }, []);

  // Inicia sesión y guarda el token recibido
  const iniciarSesion = useCallback(async (correo: string, contrasena: string) => {
    const sesion = await authApi.iniciarSesion(correo, contrasena);
    establecerToken(sesion.token);
    await guardarToken(sesion.token);
    setAvisoSesion(null);
    setUsuario(sesion.usuario);
  }, []);

  // Cierra la sesión y elimina los datos almacenados
  const cerrarSesion = useCallback(async () => {
    try {
      await authApi.cerrarSesion();
    } catch {
      // Aunque el servidor no responda, la sesión se elimina del dispositivo
    } finally {
      await limpiarSesionLocal();
    }
  }, [limpiarSesionLocal]);

  // Comprueba si el usuario tiene acceso a un módulo
  const tieneModulo = useCallback(
    (modulo: Modulo) => usuario?.modulos.includes(modulo) ?? false,
    [usuario],
  );

  // Elimina el aviso relacionado con la sesión
  const limpiarAviso = useCallback(() => setAvisoSesion(null), []);

  // Agrupa los datos y funciones del contexto
  const valor = useMemo<ValorAuth>(
    () => ({
      usuario,
      restaurando,
      avisoSesion,
      iniciarSesion,
      cerrarSesion,
      tieneModulo,
      limpiarAviso,
    }),
    [usuario, restaurando, avisoSesion, iniciarSesion, cerrarSesion, tieneModulo, limpiarAviso],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}


// Permite acceder al contexto de autenticación
export function useAuth(): ValorAuth {
  const contexto = useContext(AuthContext);
  if (!contexto) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }
  return contexto;
}