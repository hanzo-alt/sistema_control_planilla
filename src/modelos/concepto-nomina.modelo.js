import pool from '../config/database.js';

const CAMPOS_CONCEPTO = `
    id,
    nombre,
    tipo,
    tipo_calculo,
    valor,
    porcentaje,
    estado,
    created_at,
    updated_at
`;

const SELECT_CONCEPTO = `SELECT ${CAMPOS_CONCEPTO} FROM concepto_nomina`;

/**
 * Lista conceptos de nómina con filtros y paginación.
 * Devuelve { datos, total }.
 */
export async function listarConceptos({
    buscar,
    tipo,
    estado,
    limite = 20,
    offset = 0
} = {}) {
    const condiciones = [];
    const valores = [];

    if (buscar) {
        condiciones.push('nombre LIKE ?');
        valores.push(`%${buscar}%`);
    }

    if (tipo) {
        condiciones.push('tipo = ?');
        valores.push(tipo);
    }

    if (estado) {
        condiciones.push('estado = ?');
        valores.push(estado);
    }

    const where = condiciones.length > 0
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const [conteo] = await pool.execute(
        `SELECT COUNT(*) AS total FROM concepto_nomina ${where}`,
        valores
    );

    const [filas] = await pool.execute(
        `${SELECT_CONCEPTO}
         ${where}
         ORDER BY id ASC
         LIMIT ? OFFSET ?`,
        [...valores, limite, offset]
    );

    return {
        datos: filas,
        total: Number(conteo[0].total)
    };
}

export async function obtenerConceptoPorId(id) {
    const [filas] = await pool.execute(
        `${SELECT_CONCEPTO} WHERE id = ? LIMIT 1`,
        [id]
    );

    return filas[0] ?? null;
}

export async function crearConcepto({
    nombre,
    tipo,
    tipoCalculo,
    valor,
    porcentaje,
    estado
}) {
    const [resultado] = await pool.execute(
        `INSERT INTO concepto_nomina
            (nombre, tipo, tipo_calculo, valor, porcentaje, estado)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [nombre, tipo, tipoCalculo, valor, porcentaje, estado]
    );

    return String(resultado.insertId);
}

export async function actualizarConcepto(id, {
    nombre,
    tipo,
    tipoCalculo,
    valor,
    porcentaje,
    estado
}) {
    const [resultado] = await pool.execute(
        `UPDATE concepto_nomina
         SET nombre = ?, tipo = ?, tipo_calculo = ?, valor = ?, porcentaje = ?, estado = ?
         WHERE id = ?`,
        [nombre, tipo, tipoCalculo, valor, porcentaje, estado, id]
    );

    return resultado.affectedRows;
}

/**
 * Elimina un concepto. Si ya fue usado en una planilla, la FK lo impide.
 */
export async function eliminarConcepto(id) {
    const [resultado] = await pool.execute(
        'DELETE FROM concepto_nomina WHERE id = ?',
        [id]
    );

    return resultado.affectedRows;
}
