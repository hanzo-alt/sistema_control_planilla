# API REST - Sistema de Control de Asistencia y Planilla

## Descripción del caso

API REST para administrar el personal de una empresa y automatizar el control
de asistencia y el cálculo de la planilla. El sistema permite:

- Gestionar departamentos, puestos y empleados.
- Registrar entradas y salidas, calculando horas trabajadas y horas extra.
- Administrar conceptos de nómina (percepciones y deducciones).
- Abrir períodos de planilla, calcularlos dentro de una transacción, cerrarlos
  y consultar reportes y colillas de pago.
- Autenticar usuarios con JWT y diferenciar los roles `ADMIN_RRHH` y `EMPLEADO`.

## Tecnologías

- **Runtime:** Node.js 22 con módulos ESM.
- **Framework:** Express 5.
- **Base de datos:** MariaDB / MySQL con `mysql2/promise`.
- **Seguridad:** JWT (`jsonwebtoken`), bcrypt, Helmet y CORS.
- **Pruebas:** Postman (formato v2.1) y Bruno.
- **Control de versiones:** Git y GitHub.

## Requisitos

- Node.js 18 o superior.
- MariaDB 10.5+ o MySQL 8+.
- Un usuario de base de datos con permisos sobre `sistema_control`.

## Instalación y ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Crear el archivo de entorno
cp .env.example .env

# 3. Generar un secreto JWT seguro y pegarlo en JWT_SECRET
openssl rand -hex 32

# 4. Crear la base de datos y cargar las semillas
mysql -h 127.0.0.1 -u staff -p < src/database/db.sql

# 5. Iniciar el servidor en modo desarrollo
npm run dev
```

La API queda disponible en:

```text
http://192.168.24.174:3001/api
```

El servidor escucha en `0.0.0.0`, por lo que también responde en
`http://localhost:3001/api` desde la misma máquina.

### Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `PORT` | No | Puerto HTTP. Por defecto `3001`. |
| `HOST` | No | Interfaz de escucha. Por defecto `0.0.0.0`. |
| `CORS_ORIGIN` | No | Origen permitido. `*` o lista separada por comas. |
| `DB_HOST` | Sí | Host de MariaDB/MySQL. |
| `DB_PORT` | Sí | Puerto de la base de datos. |
| `DB_USER` | Sí | Usuario de la base de datos. |
| `DB_PASSWORD` | Sí | Contraseña de la base de datos. |
| `DB_NAME` | Sí | Nombre de la base. Por defecto `sistema_control`. |
| `JWT_SECRET` | Sí | Secreto de firma, mínimo 32 caracteres. |
| `JWT_EXPIRES_IN` | No | Vigencia del token. Por defecto `8h`. |

> El archivo `.env` no se sube al repositorio. Solo se versiona
> `.env.example`.

## Estructura del proyecto

Arquitectura por capas: las rutas mapean endpoints y aplican middlewares, los
controladores manejan `req`/`res`, los modelos ejecutan SQL parametrizado y los
servicios contienen lógica reutilizable.

```text
sistema_control_planilla/
├── src/
│   ├── config/
│   │   ├── auth.js                   # JWT_SECRET y expiración
│   │   ├── database.js               # Pool mysql2/promise
│   │   └── tesdb.js                  # Prueba manual de conexión
│   ├── controllers/                  # HTTP: validación y respuestas
│   │   ├── asistencias.controller.js
│   │   ├── auth.controller.js
│   │   ├── conceptos-nomina.controller.js
│   │   ├── departamentos.controller.js
│   │   ├── empleados.controller.js
│   │   ├── planillas.controller.js
│   │   └── puesto.controller.js
│   ├── database/
│   │   └── db.sql                    # Esquema, semillas y usuario admin
│   ├── middlewares/
│   │   └── auth.middleware.js        # verificarToken y permitirRoles
│   ├── modelos/                      # Consultas SQL con placeholders ?
│   │   ├── asistencia.modelo.js
│   │   ├── concepto-nomina.modelo.js
│   │   ├── departamento.modelo.js
│   │   ├── empleado.modelo.js
│   │   ├── planilla.modelo.js
│   │   ├── puesto.modelo.js
│   │   └── usuario.modelo.js
│   ├── routes/                       # Endpoints bajo /api
│   │   ├── asistencias.router.js
│   │   ├── auth.router.js
│   │   ├── conceptos-nomina.route.js
│   │   ├── departamentos.route.js
│   │   ├── empleados.router.js
│   │   ├── planillas.route.js
│   │   └── puesto.route.js
│   ├── services/
│   │   └── jornada.service.js        # Cálculo de horas y horas extra
│   └── utils/
│       ├── errores.js                # Errores SQL → HTTP
│       └── validacion.js             # IDs, fechas, paginación
├── postman/
│   ├── README.md
│   └── sistema_control_planilla.postman_collection.json
├── .env.example
├── package.json
├── package-lock.json
└── server.js
```

