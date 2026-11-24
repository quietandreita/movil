import * as SecureStore from "expo-secure-store";

// El token se guarda cifrado en el dispositivo (Keychain en iOS, Keystore en Android).
const CLAVE_TOKEN = "geo_salon_token";

export async function guardarToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(CLAVE_TOKEN, token);
}

export async function obtenerToken(): Promise<string | null> {
  return SecureStore.getItemAsync(CLAVE_TOKEN);
}

export async function eliminarToken(): Promise<void> {
  await SecureStore.deleteItemAsync(CLAVE_TOKEN);
}
