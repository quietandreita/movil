
-- Contraseña de todas las cuentas de prueba: GeoSalon2026!

CREATE DATABASE geo_salon_app
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE geo_salon_app;

-- ---------------------------------------------------------------------
-- ROL
-- ---------------------------------------------------------------------
CREATE TABLE rol (
    id_rol      INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol  VARCHAR(50) NOT NULL,

    CONSTRAINT uq_rol_nombre UNIQUE (nombre_rol)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- USUARIO
-- intentos_fallidos y bloqueado_hasta implementan la regla de ALG-01 /
-- sección 11.1.1: bloqueo temporal de 15 minutos tras 5 intentos fallidos.
-- ---------------------------------------------------------------------
CREATE TABLE usuario (
    id_usuario         INT AUTO_INCREMENT PRIMARY KEY,
    id_rol             INT NOT NULL,
    nombre             VARCHAR(100) NOT NULL,
    apellido           VARCHAR(100) NOT NULL,
    correo             VARCHAR(100) NOT NULL,
    contrasena         VARCHAR(255) NOT NULL,
    fecha_registro     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estatus            BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fallidos  INT NOT NULL DEFAULT 0,
    bloqueado_hasta    DATETIME NULL,

    CONSTRAINT uq_usuario_correo UNIQUE (correo),
    CONSTRAINT chk_usuario_intentos CHECK (intentos_fallidos >= 0),
    CONSTRAINT fk_usuario_rol
        FOREIGN KEY (id_rol) REFERENCES rol (id_rol)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- CLIENTE
-- ---------------------------------------------------------------------
CREATE TABLE cliente (
    id_cliente     INT AUTO_INCREMENT PRIMARY KEY,
    nombre         VARCHAR(100) NOT NULL,
    telefono       VARCHAR(15) NOT NULL,
    observaciones  TEXT NULL,

    INDEX idx_cliente_nombre (nombre)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- SERVICIO
-- ---------------------------------------------------------------------
CREATE TABLE servicio (
    id_servicio  INT AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(100) NOT NULL,
    descripcion  TEXT NULL,
    precio_base  DECIMAL(10,2) NOT NULL,

    CONSTRAINT chk_servicio_precio CHECK (precio_base > 0)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- CITA
-- id_usuario = usuario que registró la cita (se toma del token, no del cliente).
-- La cancelación cambia el estado; el registro nunca se elimina.
-- ---------------------------------------------------------------------
CREATE TABLE cita (
    id_cita        INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente     INT NOT NULL,
    id_servicio    INT NOT NULL,
    id_usuario     INT NOT NULL,
    fecha          DATE NOT NULL,
    hora           TIME NOT NULL,
    estado         ENUM('Programada', 'Completada', 'Cancelada') NOT NULL DEFAULT 'Programada',
    observaciones  TEXT NULL,

    INDEX idx_cita_fecha_hora (fecha, hora),

    CONSTRAINT fk_cita_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_cita_servicio
        FOREIGN KEY (id_servicio) REFERENCES servicio (id_servicio)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_cita_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- COTIZACION
-- El total no se almacena: es la suma de los subtotales de sus detalles.
-- ---------------------------------------------------------------------
CREATE TABLE cotizacion (
    id_cotizacion  INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente     INT NOT NULL,
    fecha          DATE NOT NULL,
    estado         ENUM('Pendiente', 'Aceptada', 'Rechazada') NOT NULL DEFAULT 'Pendiente',
    observaciones  TEXT NULL,

    INDEX idx_cotizacion_fecha (fecha),

    CONSTRAINT fk_cotizacion_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- DETALLE_COTIZACION
-- ---------------------------------------------------------------------
CREATE TABLE detalle_cotizacion (
    id_detalle       INT AUTO_INCREMENT PRIMARY KEY,
    id_cotizacion    INT NOT NULL,
    id_servicio      INT NOT NULL,
    cantidad         INT NOT NULL DEFAULT 1,
    precio_unitario  DECIMAL(10,2) NOT NULL,
    subtotal         DECIMAL(10,2) NOT NULL,

    CONSTRAINT uq_detalle_cotizacion_servicio UNIQUE (id_cotizacion, id_servicio),
    CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_precio CHECK (precio_unitario > 0),
    CONSTRAINT chk_detalle_subtotal CHECK (subtotal = cantidad * precio_unitario),

    CONSTRAINT fk_detalle_cotizacion
        FOREIGN KEY (id_cotizacion) REFERENCES cotizacion (id_cotizacion)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_detalle_servicio
        FOREIGN KEY (id_servicio) REFERENCES servicio (id_servicio)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;


-- #####################################################################
-- PARTE 2. Datos iniciales de prueba
-- (antes 02_datos_iniciales.sql)
-- #####################################################################

-- =====================================================================
-- Geo Salon App - Datos iniciales de prueba (Sprints 1 a 5)
-- Ejecutar después de 01_creacion.sql
--
-- Las contraseñas están almacenadas como hash scrypt (Werkzeug).
-- Contraseña de prueba de todas las cuentas: GeoSalon2026!
-- =====================================================================

USE geo_salon_app;

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
INSERT INTO rol (id_rol, nombre_rol) VALUES
    (1, 'Propietaria'),
    (2, 'Asistente'),
    (3, 'Estilista');

-- ---------------------------------------------------------------------
-- Usuarios (uno por rol + uno inactivo para probar el rechazo)
-- ---------------------------------------------------------------------
INSERT INTO usuario (id_usuario, id_rol, nombre, apellido, correo, contrasena, estatus) VALUES
    (1, 1, 'Georgina',    'Ayala',  'propietaria@geosalon.mx',
     'scrypt:32768:8:1$GdDtMR9IsssBqdBF$ec1775f5877db807e7a88f66c8b9c16631c4354815ca0d59d047cf315c57a843b8e4fdf3478bc75c0957e8cabe1edd9405fa91ba31cb963525b7d0510fc78a39',
     TRUE),
    (2, 2, 'Daniela',  'Torres Vega',  'asistente@geosalon.mx',
     'scrypt:32768:8:1$RpQRz5Vl2aFtdJRq$c967f0f1ae3c41c301f533673eb2dc84b098b43d0016b80eb487f084e334867f163f7dc30fb9da0fd21e45b8bb94a195905c3b839ae6e9bfce339c8f77e2a129',
     TRUE),
    (3, 3, 'Sofía',    'Ramírez León', 'estilista@geosalon.mx',
     'scrypt:32768:8:1$8PwjMIgTr6yifHdW$ae7da36e9e27f0411345373600a8c3820cbda6bf5e9dc755e738294acbc872a8e31285a541b179d152f6483cd67ffdcf4f824543c2eb93c2d73ef75a0b4fb798',
     TRUE),
    (4, 2, 'Mariana',  'Cruz Soto',    'inactivo@geosalon.mx',
     'scrypt:32768:8:1$bLZUZy7kBfBwsbcD$88ad176cdfffb5a6bad5ca6cc47aface4bbe275aec77721ff55436747c81359c4988a6bb64b2bb8481f3266165e2635028d5ff1d9d1b448f9206b4430ed58cde',
     FALSE);

-- ---------------------------------------------------------------------
-- Clientes (teléfonos ficticios de 10 dígitos)
-- ---------------------------------------------------------------------
INSERT INTO cliente (id_cliente, nombre, telefono, observaciones) VALUES
    (1, 'Ana Gutiérrez Pérez',     '5512345601', 'Prefiere citas por la mañana'),
    (2, 'Beatriz Hernández Luna',  '5512345602', NULL),
    (3, 'Carmen López Díaz',       '5512345603', 'Alergia a tintes con amoniaco'),
    (4, 'Diana Morales Ortiz',     '5512345604', NULL),
    (5, 'Elena Sánchez Rivas',     '5512345605', NULL),
    (6, 'Fernanda Castillo Mora',  '5512345606', 'Clienta frecuente');

-- ---------------------------------------------------------------------
-- Servicios
-- ---------------------------------------------------------------------
INSERT INTO servicio (id_servicio, nombre, descripcion, precio_base) VALUES
    (1, 'Corte de cabello',     'Corte y estilizado',                    250.00),
    (2, 'Tinte',                'Aplicación de color completo',          850.00),
    (3, 'Peinado',              'Peinado para evento',                   400.00),
    (4, 'Manicure',             'Limpieza, limado y esmaltado de manos', 300.00),
    (5, 'Pedicure',             'Limpieza, limado y esmaltado de pies',  350.00),
    (6, 'Tratamiento capilar',  'Hidratación profunda',                  600.00),
    (7, 'Maquillaje',           'Maquillaje social',                     700.00);

-- ---------------------------------------------------------------------
-- Citas (fechas relativas al día en que se ejecuta el script,
-- para que la agenda muestre información desde el primer día)
-- ---------------------------------------------------------------------
INSERT INTO cita (id_cliente, id_servicio, id_usuario, fecha, hora, estado, observaciones) VALUES
    (1, 1, 2, CURDATE(),                        '09:00:00', 'Programada', NULL),
    (2, 4, 2, CURDATE(),                        '11:30:00', 'Programada', 'Traer diseño de referencia'),
    (3, 6, 1, CURDATE(),                        '13:00:00', 'Programada', NULL),
    (4, 2, 2, CURDATE(),                        '16:00:00', 'Cancelada',  'Motivo de cancelación: la clienta tuvo un imprevisto'),
    (5, 3, 1, CURDATE() + INTERVAL 1 DAY,       '10:00:00', 'Programada', 'Peinado para boda'),
    (6, 7, 2, CURDATE() + INTERVAL 1 DAY,       '12:00:00', 'Programada', NULL),
    (1, 5, 2, CURDATE() - INTERVAL 1 DAY,       '10:00:00', 'Completada', NULL);

-- ---------------------------------------------------------------------
-- Cotizaciones y detalles (subtotal = cantidad x precio_unitario)
-- ---------------------------------------------------------------------
INSERT INTO cotizacion (id_cotizacion, id_cliente, fecha, estado, observaciones) VALUES
    (1, 1, CURDATE() - INTERVAL 10 DAY, 'Aceptada',  NULL),
    (2, 3, CURDATE() - INTERVAL 3 DAY,  'Pendiente', 'Paquete para damas de honor'),
    (3, 2, CURDATE(),                   'Pendiente', NULL);

INSERT INTO detalle_cotizacion (id_cotizacion, id_servicio, cantidad, precio_unitario, subtotal) VALUES
    (1, 2, 1, 850.00,  850.00),
    (1, 6, 1, 600.00,  600.00),
    (2, 3, 3, 400.00, 1200.00),
    (2, 7, 3, 700.00, 2100.00),
    (3, 4, 1, 300.00,  300.00),
    (3, 5, 1, 350.00,  350.00);


-- #####################################################################
-- PARTE 3. Tablas de inventario y notificaciones (Sprint 6)
-- (antes 04_inventario.sql)
-- #####################################################################

-- =====================================================================
-- Geo Salon App - Sprint 6: Inventario y notificaciones
-- Ejecutar DESPUÉS de 01_creacion.sql y 02_datos_iniciales.sql.
--
-- Agrega las tablas de inventario a la base existente SIN tocar usuarios,
-- citas ni cotizaciones. Si se vuelve a ejecutar, reinicia solo el inventario.
-- =====================================================================

USE geo_salon_app;

DROP TABLE IF EXISTS notificacion;
DROP TABLE IF EXISTS solicitud_reposicion;
DROP TABLE IF EXISTS movimiento_inventario;
DROP TABLE IF EXISTS producto;
DROP TABLE IF EXISTS proveedor;

-- ---------------------------------------------------------------------
-- PROVEEDOR
-- ---------------------------------------------------------------------
CREATE TABLE proveedor (
    id_proveedor  INT AUTO_INCREMENT PRIMARY KEY,
    nombre        VARCHAR(100) NOT NULL,
    telefono      VARCHAR(15) NOT NULL,
    correo        VARCHAR(100) NULL,

    INDEX idx_proveedor_nombre (nombre)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- PRODUCTO
-- Un mismo nombre no puede repetirse con el mismo proveedor (ALG-08).
-- ---------------------------------------------------------------------
CREATE TABLE producto (
    id_producto   INT AUTO_INCREMENT PRIMARY KEY,
    id_proveedor  INT NOT NULL,
    nombre        VARCHAR(100) NOT NULL,
    precio        DECIMAL(10,2) NOT NULL,
    stock_actual  INT NOT NULL DEFAULT 0,
    stock_minimo  INT NOT NULL DEFAULT 5,

    INDEX idx_producto_nombre (nombre),
    CONSTRAINT uq_producto_nombre_proveedor UNIQUE (nombre, id_proveedor),
    CONSTRAINT chk_producto_precio CHECK (precio > 0),
    CONSTRAINT chk_producto_stock_actual CHECK (stock_actual >= 0),
    CONSTRAINT chk_producto_stock_minimo CHECK (stock_minimo >= 0),

    CONSTRAINT fk_producto_proveedor
        FOREIGN KEY (id_proveedor) REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- MOVIMIENTO_INVENTARIO (historial de entradas y salidas)
-- ---------------------------------------------------------------------
CREATE TABLE movimiento_inventario (
    id_movimiento    INT AUTO_INCREMENT PRIMARY KEY,
    id_producto      INT NOT NULL,
    tipo_movimiento  ENUM('Entrada', 'Salida') NOT NULL,
    cantidad         INT NOT NULL,
    fecha            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    observaciones    TEXT NULL,

    INDEX idx_movimiento_producto_fecha (id_producto, fecha),
    CONSTRAINT chk_movimiento_cantidad CHECK (cantidad > 0),

    CONSTRAINT fk_movimiento_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- SOLICITUD_REPOSICION
-- ---------------------------------------------------------------------
CREATE TABLE solicitud_reposicion (
    id_solicitud  INT AUTO_INCREMENT PRIMARY KEY,
    id_producto   INT NOT NULL,
    id_proveedor  INT NOT NULL,
    cantidad      INT NOT NULL,
    fecha         DATE NOT NULL,
    estado        ENUM('Pendiente', 'Enviada', 'Atendida') NOT NULL DEFAULT 'Pendiente',

    INDEX idx_reposicion_estado (estado),
    CONSTRAINT chk_reposicion_cantidad CHECK (cantidad > 0),

    CONSTRAINT fk_reposicion_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_reposicion_proveedor
        FOREIGN KEY (id_proveedor) REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- NOTIFICACION
-- Respecto al modelo original se agregan:
--   id_usuario     -> destinataria (la propietaria) de la alerta
--   id_producto    -> producto con inventario bajo
--   fecha_registro -> fecha en que se generó la alerta
-- id_cliente se conserva para los recordatorios de citas de etapas futuras.
-- ---------------------------------------------------------------------
CREATE TABLE notificacion (
    id_notificacion  INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente       INT NULL,
    id_usuario       INT NULL,
    id_producto      INT NULL,
    tipo             ENUM('Recordatorio', 'Promocion', 'Aviso') NOT NULL,
    mensaje          TEXT NOT NULL,
    fecha_registro   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_envio      DATETIME NULL,
    estado           ENUM('Pendiente', 'Enviada', 'Fallida') NOT NULL DEFAULT 'Pendiente',

    INDEX idx_notificacion_fecha (fecha_registro),

    CONSTRAINT fk_notificacion_cliente
        FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    CONSTRAINT fk_notificacion_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    CONSTRAINT fk_notificacion_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE = InnoDB;


-- #####################################################################
-- PARTE 4. Datos de prueba de inventario
-- (antes 05_datos_inventario.sql)
-- #####################################################################

-- =====================================================================
-- Geo Salon App - Sprint 6: datos de prueba de inventario
-- Ejecutar después de 04_inventario.sql
-- =====================================================================

USE geo_salon_app;

-- ---------------------------------------------------------------------
-- Proveedores (datos ficticios)
-- ---------------------------------------------------------------------
INSERT INTO proveedor (id_proveedor, nombre, telefono, correo) VALUES
    (1, 'Distribuidora Belleza Total',  '5523456701', 'ventas@bellezatotal.example'),
    (2, 'Cosméticos del Centro',        '5523456702', 'pedidos@cosmeticoscentro.example'),
    (3, 'Insumos Profesionales GS',     '5523456703', NULL);

-- ---------------------------------------------------------------------
-- Productos: dos de ellos ya están en su stock mínimo o por debajo
-- ---------------------------------------------------------------------
INSERT INTO producto (id_producto, id_proveedor, nombre, precio, stock_actual, stock_minimo) VALUES
    (1, 1, 'Shampoo hidratante 1 L',        185.00, 12, 5),
    (2, 1, 'Acondicionador reparador 1 L',  175.00,  9, 5),
    (3, 2, 'Tinte permanente rubio claro',  120.00,  4, 6),
    (4, 2, 'Esmalte rojo clásico',           65.00, 20, 8),
    (5, 3, 'Tratamiento de keratina',       450.00,  3, 3),
    (6, 3, 'Acetona 500 ml',                 55.00, 15, 5);

-- ---------------------------------------------------------------------
-- Historial: inventario inicial y algunas salidas
-- ---------------------------------------------------------------------
INSERT INTO movimiento_inventario (id_producto, tipo_movimiento, cantidad, fecha, observaciones) VALUES
    (1, 'Entrada', 12, NOW() - INTERVAL 7 DAY, 'Stock inicial'),
    (2, 'Entrada',  9, NOW() - INTERVAL 7 DAY, 'Stock inicial'),
    (3, 'Entrada', 10, NOW() - INTERVAL 7 DAY, 'Stock inicial'),
    (3, 'Salida',   6, NOW() - INTERVAL 1 DAY, 'Uso en servicios de tinte'),
    (4, 'Entrada', 20, NOW() - INTERVAL 7 DAY, 'Stock inicial'),
    (5, 'Entrada',  5, NOW() - INTERVAL 7 DAY, 'Stock inicial'),
    (5, 'Salida',   2, NOW() - INTERVAL 1 DAY, 'Uso en tratamientos'),
    (6, 'Entrada', 15, NOW() - INTERVAL 7 DAY, 'Stock inicial');

-- ---------------------------------------------------------------------
-- Alertas de inventario bajo para la propietaria (id_usuario = 1)
-- ---------------------------------------------------------------------
INSERT INTO notificacion (id_usuario, id_producto, tipo, mensaje, fecha_registro, fecha_envio, estado) VALUES
    (1, 3, 'Aviso',
     'Inventario bajo: Tinte permanente rubio claro. Stock actual 4, stock mínimo 6. Se recomienda generar una solicitud de reposición.',
     NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'Enviada'),
    (1, 5, 'Aviso',
     'Inventario bajo: Tratamiento de keratina. Stock actual 3, stock mínimo 3. Se recomienda generar una solicitud de reposición.',
     NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'Enviada');

-- ---------------------------------------------------------------------
-- Una solicitud de reposición pendiente
-- ---------------------------------------------------------------------
INSERT INTO solicitud_reposicion (id_producto, id_proveedor, cantidad, fecha, estado) VALUES
    (5, 3, 5, CURDATE(), 'Pendiente');

USE geo_salon_app;

INSERT INTO usuario (id_usuario, id_rol, nombre, apellido, correo, contrasena, estatus) VALUES
    (5, 3, 'Valeria', 'Núñez Paredes', 'estilista2@geosalon.mx',
     'scrypt:32768:8:1$Hpe54bxjBceln9WV$4f9f795a824ca41480700c83b2aecc15da439849f96c031679e9ddf6ee8a446d778552c5aa8465d909b4ca28e9fd521e2b940428a7653c3af12fa5b6f582ca0a',
     TRUE);

ALTER TABLE cita
    ADD COLUMN id_estilista INT NULL AFTER id_usuario;

-- Las citas existentes se asignan a la primera estilista (Sofía);
-- dos citas de prueba pasan a Valeria para poder probar la agenda por estilista.
UPDATE cita SET id_estilista = 3;
UPDATE cita SET id_estilista = 5 WHERE id_cita IN (2, 6);

ALTER TABLE cita
    MODIFY COLUMN id_estilista INT NOT NULL,
    ADD INDEX idx_cita_estilista_fecha_hora (id_estilista, fecha, hora),
    ADD CONSTRAINT fk_cita_estilista
        FOREIGN KEY (id_estilista) REFERENCES usuario (id_usuario)
        ON UPDATE CASCADE
        ON DELETE RESTRICT;



CREATE USER IF NOT EXISTS 'geo_salon_api'@'localhost' IDENTIFIED BY 'Contrase123_';
CREATE USER IF NOT EXISTS 'geo_salon_api'@'127.0.0.1' IDENTIFIED BY 'Contrase123_';

GRANT SELECT, INSERT, UPDATE, DELETE ON geo_salon_app.* TO 'geo_salon_api'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON geo_salon_app.* TO 'geo_salon_api'@'127.0.0.1';

FLUSH PRIVILEGES;



-- Avisos a clientas (confirmación y recordatorio de cita)

USE geo_salon_app;

ALTER TABLE notificacion
    MODIFY COLUMN tipo ENUM('Recordatorio', 'Promocion', 'Aviso', 'Confirmacion') NOT NULL,
    ADD COLUMN id_cita    INT      NULL AFTER id_producto,
    ADD COLUMN fecha_cita DATETIME NULL AFTER id_cita,
    ADD INDEX idx_notificacion_cita (id_cita, tipo, fecha_cita),
    ADD CONSTRAINT fk_notificacion_cita
        FOREIGN KEY (id_cita) REFERENCES cita (id_cita)
        ON UPDATE CASCADE
        ON DELETE SET NULL;


-- Pedido de reposición al proveedor por WhatsApp
-- Nombre de la persona con quien se habla en cada proveedor (opcional)
ALTER TABLE proveedor
    ADD COLUMN contacto VARCHAR(100) NULL AFTER nombre;

INSERT INTO proveedor (nombre, contacto, telefono)
VALUES ('Prueba', 'Fernanda', '3512811707');
