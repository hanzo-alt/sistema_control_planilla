import { Router } from 'express';
import {
    mostrarPuestos,
    crearPuesto,
    actualizarPuesto,
    eliminarPuesto
} from '../controllers/puesto.controller.js';
import { verificarToken, permitirRoles } from '../middlewares/auth.middleware.js';

const router = Router();

// Catálogo administrativo: solo ADMIN_RRHH.
router.use(verificarToken, permitirRoles('ADMIN_RRHH'));

// Rutas montadas bajo /api/puestos en app.js
router.get('/', mostrarPuestos);          // Listar todos (con filtros opcionales)
router.get('/:id', mostrarPuestos);       // Consultar uno por ID
router.post('/', crearPuesto);            // Crear nuevo puesto
router.put('/:id', actualizarPuesto);     // Actualizar puesto por ID
router.delete('/:id', eliminarPuesto);    // Eliminar puesto por ID

export default router;