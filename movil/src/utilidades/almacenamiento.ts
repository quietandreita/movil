import * as SecureStore from "expo-secure-store";


// El token se guarda cifrado en el dispositivo (Keychain en iOS, Keystore en Android).
const CLAVE_TOKEN = "geo_salon_token";


// Guarda el token de sesión en el dispositivo
export async function guardarToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(CLAVE_TOKEN, token);
}


// Obtiene el token de sesión guardado
export async function obtenerToken(): Promise<string | null> {
  return SecureStore.getItemAsync(CLAVE_TOKEN);
}


// Elimina el token de sesión guardado
export async function eliminarToken(): Promise<void> {
  await SecureStore.deleteItemAsync(CLAVE_TOKEN);
}