## Seguridad y autenticación

### Usuario administrador inicial

El script `src/database/db.sql` crea una cuenta administrativa:

```text
Correo:   admin@empresa.com
Password: Admin1234!
Rol:      ADMIN_RRHH
```

La contraseña se guarda hasheada con bcrypt. Cambie estas credenciales en un
entorno real.

### Registro y login

```http
POST /api/auth/registro
Content-Type: application/json

{
  "correo": "empleado@empresa.com",
  "password": "Empleado1234!"
}
```

El registro público siempre crea usuarios con rol `EMPLEADO`. Devuelve `201`.

```http
POST /api/auth/login
Content-Type: application/json

{
  "correo": "admin@empresa.com",
  "password": "Admin1234!"
}
```

Respuesta:

```json
{
  "mensaje": "Inicio de sesión correcto.",
  "token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": "8h",
  "usuario": {
    "id": "1",
    "correo": "admin@empresa.com",
    "rol": "ADMIN_RRHH",
    "estado": "ACTIVO",
    "empleado_id": null
  }
}
```

Las rutas protegidas requieren:

```http
Authorization: Bearer <token_jwt>
```

### Roles

| Rol | Permisos |
|---|---|
| `ADMIN_RRHH` | CRUD de departamentos, puestos, empleados, asistencias, conceptos y planillas. Reportes y colillas de cualquier empleado. |
| `EMPLEADO` | Consultar su propio expediente, registrar su entrada/salida, consultar sus asistencias y su propia colilla. |

### Vincular una cuenta con un empleado

Un usuario `EMPLEADO` debe estar vinculado a un registro de `empleado` para usar
las rutas de autoservicio. El administrador lo hace con:

```http
PATCH /api/empleados/5/usuario
Authorization: Bearer <token_admin>
Content-Type: application/json

{
  "usuario_id": 2
}
```

Después de vincular la cuenta, el empleado debe iniciar sesión nuevamente para
que su JWT incluya el `empleado_id`.

### Decisiones de seguridad

- Contraseñas hasheadas con bcrypt (10 rondas); nunca se devuelven en JSON.
- JWT firmado con `JWT_SECRET` y expiración configurable.
- `401` cuando falta el token, es inválido o expiró.
- `403` cuando el rol no permite la operación o se intenta acceder a un recurso
  ajeno.
- `helmet()` agrega cabeceras HTTP de seguridad.
- CORS configurable mediante `CORS_ORIGIN`.
- Límite de cuerpo JSON de `100kb`.
- Todas las consultas usan placeholders `?`; no se concatenan valores.
- El login devuelve un mensaje genérico para no revelar si el correo existe.
- Los secretos y credenciales viven en `.env`, fuera de Git.

## Documentación de endpoints

