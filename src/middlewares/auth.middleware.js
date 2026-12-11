import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/auth.js';

/**
 * Valida el encabezado Authorization: Bearer <token>.
 * Si el token es correcto deja los datos del usuario en `req.usuario`.
 */
export function verificarToken(req, res, next) {
    const encabezado = req.headers.authorization ?? '';
    const [tipo, token] = encabezado.trim().split(/\s+/);

    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({
            mensaje: 'Debe enviar el encabezado Authorization: Bearer <token>.'
        });
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);

        req.usuario = {
            id: String(payload.sub),
            correo: payload.correo,
            rol: payload.rol,
            empleadoId: payload.empleado_id ? String(payload.empleado_id) : null
        };

        return next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ mensaje: 'El token ha expirado. Inicie sesión nuevamente.' });
        }

        return res.status(401).json({ mensaje: 'El token no es válido.' });
    }
}

/**
 * Restringe una ruta a uno o más roles.
 * Debe usarse después de `verificarToken`.
 */
export function permitirRoles(...roles) {
    return (req, res, next) => {
        if (!req.usuario) {
            return res.status(401).json({ mensaje: 'Debe autenticarse para acceder a este recurso.' });
        }

        if (!roles.includes(req.usuario.rol)) {
            return res.status(403).json({
                mensaje: 'No tiene permisos para realizar esta acción.'
            });
        }

        return next();
    };
}
