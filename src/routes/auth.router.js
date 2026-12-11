import { Router } from 'express';
import {
    registrarUsuario,
    iniciarSesion,
    obtenerPerfil
} from '../controllers/auth.controller.js';
import { verificarToken } from '../middlewares/auth.middleware.js';

const router = Router();

// Rutas públicas.
router.post('/registro', registrarUsuario);
router.post('/login', iniciarSesion);

// Ruta protegida: devuelve el usuario dueño del token.
router.get('/me', verificarToken, obtenerPerfil);

export default router;
