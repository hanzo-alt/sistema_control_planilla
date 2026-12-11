import {
    listarPlanillas,
    obtenerPlanillaPorId,
    crearPlanilla as crearPlanillaEnModelo,
    calcularPlanilla as calcularPlanillaEnModelo,
    cerrarPlanilla as cerrarPlanillaEnModelo,
    obtenerReportePlanilla,
    obtenerColilla
} from '../modelos/planilla.modelo.js';
import { obtenerEmpleadoPorUsuarioId } from '../modelos/empleado.modelo.js';
import {
    parsearId,
    normalizarFecha,
    parsearPaginacion,
    respuestaPaginada
} from '../utils/validacion.js';
import { responderError } from '../utils/errores.js';

const ESTADOS = ['ABIERTA', 'CERRADA'];

function validarPlanilla(body = {}) {
    const errores = [];
    const datos = {};

    const codigoPeriodo = String(body.codigo_periodo ?? '').trim();
    if (!codigoPeriodo) {
        errores.push('El campo codigo_periodo es obligatorio.');
    } else if (codigoPeriodo.length > 30) {
        errores.push('El codigo_periodo no puede superar los 30 caracteres.');
    } else {
        datos.codigoPeriodo = codigoPeriodo;
    }

    const fechaInicio = normalizarFecha(body.fecha_inicio);
    if (!fechaInicio) {
        errores.push('El campo fecha_inicio es obligatorio y debe tener formato YYYY-MM-DD.');
    } else {
        datos.fechaInicio = fechaInicio;
    }

    const fechaFin = normalizarFecha(body.fecha_fin);
    if (!fechaFin) {
        errores.push('El campo fecha_fin es obligatorio y debe tener formato YYYY-MM-DD.');
    } else {
        datos.fechaFin = fechaFin;
    }

    const fechaPago = normalizarFecha(body.fecha_pago);
    if (!fechaPago) {
        errores.push('El campo fecha_pago es obligatorio y debe tener formato YYYY-MM-DD.');
    } else {
        datos.fechaPago = fechaPago;
    }

    if (datos.fechaInicio && datos.fechaFin && datos.fechaFin < datos.fechaInicio) {
        errores.push('La fecha_fin no puede ser anterior a la fecha_inicio.');
    }

    if (datos.fechaFin && datos.fechaPago && datos.fechaPago < datos.fechaFin) {
        errores.push('La fecha_pago no puede ser anterior a la fecha_fin.');
    }

    return { datos, errores };
}

/**
 * GET /api/planillas
 * GET /api/planillas/:id
 */