### Resumen general

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del servidor. |
| POST | `/api/auth/registro` | Público | Crea una cuenta `EMPLEADO`. |
| POST | `/api/auth/login` | Público | Devuelve el JWT. |
| GET | `/api/auth/me` | Autenticado | Perfil del usuario del token. |
| GET | `/api/departamentos` | `ADMIN_RRHH` | Lista paginada con búsqueda. |
| GET | `/api/departamentos/:id` | `ADMIN_RRHH` | Consulta un departamento. |
| POST | `/api/departamentos` | `ADMIN_RRHH` | Crea un departamento. |
| PUT | `/api/departamentos/:id` | `ADMIN_RRHH` | Actualiza un departamento. |
| DELETE | `/api/departamentos/:id` | `ADMIN_RRHH` | Elimina si no tiene puestos. |
| GET | `/api/puestos` | `ADMIN_RRHH` | Lista paginada con filtros. |
| GET | `/api/puestos/:id` | `ADMIN_RRHH` | Consulta un puesto. |
| POST | `/api/puestos` | `ADMIN_RRHH` | Crea un puesto. |
| PUT | `/api/puestos/:id` | `ADMIN_RRHH` | Actualiza un puesto. |
| DELETE | `/api/puestos/:id` | `ADMIN_RRHH` | Elimina si no tiene empleados. |
| GET | `/api/empleados` | `ADMIN_RRHH` | Lista paginada con filtros. |
| GET | `/api/empleados/:id` | `ADMIN_RRHH` / propio | Consulta un expediente. |
| POST | `/api/empleados` | `ADMIN_RRHH` | Crea un empleado. |
| PUT | `/api/empleados/:id` | `ADMIN_RRHH` | Actualiza un empleado. |
| PATCH | `/api/empleados/:id/estado` | `ADMIN_RRHH` | Activa o desactiva. |
| PATCH | `/api/empleados/:id/usuario` | `ADMIN_RRHH` | Vincula o desvincula una cuenta. |
| DELETE | `/api/empleados/:id` | `ADMIN_RRHH` | Elimina si no tiene historial. |
| GET | `/api/asistencias` | `ADMIN_RRHH` | Lista paginada con filtros. |
| GET | `/api/asistencias/:id` | `ADMIN_RRHH` / propio | Consulta una asistencia. |
| POST | `/api/asistencias` | `ADMIN_RRHH` | Registra una asistencia completa. |
| PUT | `/api/asistencias/:id` | `ADMIN_RRHH` | Actualiza una asistencia. |
| DELETE | `/api/asistencias/:id` | `ADMIN_RRHH` | Elimina una asistencia. |
| POST | `/api/asistencias/entrada` | Autenticado | Registra la entrada actual. |
| PATCH | `/api/asistencias/:id/salida` | Autenticado / propio | Registra la salida y calcula horas. |
| GET | `/api/asistencias/mias` | Autenticado | Historial propio o de un empleado (admin). |
| GET | `/api/conceptos-nomina` | `ADMIN_RRHH` | Lista paginada de conceptos. |
| GET | `/api/conceptos-nomina/:id` | `ADMIN_RRHH` | Consulta un concepto. |
| POST | `/api/conceptos-nomina` | `ADMIN_RRHH` | Crea una percepción o deducción. |
| PUT | `/api/conceptos-nomina/:id` | `ADMIN_RRHH` | Actualiza un concepto. |
| DELETE | `/api/conceptos-nomina/:id` | `ADMIN_RRHH` | Elimina si no fue usado. |
| GET | `/api/planillas` | `ADMIN_RRHH` | Lista paginada de planillas. |
| GET | `/api/planillas/:id` | `ADMIN_RRHH` | Consulta una planilla. |
| POST | `/api/planillas` | `ADMIN_RRHH` | Abre un período `ABIERTA`. |
| POST | `/api/planillas/:id/calcular` | `ADMIN_RRHH` | Calcula la nómina en transacción. |
| PATCH | `/api/planillas/:id/cerrar` | `ADMIN_RRHH` | Cierra la planilla. |
| GET | `/api/planillas/:id/reporte` | `ADMIN_RRHH` | Reporte con totales y detalle. |
| GET | `/api/planillas/:id/colilla/:empleadoId` | `ADMIN_RRHH` / propio | Colilla de pago. |

### Paginación y filtros

Todos los listados aceptan:

```text
?page=1&limit=20
```

- `page`: entero mayor o igual a 1. Por defecto `1`.
- `limit`: entero entre 1 y 100. Por defecto `20`.
- También se aceptan los alias `pagina` y `limite`.

Respuesta estándar:

```json
{
  "total": 35,
  "pagina": 1,
  "limite": 20,
  "totalPaginas": 2,
  "empleados": []
}
```

