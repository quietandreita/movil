# Geo Salon App
## Funciones

- **Iniciar sesión** con correo y contraseña.
- **Citas:** registrar, cambiar y cancelar citas, y elegir qué estilista atiende.
- **Agenda:** ver las citas de cada día y marcar las que ya se realizaron.
- **Cotizaciones:** calcular el costo de uno o varios servicios y consultar las anteriores.
- **Inventario:** registrar productos, anotar entradas y salidas, y pedir más producto al proveedor.
- **Alertas:** la dueña recibe un aviso cuando un producto se está acabando.

## Requisitos

- Node.js 22
- Python 3.12 o más reciente
- MySQL 8
- Una cuenta gratuita de Expo
- La app **Expo Go** en tu celular
- Que el celular y la computadora estén en la **misma red Wi-Fi**

## Partes del proyecto

- `base_datos`: archivos para crear la base de datos.
- `backend`: el programa que guarda y entrega la información.
- `movil`: la aplicación del celular.

## Archivos del backend

Cada módulo tiene un solo archivo dentro de `backend/app`, con sus rutas, sus reglas y sus consultas a la base de datos:

- `auth.py`: iniciar y cerrar sesión.
- `catalogos.py`: listas de clientas, servicios y estilistas.
- `citas.py`: registrar, cambiar, cancelar y completar citas.
- `agenda.py`: citas de un día.
- `cotizaciones.py`: crear, cambiar y consultar cotizaciones.
- `inventario.py`: productos, entradas, salidas y pedidos al proveedor.
- `notificaciones.py`: avisos de producto por acabarse.
- `seguridad.py`: permisos de cada usuario, contraseñas y sesiones.
- `comunes.py`: mensajes de error y revisión de datos que usan todos.
- `__init__.py`, `config.py` y `db.py`: arranque, configuración y conexión con MySQL.

## Instalación

### 1. Base de datos

Ejecuta en MySQL los archivos `.sql` de la carpeta `base_datos`, en orden del `01` al `06`.

### 2. Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
copy .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```

Abre el archivo `backend\.env` y llena dos datos:

- `DB_CONTRASENA`: la contraseña que pusiste en el archivo.
- `JWT_SECRETO`: el texto largo que apareció con el último comando.

### 3. Aplicación del celular

Si vas a crear el proyecto desde cero, usa la versión 57 de Expo:

```powershell
npx create-expo-app@latest movil --template default@sdk-57
```

Después borra las carpetas de ejemplo (`app`, `components`, `constants`, `hooks`, `scripts` y `src`) y copia en su lugar las carpetas `app` y `src` y los archivos `app.json`, `tsconfig.json` y `.env.example` de este proyecto.

Instala lo que necesita la app:

```powershell
cd movil
npx expo install expo-secure-store expo-status-bar react-native-safe-area-context @react-native-community/datetimepicker
```

Busca la dirección IP de tu computadora con `ipconfig`, en la línea "Dirección IPv4", y guárdala así (cambia `TU_IP` por tu dirección):

```powershell
Set-Content -Path .env -Value "EXPO_PUBLIC_API_URL=http://TU_IP:5000/api" -Encoding ascii
```

## Uso

Abre **dos ventanas** de PowerShell.

**Ventana 1: backend**

```powershell
cd geo-salon\backend
.\venv\Scripts\Activate.ps1
python run.py
```

Para comprobar que funciona, abre `http://TU_IP:5000/api/salud` en el navegador del celular. Debe decir `"conectada"`.

**Ventana 2: aplicación**

```powershell
cd geo-salon\movil
npx expo start -c
```

Abre Expo Go en el celular, entra con tu cuenta de Expo y escanea el código QR.

## Cuentas para probar

Todas usan la contraseña: **GeoSalon2026!**

- `propietaria@geosalon.mx`: la dueña, puede usar todo.
- `asistente@geosalon.mx`: la asistente.
- `estilista@geosalon.mx`: estilista Sofía.
- `estilista2@geosalon.mx`: estilista Valeria.
- `inactivo@geosalon.mx`: cuenta desactivada, sirve para probar que no deja entrar.

## Permisos por usuario

- **Dueña:** citas, agenda, cotizaciones, inventario y alertas.
- **Asistente:** citas, agenda, cotizaciones e inventario.
- **Estilista:** solo ve su propia agenda y marca sus citas como realizadas.

## Reglas

- No se pueden hacer citas en días u horas que ya pasaron.
- Una estilista no puede tener dos citas a la misma hora.
- Las citas canceladas no se borran; solo cambian a "Cancelada".
- El total de las cotizaciones lo calcula el sistema con los precios guardados.
- No se puede sacar más producto del que hay.
- Si alguien se equivoca de contraseña 5 veces, la cuenta se bloquea 15 minutos.
- Después de 30 minutos sin usar la app, hay que volver a iniciar sesión.