export async function mostrarPlanillas(req, res) {
    try {
        if (req.params.id !== undefined) {
            const id = parsearId(req.params.id);
            if (!id) {
                return res.status(400).json({ mensaje: 'El id de la planilla no es válido.' });
            }

            const planilla = await obtenerPlanillaPorId(id);
            if (!planilla) {
                return res.status(404).json({ mensaje: 'Planilla no encontrada.' });
            }

            return res.json({ planilla });
        }

        const paginacion = parsearPaginacion(req.query);
        if (paginacion.error) {
            return res.status(400).json({ mensaje: paginacion.error });
        }

        const filtros = {
            limite: paginacion.limite,
            offset: paginacion.offset
        };

        if (req.query.estado !== undefined) {
            const estado = String(req.query.estado).trim().toUpperCase();
            if (!ESTADOS.includes(estado)) {
                return res.status(400).json({
                    mensaje: `El filtro estado debe ser ${ESTADOS.join(' o ')}.`
                });
            }
            filtros.estado = estado;
        }

        if (req.query.buscar !== undefined && String(req.query.buscar).trim() !== '') {
            const buscar = String(req.query.buscar).trim();
            if (buscar.length > 30) {
                return res.status(400).json({
                    mensaje: 'El filtro buscar no puede superar los 30 caracteres.'
                });
            }
            filtros.buscar = buscar;
        }

        const { datos, total } = await listarPlanillas(filtros);

        return res.json(
            respuestaPaginada('planillas', datos, total, paginacion.pagina, paginacion.limite)
        );
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * POST /api/planillas
 * Abre un período de pago en estado ABIERTA.
 */
export async function crearPlanilla(req, res) {
    const { datos, errores } = validarPlanilla(req.body);

    if (errores.length > 0) {
        return res.status(400).json({ mensaje: 'Datos inválidos.', errores });
    }

    try {
        const id = await crearPlanillaEnModelo(datos);
        const planilla = await obtenerPlanillaPorId(id);

        return res.status(201).json({
            mensaje: 'Planilla creada correctamente.',
            planilla
        });
    } catch (error) {
        return responderError(error, res, {
            duplicado: 'Ya existe una planilla con ese código de período.'
        });
    }
}

/**
 * POST /api/planillas/:id/calcular
 * Ejecuta el cálculo transaccional de la nómina.
 */
export async function calcularPlanilla(req, res) {
    const id = parsearId(req.params.id);
    if (!id) {
        return res.status(400).json({ mensaje: 'El id de la planilla no es válido.' });
    }

    try {
        const resultado = await calcularPlanillaEnModelo(id);

        if (!resultado.ok) {
            if (resultado.motivo === 'NO_ENCONTRADA') {
                return res.status(404).json({ mensaje: 'Planilla no encontrada.' });
            }

            if (resultado.motivo === 'CERRADA') {
                return res.status(409).json({
                    mensaje: 'La planilla ya está cerrada y no se puede recalcular.'
                });
            }

            if (resultado.motivo === 'SIN_EMPLEADOS') {
                return res.status(409).json({
                    mensaje: 'No hay empleados ACTIVOS para calcular la planilla.'
                });
            }

            if (resultado.motivo === 'NETO_NEGATIVO') {
                return res.status(409).json({
                    mensaje:
                        'El cálculo fue revertido porque un empleado quedaría con salario neto negativo. ' +
                        'Revise los conceptos de deducción.',
                    empleado: resultado.empleado
                });
            }
        }

        return res.json({
            mensaje: 'Planilla calculada correctamente. La transacción se confirmó.',
            resumen: resultado.resumen
        });
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * PATCH /api/planillas/:id/cerrar
 */
export async function cerrarPlanilla(req, res) {
    const id = parsearId(req.params.id);
    if (!id) {
        return res.status(400).json({ mensaje: 'El id de la planilla no es válido.' });
    }

    try {
        const resultado = await cerrarPlanillaEnModelo(id);

        if (!resultado.ok) {
            if (resultado.motivo === 'NO_ENCONTRADA') {
                return res.status(404).json({ mensaje: 'Planilla no encontrada.' });
            }

            if (resultado.motivo === 'YA_CERRADA') {
                return res.status(409).json({ mensaje: 'La planilla ya está cerrada.' });
            }

            if (resultado.motivo === 'SIN_DETALLES') {
                return res.status(409).json({
                    mensaje: 'Debe calcular la planilla antes de cerrarla.'
                });
            }
        }

        return res.json({
            mensaje: 'Planilla cerrada correctamente.',
            resumen: resultado.resumen
        });
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * GET /api/planillas/:id/reporte
 * Reporte administrativo con totales, detalle y agrupación por departamento.
 */
export async function mostrarReportePlanilla(req, res) {
    const id = parsearId(req.params.id);
    if (!id) {
        return res.status(400).json({ mensaje: 'El id de la planilla no es válido.' });
    }

    try {
        const reporte = await obtenerReportePlanilla(id);
        if (!reporte) {
            return res.status(404).json({ mensaje: 'Planilla no encontrada.' });
        }

        return res.json(reporte);
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * GET /api/planillas/:id/colilla/:empleadoId
 * ADMIN_RRHH puede ver cualquier colilla; EMPLEADO solo la propia.
 */
export async function mostrarColilla(req, res) {
    const planillaId = parsearId(req.params.id);
    const empleadoId = parsearId(req.params.empleadoId);

    if (!planillaId) {
        return res.status(400).json({ mensaje: 'El id de la planilla no es válido.' });
    }

    if (!empleadoId) {
        return res.status(400).json({ mensaje: 'El id del empleado no es válido.' });
    }

    try {
        if (req.usuario.rol === 'EMPLEADO') {
            const propio = await obtenerEmpleadoPorUsuarioId(req.usuario.id);
            if (!propio || String(propio.id) !== String(empleadoId)) {
                return res.status(403).json({
                    mensaje: 'Solo puede consultar su propia colilla de pago.'
                });
            }
        }

        const colilla = await obtenerColilla(planillaId, empleadoId);
        if (!colilla) {
            return res.status(404).json({
                mensaje: 'No se encontró la colilla para ese empleado en la planilla indicada.'
            });
        }

        return res.json(colilla);
    } catch (error) {
        return responderError(error, res);
    }
}
