import { Router } from 'express';
import {
    mostrarPlanillas,
    crearPlanilla,
    calcularPlanilla,
    cerrarPlanilla,
    mostrarReportePlanilla,
    mostrarColilla
} from '../controllers/planillas.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(verificarToken);

// La colilla la puede consultar el administrador o el propio empleado.
// El controlador valida la propiedad del recurso.
router.get('/:id/colilla/:empleadoId', mostrarColilla);

// Gestión de planillas: solo ADMIN_RRHH.
router.get('/', permitirRoles('ADMIN_RRHH'), mostrarPlanillas);
router.get('/:id', permitirRoles('ADMIN_RRHH'), mostrarPlanillas);
router.get('/:id/reporte', permitirRoles('ADMIN_RRHH'), mostrarReportePlanilla);
router.post('/', permitirRoles('ADMIN_RRHH'), crearPlanilla);
router.post('/:id/calcular', permitirRoles('ADMIN_RRHH'), calcularPlanilla);
router.patch('/:id/cerrar', permitirRoles('ADMIN_RRHH'), cerrarPlanilla);

export default router;
