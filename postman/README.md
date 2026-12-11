# Colección Postman - Sistema Control Planilla

Colección completa de la API en formato **Postman v2.1**, sin JWT.

## Importar

1. Abre Postman.
2. **Import** → selecciona el archivo:

```
postman/sistema_control_planilla.postman_collection.json
```

3. Verifica la variable de colección `baseUrl`:

```
http://192.168.24.174:3001/api
```

## Ejecutar con el Runner

1. Arranca el servidor con `npm run dev`.
2. En Postman, abre la colección y pulsa **Run**.
3. Ejecuta las carpetas en este orden:

```
1. Departamentos
2. Puestos
3. Empleados
4. Asistencias
5. Limpieza
```

Las peticiones `POST` guardan automáticamente los ids en las variables
`departamentoId`, `puestoId`, `empleadoId` y `asistenciaId`, por lo que
los `GET`, `PUT` y `DELETE` usan esos valores sin que los cambies a mano.

## Tests

Cada petición tiene un test de código de estado. Si ejecutas la colección
completa en orden y la base tiene los datos semilla, el Runner debe terminar
al 100 %.

## Notas

- No configures autenticación: todavía no hay JWT.
- Las fechas usan `YYYY-MM-DD` y las de entrada/salida `YYYY-MM-DD HH:mm:ss`.
- La limpieza elimina la asistencia y el empleado creados por la propia colección.
- Si repites la ejecución, los nombres y DNI usan la variable dinámica
  `{{$timestamp}}`, así que no chocan con los de la corrida anterior.
