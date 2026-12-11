# Bitácora del proyecto - Sistema de Control de Planilla

## Datos generales

- **Proyecto:** API REST de Control de Asistencia y Planilla
- **Repositorio:** github.com/hanzo-alt/sistema_control_planilla
- **Commit final (entrega):** `942d47c876687e92028e4dcaab068761b64021e7`
- **Rama de entrega:** `main` (merge fast-forward desde `usuario`)

## Integrantes del equipo

Aunque el repositorio muestra contribuciones de más de una persona, el desarrollo final, la integración y la entrega quedaron a cargo de un solo integrante:

| Integrante | Rol en el proyecto | Participación |
|---|---|---|
| hanzo-alt | Desarrollo principal, integración y entrega | Desde el inicio hasta el commit final |
| Victor Eduardo Barrientos Lopez | Desarrollo inicial de catálogos | Modelos, controladores y rutas de departamentos y puestos |

> Nota: el nombre de usuario asociado al commit `942d47c` es `hanzo-alt` (correo `robel.salgado@protom.me`). El commit `ec4388f` fue realizado por **Victor Eduardo Barrientos Lopez** y corresponde al desarrollo inicial de departamentos y puestos.

## Cronología de sesiones y commits

| Fecha | Autor | Commit | Descripción |
|---|---|---|---|
| 2026-11-20 | hanzo-alt | `71372cf` | Inicio del proyecto |
| 2026-11-20 | hanzo-alt | `6e94ba0` | Se agregó el script de la base de datos |
| 2026-11-20 | hanzo-alt | `361a9c6` | Se agregó documentación inicial |
| 2026-11-22 | hanzo-alt | `9b490e9` | Se quitó creación de usuario desde el script |
| 2026-11-23 | hanzo-alt | `c1fe7bf` | Se agregó configuración de dependencias y entorno |
| 2026-11-23 | hanzo-alt | `1ce409d` | Se agregó conexión a MySQL con `mysql2` |
| 2026-11-23 | hanzo-alt | `3a6d27a` | Se reorganizó script de base de datos en `src/database` |
| 2026-11-23 | hanzo-alt | `d520df0` | Se agregaron modelos de empleado y asistencia |
| 2026-11-23 | hanzo-alt | `c851513` | Se agregó servicio de cálculo de jornada y horas extra |
| 2026-11-23 | hanzo-alt | `539cfd8` | Se agregaron utilidades de validación y errores |
| 2026-11-23 | hanzo-alt | `3a5ac4c` | Se agregaron controladores de empleados y asistencias |
| 2026-11-23 | hanzo-alt | `3e9d1cc` | Se agregaron routers de empleados y asistencias |
| 2026-11-23 | hanzo-alt | `76c95bb` | Se configuró servidor Express con las rutas API |
| 2026-11-23 | hanzo-alt | `2191f75` | Se corrigió la estructura de carpetas en el README |
| 2026-11-23 | **Victor Eduardo Barrientos Lopez** | **`ec4388f`** | **Se agregaron modelos, controladores y rutas de departamentos y puestos** |
| 2026-11-28 | hanzo-alt | `0946cd1` | Se corrigieron rutas de routers, controllers y archivo index |
| 2026-12-11 | hanzo-alt | `a29f902` | Servidor escucha en `0.0.0.0` para acceso por red (`192.168.24.174`) |
| 2026-12-11 | hanzo-alt | `a64312d` | Se agregó colección Postman v2.1 sin JWT |
| 2026-12-11 | hanzo-alt | `3562fdb` | Autenticación JWT, roles, paginación y nómina transaccional |
| 2026-12-11 | hanzo-alt | `fe691e3` | Documentación: instalación, endpoints, roles y reglas de negocio |
| 2026-12-11 | hanzo-alt | `942d47c` | Colección Postman v2.1 con JWT y rollback |

## Resumen de trabajo por persona

### hanzo-alt (desarrollo principal y entrega)
- Configuración inicial del proyecto, dependencias y entorno.
- Conexión a MySQL/MariaDB con `mysql2/promise` y esquema de base de datos.
- Modelos y controladores de empleados y asistencias.
- Rutas API y servidor Express.
- Cálculo de jornada y horas extra.
- Utilidades de validación y errores.
- Autenticación con JWT (8 h), bcrypt (10 rondas), roles `ADMIN_RRHH` y `EMPLEADO`.
- Middleware de autorización (`verificarToken`, `permitirRoles`).
- Paginación estándar (`page`/`limit`, máximo 100) en todos los listados.
- Conceptos de nómina y planillas con cálculo transaccional, rollback, cierre, reporte y colilla.
- Vinculación de cuenta de usuario con empleado (`PATCH /api/empleados/:id/usuario`).
- Helmet y CORS.
- Regeneración de la colección Postman: 9 carpetas, 56 peticiones, 70 aserciones.
- Pruebas con Newman: 56/56 peticiones, 70/70 aserciones, exit 0.
- Documentación técnica (`README.md` y `postman/README.md`).
- Merge de `usuario` a `main` y push a GitHub.

### Victor Eduardo Barrientos Lopez (trabajo inicial en catálogos)
- Modelos, controladores y rutas de departamentos y puestos (`ec4388f`, 2026-11-23).

## Reglas y decisiones técnicas documentadas

- JWT de 8 h, bcrypt con 10 rondas, roles `ADMIN_RRHH` / `EMPLEADO`.
- Registro público crea solo usuarios `EMPLEADO`; administrador inicial en `db.sql`.
- Paginación estándar `page`/`limit`, máximo 100.
- Planilla calculada en transacción; si un empleado queda con neto negativo se hace rollback completo.
- Planilla cerrada no se puede recalcular; cerrar exige detalles calculados.
- BaseUrl: `http://192.168.24.174:3001/api`.
- Consultas preparadas con `?`, ESM y `mysql2/promise`.
- `.env` ignorado por Git; `.env.example` versionado.

## Estado de la entrega

- Rama `main` y `usuario` subidas a GitHub (commit `942d47c`).
- Colección Postman v2.1 dentro del repositorio (`postman/sistema_control_planilla.postman_collection.json`).
- Colección Bruno fuera del proyecto (`~/Documentos/bruno/sistema_control_planilla/`).
- Base de datos restaurada a estado de semillas; servidor de prueba detenido.
- Árbol de trabajo limpio.
