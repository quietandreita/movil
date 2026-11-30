// Las variables EXPO_PUBLIC_* se leen de movil/.env al iniciar Expo.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export const TIEMPO_ESPERA_MS = 15000;
