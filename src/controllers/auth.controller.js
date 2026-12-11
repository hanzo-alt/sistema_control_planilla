import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {
    buscarUsuarioPorCorreo,
    buscarUsuarioPorId,
    crearUsuario
} from '../modelos/usuario.modelo.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config/auth.js';
import { responderError } from '../utils/errores.js';

const CORREO_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // Límite práctico de bcrypt.
const RONDAS_BCRYPT = 10;

function usuarioPublico(usuario) {
    return {
        id: String(usuario.id),
        correo: usuario.correo,
        rol: usuario.rol,
        estado: usuario.estado,
        empleado_id: usuario.empleado_id ? String(usuario.empleado_id) : null,
        created_at: usuario.created_at,
        updated_at: usuario.updated_at
    };
}

function firmarToken(usuario) {
    return jwt.sign(
        {
            sub: String(usuario.id),
            correo: usuario.correo,
            rol: usuario.rol,
            empleado_id: usuario.empleado_id ? String(usuario.empleado_id) : null
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function validarRegistro(body = {}) {
    const errores = [];
    const correo = String(body.correo ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!correo) {
        errores.push('El campo correo es obligatorio.');
    } else if (correo.length > 100) {
        errores.push('El correo no puede superar los 100 caracteres.');
    } else if (!CORREO_REGEX.test(correo)) {
        errores.push('El correo no tiene un formato válido.');
    }

    if (!password) {
        errores.push('El campo password es obligatorio.');
    } else if (password.length < PASSWORD_MIN) {
        errores.push(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`);
    } else if (password.length > PASSWORD_MAX) {
        errores.push(`La contraseña no puede superar los ${PASSWORD_MAX} caracteres.`);
    }

    return { correo, password, errores };
}

/**
 * POST /api/auth/registro
 * Registro público: siempre crea usuarios con rol EMPLEADO.
 * El administrador inicial se carga desde src/database/db.sql.
 */
export async function registrarUsuario(req, res) {
    const { correo, password, errores } = validarRegistro(req.body);

    if (errores.length > 0) {
        return res.status(400).json({ mensaje: 'Datos inválidos.', errores });
    }

    try {
        const existente = await buscarUsuarioPorCorreo(correo);
        if (existente) {
            return res.status(409).json({ mensaje: 'Ya existe una cuenta con ese correo.' });
        }

        const hash = await bcrypt.hash(password, RONDAS_BCRYPT);
        const id = await crearUsuario({ correo, password: hash, rol: 'EMPLEADO' });
        const usuario = await buscarUsuarioPorId(id);

        return res.status(201).json({
            mensaje: 'Usuario registrado correctamente.',
            usuario: usuarioPublico(usuario)
        });
    } catch (error) {
        return responderError(error, res, {
            duplicado: 'Ya existe una cuenta con ese correo.'
        });
    }
}

/**
 * POST /api/auth/login
 * Valida correo y contraseña y devuelve un JWT.
 */
export async function iniciarSesion(req, res) {
    const correo = String(req.body?.correo ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!correo || !password) {
        return res.status(400).json({
            mensaje: 'Los campos correo y password son obligatorios.'
        });
    }

    try {
        const usuario = await buscarUsuarioPorCorreo(correo);

        // Mensaje genérico para no revelar si el correo existe.
        if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
            return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
        }

        if (usuario.estado !== 'ACTIVO') {
            return res.status(403).json({ mensaje: 'La cuenta está inactiva.' });
        }

        const token = firmarToken(usuario);

        return res.json({
            mensaje: 'Inicio de sesión correcto.',
            token,
            token_type: 'Bearer',
            expires_in: JWT_EXPIRES_IN,
            usuario: usuarioPublico(usuario)
        });
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * GET /api/auth/me
 * Devuelve la cuenta asociada al token y su empleado vinculado.
 */
export async function obtenerPerfil(req, res) {
    try {
        const usuario = await buscarUsuarioPorId(req.usuario.id);
        if (!usuario) {
            return res.status(404).json({ mensaje: 'Usuario no encontrado.' });
        }

        if (usuario.estado !== 'ACTIVO') {
            return res.status(403).json({ mensaje: 'La cuenta está inactiva.' });
        }

        return res.json({ usuario: usuarioPublico(usuario) });
    } catch (error) {
        return responderError(error, res);
    }
}