Filtros disponibles:

| Listado | Filtros |
|---|---|
| Departamentos | `buscar` |
| Puestos | `departamento_id`, `buscar` |
| Empleados | `estado`, `puesto_id`, `departamento_id`, `buscar` |
| Asistencias | `empleado_id`, `fecha`, `fecha_desde`, `fecha_hasta` |
| Conceptos | `buscar`, `tipo`, `estado` |
| Planillas | `estado`, `buscar` |

### Formato de errores

```json
{
  "mensaje": "Datos inválidos.",
  "errores": [
    "El campo nombre es obligatorio."
  ]
}
```

| Código | Uso |
|---|---|
| `200` | Operación correcta. |
| `201` | Recurso creado. |
| `400` | Datos, filtros o identificadores inválidos. |
| `401` | Token ausente, inválido o expirado. |
| `403` | Rol sin permiso o recurso ajeno. |
| `404` | Recurso no encontrado. |
| `409` | Conflicto: duplicado, FK, planilla cerrada o nómina negativa. |
| `413` | Cuerpo JSON demasiado grande. |
| `500` | Error interno. |

### Ejemplos de cuerpos

```json
// POST /api/departamentos
{
  "nombre": "Ventas",
  "descripcion": "Área comercial"
}
```

```json
// POST /api/puestos
{
  "nombre": "Vendedor",
  "salario_base_ref": 12000,
  "departamento_id": 1
}
```

```json
// POST /api/empleados
{
  "dni": "0801199900001",
  "nombres": "Juan",
  "apellidos": "Pérez",
  "fecha_ingreso": "2026-12-01",
  "salario_base": 15000,
  "puesto_id": 1
}
```

```json
// POST /api/asistencias
{
  "empleado_id": 1,
  "hora_entrada": "2026-12-11 08:00:00",
  "hora_salida": "2026-12-11 17:30:00"
}
```

```json
// POST /api/asistencias/entrada (ADMIN_RRHH)
{
  "empleado_id": 1
}
```

El rol `EMPLEADO` no envía `empleado_id`: se obtiene de su cuenta vinculada.

```json
// POST /api/conceptos-nomina
{
  "nombre": "Bono fijo",
  "tipo": "PERCEPCION",
  "tipo_calculo": "FIJO",
  "valor": 500
}
```

```json
// POST /api/conceptos-nomina (porcentaje)
{
  "nombre": "Bonificación 5%",
  "tipo": "PERCEPCION",
  "tipo_calculo": "PORCENTAJE",
  "porcentaje": 5
}
```

```json
// POST /api/planillas
{
  "codigo_periodo": "2026-12-Q1",
  "fecha_inicio": "2026-12-01",
  "fecha_fin": "2026-12-31",
  "fecha_pago": "2026-12-31"
}
```

## Reglas de negocio

### Catálogos y empleados

- El nombre de un departamento es único.
- El nombre de un puesto es único dentro de su departamento.
- No se puede eliminar un departamento con puestos ni un puesto con empleados.
- El DNI y el `usuario_id` de un empleado son únicos.
- El salario base debe ser mayor que cero.
- Un empleado con historial (asistencias o planillas) no se elimina: se cambia
  a `INACTIVO` mediante `PATCH /api/empleados/:id/estado`.
- Un usuario solo puede estar vinculado a un empleado (`usuario_id` único).

### Asistencias

- Solo puede existir una asistencia por empleado y fecha.
- No se puede registrar una entrada si el empleado ya tiene una jornada abierta
  sin salida.
- La hora de salida no puede ser anterior a la entrada.
- La jornada ordinaria es de 8 horas; el excedente se registra como hora extra.
- Un empleado `INACTIVO` no puede registrar asistencia.
- El rol `EMPLEADO` solo puede operar sobre sus propias asistencias.

### Planillas y nómina

- Una planilla se crea en estado `ABIERTA`.
- `fecha_fin` no puede ser anterior a `fecha_inicio`.
- `fecha_pago` no puede ser anterior a `fecha_fin`.
- El `codigo_periodo` es único.
- Solo se calculan empleados `ACTIVO` y conceptos `ACTIVO`.
- Concepto `FIJO`: se aplica `valor`.
- Concepto `PORCENTAJE`: se aplica `porcentaje` sobre el salario devengado.
- Fórmula:

