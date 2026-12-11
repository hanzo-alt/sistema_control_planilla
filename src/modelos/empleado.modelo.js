import pool from '../config/database.js';

/**
 * Campos que se devuelven en todas las consultas de empleado.
 * Incluye el puesto, el departamento y el usuario asociado.
 */
const CAMPOS_EMPLEADO = `
    e.id,
    e.dni,
    e.nombres,
    e.apellidos,
    e.fecha_ingreso,
    e.salario_base,
    e.estado,
    e.puesto_id,
    p.nombre AS puesto,
    p.departamento_id,
    d.nombre AS departamento,
    e.usuario_id,
    u.correo AS usuario_correo,
    e.created_at,
    e.updated_at
`;

const DESDE_EMPLEADO = `
    FROM empleado e
    INNER JOIN puesto p ON p.id = e.puesto_id
    INNER JOIN departamento d ON d.id = p.departamento_id
    LEFT JOIN usuario u ON u.id = e.usuario_id
`;

const SELECT_EMPLEADO = `SELECT ${CAMPOS_EMPLEADO} ${DESDE_EMPLEADO}`;

/**
 * Lista empleados con filtros opcionales y paginación.
 * Los filtros se agregan con marcadores ? (RNF-04).
 * Devuelve { datos, total } para que el controlador pueda paginar.
 */
export async function listarEmpleados({
    estado,
    puestoId,
    departamentoId,
    buscar,
    limite = 20,
    offset = 0
} = {}) {
    const condiciones = [];
    const valores = [];

    if (estado) {
        condiciones.push('e.estado = ?');
        valores.push(estado);
    }

    if (puestoId) {
        condiciones.push('e.puesto_id = ?');
        valores.push(puestoId);
    }

    if (departamentoId) {
        condiciones.push('p.departamento_id = ?');
        valores.push(departamentoId);
    }

    if (buscar) {
        condiciones.push("(e.dni LIKE ? OR CONCAT(e.nombres, ' ', e.apellidos) LIKE ?)");
        const patron = `%${buscar}%`;
        valores.push(patron, patron);
    }

    const where = condiciones.length > 0
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const [conteo] = await pool.execute(
        `SELECT COUNT(*) AS total ${DESDE_EMPLEADO} ${where}`,
        valores
    );

    const [filas] = await pool.execute(
        `${SELECT_EMPLEADO}
         ${where}
         ORDER BY e.id ASC
         LIMIT ? OFFSET ?`,
        [...valores, limite, offset]
    );

    return {
        datos: filas,
        total: Number(conteo[0].total)
    };
}

/**
 * Obtiene un empleado por id.
 * Devuelve undefined si no existe.
 */
export async function obtenerEmpleadoPorId(id) {
    const [filas] = await pool.execute(
        `${SELECT_EMPLEADO} WHERE e.id = ? LIMIT 1`,
        [id]
    );

    return filas[0];
}

/**
 * Obtiene el empleado vinculado a una cuenta de usuario.
 * Se usa para las rutas de autoservicio del rol EMPLEADO.
 */
export async function obtenerEmpleadoPorUsuarioId(usuarioId) {
    const [filas] = await pool.execute(
        `${SELECT_EMPLEADO} WHERE e.usuario_id = ? LIMIT 1`,
        [usuarioId]
    );

    return filas[0] ?? null;
}

/**
 * Inserta un empleado. El id lo genera AUTO_INCREMENT.
 * Devuelve el id creado.
 */
export async function crearEmpleado(datos) {
    const [resultado] = await pool.execute(
        `INSERT INTO empleado
            (dni, nombres, apellidos, fecha_ingreso, salario_base, estado, puesto_id, usuario_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            datos.dni,
            datos.nombres,
            datos.apellidos,
            datos.fechaIngreso,
            datos.salarioBase,
            datos.estado,
            datos.puestoId,
            datos.usuarioId
        ]
    );

    return String(resultado.insertId);
}

/**
 * Actualiza solo los campos recibidos.
 * Los nombres de columna son fijos; los valores van con ?.
 * Devuelve el número de filas afectadas.
 */
export async function actualizarEmpleado(id, datos) {
    const asignaciones = [];
    const valores = [];

    if (datos.dni !== undefined) {
        asignaciones.push('dni = ?');
        valores.push(datos.dni);
    }

    if (datos.nombres !== undefined) {
        asignaciones.push('nombres = ?');
        valores.push(datos.nombres);
    }

    if (datos.apellidos !== undefined) {
        asignaciones.push('apellidos = ?');
        valores.push(datos.apellidos);
    }

    if (datos.fechaIngreso !== undefined) {
        asignaciones.push('fecha_ingreso = ?');
        valores.push(datos.fechaIngreso);
    }

    if (datos.salarioBase !== undefined) {
        asignaciones.push('salario_base = ?');
        valores.push(datos.salarioBase);
    }

    if (datos.estado !== undefined) {
        asignaciones.push('estado = ?');
        valores.push(datos.estado);
    }

    if (datos.puestoId !== undefined) {
        asignaciones.push('puesto_id = ?');
        valores.push(datos.puestoId);
    }

    if (datos.usuarioId !== undefined) {
        asignaciones.push('usuario_id = ?');
        valores.push(datos.usuarioId);
    }

    if (asignaciones.length === 0) return 0;

    valores.push(id);

    const [resultado] = await pool.execute(
        `UPDATE empleado SET ${asignaciones.join(', ')} WHERE id = ?`,
        valores
    );

    return resultado.affectedRows;
}

/**
 * Elimina un empleado.
 * Si tiene asistencias o planillas asociadas, la FK lo impide.
 */
export async function eliminarEmpleado(id) {
    const [resultado] = await pool.execute(
        'DELETE FROM empleado WHERE id = ?',
        [id]
    );

    return resultado.affectedRows;
}
