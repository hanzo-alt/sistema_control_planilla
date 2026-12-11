import { Router } from 'express';
import {
    mostrarAsistencias,
    mostrarMisAsistencias,
    crearAsistencia,
    registrarEntrada,
    marcarSalida,
    actualizarAsistencia,
    eliminarAsistencia
} from '../controllers/asistencias.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(verificarToken);

// Autoservicio del empleado (el controlador resuelve el empleado desde el JWT).
// ADMIN_RRHH también puede usar estas rutas indicando empleado_id.
router.get('/mias', mostrarMisAsistencias);
router.post('/entrada', registrarEntrada);
router.patch('/:id/salida', marcarSalida);

// Gestión administrativa.
router.get('/', permitirRoles('ADMIN_RRHH'), mostrarAsistencias);
router.get('/:id', permitirRoles('ADMIN_RRHH', 'EMPLEADO'), mostrarAsistencias);
router.post('/', permitirRoles('ADMIN_RRHH'), crearAsistencia);
router.put('/:id', permitirRoles('ADMIN_RRHH'), actualizarAsistencia);
router.delete('/:id', permitirRoles('ADMIN_RRHH'), eliminarAsistencia);

export default router;
