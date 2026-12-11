import pool from '../config/database.js';

/**
 * Datos del usuario y, si está vinculado, el id del empleado asociado.
 * `password` solo se usa internamente para validar el login; nunca se
 * devuelve en las respuestas HTTP.
 */
const SELECT_USUARIO = `
    SELECT
        u.id,
        u.correo,
        u.password,
        u.rol,
        u.estado,
        u.created_at,
        u.updated_at,
        e.id AS empleado_id
    FROM usuario u
    LEFT JOIN empleado e ON e.usuario_id = u.id
`;

export async function buscarUsuarioPorCorreo(correo) {
    const [filas] = await pool.execute(
        `${SELECT_USUARIO} WHERE u.correo = ? LIMIT 1`,
        [correo]
    );

    return filas[0] ?? null;
}

export async function buscarUsuarioPorId(id) {
    const [filas] = await pool.execute(
        `${SELECT_USUARIO} WHERE u.id = ? LIMIT 1`,
        [id]
    );

    return filas[0] ?? null;
}

/**
 * Inserta una cuenta de acceso. El hash debe venir ya calculado con bcrypt.
 * Devuelve el id autogenerado.
 */
export async function crearUsuario({ correo, password, rol = 'EMPLEADO' }) {
    const [resultado] = await pool.execute(
        `INSERT INTO usuario (correo, password, rol, estado)
         VALUES (?, ?, ?, 'ACTIVO')`,
        [correo, password, rol]
    );

    return String(resultado.insertId);
}
