import { Router } from 'express';
import {
    mostrarConceptos,
    crearConcepto,
    actualizarConcepto,
    eliminarConcepto
} from '../controllers/conceptos-nomina.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

// Catálogo salarial: solo ADMIN_RRHH.
router.use(verificarToken, permitirRoles('ADMIN_RRHH'));

router.get('/', mostrarConceptos);
router.get('/:id', mostrarConceptos);
router.post('/', crearConcepto);
router.put('/:id', actualizarConcepto);
router.delete('/:id', eliminarConcepto);

export default router;
