"""Revisa por qué no se puede iniciar sesión con un correo. No modifica nada.

Uso (desde la carpeta backend, con el entorno virtual activo):
    python scripts/probar_login.py
"""

import sys
from getpass import getpass
from pathlib import Path

# Permite importar la carpeta "app" aunque el script esté dentro de "scripts"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from werkzeug.security import check_password_hash  # noqa: E402

from app import create_app  # noqa: E402
from app.db import transaccion  # noqa: E402


def main() -> None:
    correo = input("Correo: ").strip().lower()
    contrasena = getpass("Contraseña (no se muestra al escribir): ")

    app = create_app()
    with app.app_context():
        print(f"\nBase de datos usada: {app.config['DB_NOMBRE']} en {app.config['DB_HOST']}")
        with transaccion() as cursor:
            cursor.execute("SELECT COUNT(*) AS total FROM usuario")
            total = cursor.fetchone()["total"]
            cursor.execute(
                """
                SELECT u.correo, u.contrasena, u.estatus, u.intentos_fallidos,
                       u.bloqueado_hasta, (u.bloqueado_hasta > NOW()) AS bloqueado, r.nombre_rol
                FROM usuario u INNER JOIN rol r ON r.id_rol = u.id_rol
                WHERE u.correo = %s
                """,
                (correo,),
            )
            usuario = cursor.fetchone()

    print(f"Usuarios registrados: {total}")
    if usuario is None:
        print(f"\n[X] El correo '{correo}' NO existe en la base de datos.")
        print("    Revisa que esté bien escrito o vuelve a ejecutar los scripts de base_datos.")
        return

    print(f"\n[OK] El correo existe. Rol: {usuario['nombre_rol']}")
    print(f"     Cuenta activa: {'sí' if usuario['estatus'] else 'NO'}")
    print(f"     Intentos fallidos: {usuario['intentos_fallidos']}")
    print(f"     Bloqueada ahora: {'SÍ, hasta ' + str(usuario['bloqueado_hasta']) if usuario['bloqueado'] else 'no'}")
    print(f"     Inicio del hash guardado: {usuario['contrasena'][:20]}...")

    try:
        coincide = check_password_hash(usuario["contrasena"], contrasena)
    except Exception as error:  # noqa: BLE001
        print(f"\n[X] No se pudo comprobar la contraseña: {error}")
        return

    if coincide:
        print("\n[OK] La contraseña es correcta. El backend sí debería dejar entrar.")
    else:
        print(f"\n[X] La contraseña NO coincide (escribiste {len(contrasena)} caracteres).")


if __name__ == "__main__":
    main()
