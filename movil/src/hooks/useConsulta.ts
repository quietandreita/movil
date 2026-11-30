import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { mensajeDeError } from "@/api/cliente";


/**
 * Ejecuta una consulta a la API al mostrar la pantalla, cuando cambian sus
 * dependencias y al regresar a ella (así los datos siempre están actualizados).
 */

// Administra una consulta y su estado de carga y error
export function useConsulta<T>(consulta: () => Promise<T>, dependencias: unknown[]) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  // Ejecuta nuevamente la consulta al mostrar la pantalla
  useFocusEffect(
    useCallback(() => {
      let activo = true;
      setCargando(true);
      setError(null);

      consulta()
        .then((resultado) => {
          if (activo) {
            setDatos(resultado);
          }
        })
        .catch((causa: unknown) => {
          if (activo) {
            setError(mensajeDeError(causa));
          }
        })
        .finally(() => {
          if (activo) {
            setCargando(false);
          }
        });

      return () => {
        activo = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...dependencias, version]),
  );

  // Permite ejecutar nuevamente la consulta
  const recargar = useCallback(() => setVersion((actual) => actual + 1), []);

  return { datos, cargando, error, recargar };
}