# Colección Postman - Sistema Control Planilla

Colección completa de la API en formato **Postman v2.1**, con autenticación JWT,
roles y pruebas de rollback.

## Importar

1. Abre Postman.
2. **Import** → selecciona el archivo:

```text
postman/sistema_control_planilla.postman_collection.json
```

3. Verifica la variable de colección `baseUrl`:

```text
http://192.168.24.174:3001/api
```

4. Arranca el servidor con `npm run dev`.

## Ejecutar con el Runner

1. Abre la colección y pulsa **Run**.
2. Ejecuta las carpetas **en este orden**:

```text
1. Autenticación
2. Departamentos
3. Puestos
4. Empleados y roles
5. Asistencias
6. Conceptos de nómina
7. Planillas y transacción
8. Seguridad 401/403
9. Limpieza
```

El orden es importante: el login del administrador llena `{{token}}`, el
registro crea el usuario empleado, la vinculación habilita su autoservicio y la
planilla se calcula antes de la limpieza.

## Credenciales

El administrador inicial viene en `src/database/db.sql`:

```text
Correo:   admin@empresa.com
Password: Admin1234!
```

La colección usa las variables `adminCorreo` y `adminPassword`. El usuario
empleado se registra automáticamente con un correo dinámico.

## Variables automáticas

| Variable | Se llena en |
|---|---|
| `token` | Login administrador |
| `empleadoToken` | Login empleado |
| `empleadoCorreo`, `empleadoPassword` | Pre-request del registro |
| `empleadoUsuarioId` | Registro |
| `departamentoId` | Crear departamento |
| `puestoId` | Crear puesto |
| `empleadoId` | Crear empleado |
| `asistenciaId` | Crear asistencia / registrar entrada |
| `conceptoId` | Crear concepto |
| `conceptoRollbackId` | Crear deducción temporal |
| `planillaId` | Crear planilla |

No hay que copiar IDs ni tokens a mano.

## Cobertura

- **56 peticiones** y **70 aserciones**.
- CRUD de departamentos, puestos y empleados.
- Asistencias: CRUD, entrada, salida e historial propio.
- Conceptos de nómina: CRUD.
- Planillas: crear, calcular, rollback, recalcular, reporte, colilla, cerrar y
  validar planilla cerrada.
- Seguridad: `401` sin token y `403` por rol/recurso ajeno.
- Limpieza: elimina la asistencia y desactiva el empleado de prueba.

Resultado esperado:

```text
requests:   56 executed, 0 failed
assertions: 70 executed, 0 failed
```

## Rollback incluido

La carpeta `7. Planillas y transacción` hace esta secuencia:

1. Crea una planilla.
2. Crea una deducción fija de `999999`.
3. Calcula: la API responde `409` porque el neto sería negativo.
4. Consulta el reporte: debe tener `0` detalles (rollback correcto).
5. Elimina la deducción temporal.
6. Calcula de nuevo: responde `200`.
7. Genera reporte y colilla.
8. Cierra la planilla.
9. Intenta recalcular: responde `409`.

## Notas

- No edites la autenticación a mano: las peticiones de login usan `No Auth`.
- Las peticiones protegidas heredan el bearer `{{token}}` de la colección.
- Las peticiones del rol empleado usan `{{empleadoToken}}`.
- Si repites la ejecución, los datos usan `{{$timestamp}}` para no chocar.
- Para reiniciar la base de pruebas:

```bash
mysql -h 127.0.0.1 -u staff -p < src/database/db.sql
```
