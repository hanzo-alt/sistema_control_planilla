import pool from '../config/database.js';

const DESDE_PUESTO = `
    FROM puesto p
    INNER JOIN departamento d ON p.departamento_id = d.id
`;

/**
 * Lista los puestos uniendo `puesto` con `departamento`
 * y muestra también el nombre del departamento al que pertenece cada puesto.
 * Devuelve { datos, total } para que el controlador pueda paginar.
 */
export async function listarPuestos({
    departamentoId,
    buscar,
    limite = 20,
    offset = 0
} = {}) {
    const condiciones = [];
    const params = [];

    // Filtro por departamento_id
    if (departamentoId) {
        condiciones.push('p.departamento_id = ?');
        params.push(departamentoId);
    }

    // Búsqueda por nombre de puesto o nombre de departamento
    if (buscar) {
        condiciones.push('(p.nombre LIKE ? OR d.nombre LIKE ?)');
        const term = `%${buscar}%`;
        params.push(term, term);
    }

    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [conteo] = await pool.execute(
        `SELECT COUNT(*) AS total ${DESDE_PUESTO} ${where}`,
        params
    );

    const [filas] = await pool.execute(
        `SELECT p.id, p.nombre, p.salario_base_ref, p.departamento_id,
                d.nombre AS departamento_nombre
         ${DESDE_PUESTO}
         ${where}
         ORDER BY p.id ASC
         LIMIT ? OFFSET ?`,
        [...params, limite, offset]
    );

    return {
        datos: filas,
        total: Number(conteo[0].total)
    };
}

/**
 * Consulta un puesto por ID junto con el nombre de su departamento.
 */
export async function obtenerPuestoPorId(id) {
    const [filas] = await pool.query(
        `SELECT p.id, p.nombre, p.salario_base_ref, p.departamento_id,
                d.nombre AS departamento_nombre
         FROM puesto p
         INNER JOIN departamento d ON p.departamento_id = d.id
         WHERE p.id = ?`,
        [id]
    );
    return filas[0] || null;
}

/**
 * Inserta un nuevo puesto en la tabla `puesto` y retorna su `id`.
 */
export async function crearPuesto({ nombre, salarioBaseRef, departamentoId }) {
    const [resultado] = await pool.query(
        'INSERT INTO puesto (nombre, salario_base_ref, departamento_id) VALUES (?, ?, ?)',
        [nombre, salarioBaseRef, departamentoId]
    );
    return resultado.insertId;
}

/**
 * Actualiza los datos de un puesto por ID.
 */
export async function actualizarPuesto(id, { nombre, salarioBaseRef, departamentoId }) {
    const [resultado] = await pool.query(
        'UPDATE puesto SET nombre = ?, salario_base_ref = ?, departamento_id = ? WHERE id = ?',
        [nombre, salarioBaseRef, departamentoId, id]
    );
    return resultado.affectedRows > 0;
}

/**
 * Elimina un puesto por ID.
 * Si tiene empleados asignados, lanzará error de referencia.
 */
export async function eliminarPuesto(id) {
    const [resultado] = await pool.query(
        'DELETE FROM puesto WHERE id = ?',
        [id]
    );
    return resultado.affectedRows > 0;
}