```text
salario_neto = salario_devengado + percepciones - deducciones
```

- Si un empleado queda con salario neto negativo, **toda la transacción se
  revierte** y la API responde `409`.
- No se puede cerrar una planilla sin detalles calculados.
- Una planilla cerrada no se puede recalcular ni modificar.
- El reporte devuelve totales, detalle por empleado y agrupación por
  departamento.
- La colilla devuelve el detalle y el desglose de movimientos del empleado.

## Transacciones y rollback

El cálculo y el cierre de planillas usan una conexión dedicada del pool:

```js
const conn = await pool.getConnection();
await conn.beginTransaction();

// Se bloquea la planilla: SELECT ... FOR UPDATE
// Se insertan detalle_planilla y movimiento_planilla
// Se actualiza planilla.total_pagado

await conn.commit();
// Si algo falla o el neto es negativo: await conn.rollback();
```

### Cómo demostrar el rollback

1. Cree una planilla `ABIERTA`.
2. Cree una deducción fija mayor que el salario, por ejemplo `999999`.
3. Ejecute `POST /api/planillas/:id/calcular`.
4. La API responde `409` con el mensaje de cálculo revertido.
5. Consulte `GET /api/planillas/:id/reporte`: debe tener `0` detalles.
6. Elimine la deducción temporal y calcule de nuevo: ahora responde `200`.

La colección Postman automatiza exactamente esta secuencia en la carpeta
`7. Planillas y transacción`.

## Pruebas con Postman

La colección de entrega está dentro del repositorio:

```text
postman/sistema_control_planilla.postman_collection.json
```

Importación:

1. Abra Postman.
2. **Import** → seleccione el archivo JSON.
3. Verifique la variable `baseUrl`:

```text
http://192.168.24.174:3001/api
```

4. Arranque el servidor con `npm run dev`.
5. Abra la colección y pulse **Run**.
6. Ejecute las carpetas en el orden mostrado.

La colección contiene **56 peticiones** y **70 aserciones**:

- `1. Autenticación` (4)
- `2. Departamentos` (6)
- `3. Puestos` (6)
- `4. Empleados y roles` (8)
- `5. Asistencias` (9)
- `6. Conceptos de nómina` (5)
- `7. Planillas y transacción` (13)
- `8. Seguridad 401/403` (3)
- `9. Limpieza` (2)

Resultado esperado del Runner:

```text
requests:   56 executed, 0 failed
assertions: 70 executed, 0 failed
```

La colección guarda automáticamente los IDs y los tokens en variables, por lo
que no hay que copiarlos a mano. El DNI, los nombres y el código de período usan
variables dinámicas para permitir ejecuciones repetidas.

> Si se ejecuta muchas veces, la base acumula empleados inactivos y planillas
> cerradas como historial. Para reiniciar el entorno de pruebas:
>
> ```bash
> mysql -h 127.0.0.1 -u staff -p < src/database/db.sql
> ```

## Pruebas con Bruno

La colección Bruno se mantiene fuera del repositorio, en:

```text
/home/hanzo/Documentos/bruno/sistema_control_planilla/
```

Se conserva como herramienta de prueba manual. La colección oficial de entrega
es la de Postman v2.1 incluida en `postman/`.

## Estado del proyecto

Implementado:

- CRUD de departamentos, puestos y empleados.
- Control de asistencias con cálculo de horas y horas extra.
- Registro, login, JWT, roles, Helmet y CORS.
- Paginación y filtros en todos los listados.
- Conceptos de nómina.
- Planillas con cálculo transaccional, rollback, cierre, reporte y colilla.
- Colección Postman v2.1 con pruebas de estado, 401, 403 y rollback.
- Documentación técnica en este README.

Pendiente para la entrega académica (documentos externos):

- Diagrama ER.
- Informe PDF de 6 a 10 páginas.
- ZIP sin `node_modules` ni `.env`.
- Video opcional.
- Bitácora de uso de IA y reparto de trabajo.
