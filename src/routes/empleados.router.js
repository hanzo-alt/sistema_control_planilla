import { Router } from 'express';
import {
    mostrarEmpleados,
    crearEmpleado,
    actualizarEmpleado,
    eliminarEmpleado,
    cambiarEstadoEmpleado,
    vincularUsuario
} from '../controllers/empleados.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(verificarToken);

// El empleado puede consultar únicamente su propio expediente;
// el controlador valida la propiedad del recurso.
router.get('/', permitirRoles('ADMIN_RRHH'), mostrarEmpleados);
router.get('/:id', permitirRoles('ADMIN_RRHH', 'EMPLEADO'), mostrarEmpleados);

router.post('/', permitirRoles('ADMIN_RRHH'), crearEmpleado);
router.put('/:id', permitirRoles('ADMIN_RRHH'), actualizarEmpleado);
router.patch('/:id/estado', permitirRoles('ADMIN_RRHH'), cambiarEstadoEmpleado);
router.patch('/:id/usuario', permitirRoles('ADMIN_RRHH'), vincularUsuario);
router.delete('/:id', permitirRoles('ADMIN_RRHH'), eliminarEmpleado);

export default router;
