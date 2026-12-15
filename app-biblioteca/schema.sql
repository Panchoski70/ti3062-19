-- Base de datos de la aplicación del caso: Biblioteca Comunitaria Los Aromos (N° de lista 19)
-- Se ejecuta en bd-19 como root de MariaDB: sudo mysql < schema.sql

CREATE DATABASE IF NOT EXISTS ti3062_19 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ti3062_19;

CREATE TABLE IF NOT EXISTS socios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  rut VARCHAR(12) NOT NULL UNIQUE,
  telefono VARCHAR(20),
  correo VARCHAR(120),
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS prestamos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  socio_id INT NOT NULL,
  titulo_libro VARCHAR(200) NOT NULL,
  fecha_prestamo DATE NOT NULL,
  fecha_devolucion DATE NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prestamo_socio FOREIGN KEY (socio_id) REFERENCES socios(id)
) ENGINE=InnoDB;

-- El usuario de la aplicación se crea aparte (ver la guía), porque su contraseña no va en el repositorio.
