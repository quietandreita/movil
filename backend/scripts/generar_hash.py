"""Genera el hash de una contraseña para insertarlo en la tabla usuario.

Uso (desde la carpeta backend, con el entorno virtual activo):
    python scripts/generar_hash.py
"""

from getpass import getpass

from werkzeug.security import check_password_hash, generate_password_hash


def main() -> None:
    contrasena = getpass("Contraseña: ")
    confirmacion = getpass("Confirma la contraseña: ")

    if not contrasena:
        print("La contraseña no puede estar vacía.")
        return
    if contrasena != confirmacion:
        print("Las contraseñas no coinciden.")
        return
    if len(contrasena) < 8:
        print("Usa al menos 8 caracteres.")
        return

    hash_generado = generate_password_hash(contrasena)
    assert check_password_hash(hash_generado, contrasena)
    print("\nHash para la columna usuario.contrasena:\n")
    print(hash_generado)


if __name__ == "__main__":
    main()
