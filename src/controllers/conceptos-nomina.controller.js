import {
    listarConceptos,
    obtenerConceptoPorId,
    crearConcepto as crearConceptoEnModelo,
    actualizarConcepto as actualizarConceptoEnModelo,
    eliminarConcepto as eliminarConceptoEnModelo
} from '../modelos/concepto-nomina.modelo.js';
import {
    parsearId,
    parsearPaginacion,
    respuestaPaginada
} from '../utils/validacion.js';
import { responderError } from '../utils/errores.js';

const TIPOS = ['PERCEPCION', 'DEDUCCION'];
const TIPOS_CALCULO = ['FIJO', 'PORCENTAJE'];
const ESTADOS = ['ACTIVO', 'INACTIVO'];

/**
 * Valida y normaliza un concepto completo.
 * El CHECK de la base exige valor XOR porcentaje según tipo_calculo.
 */
function validarConcepto(body = {}) {
    const errores = [];
    const datos = {};

    const nombre = String(body.nombre ?? '').trim();
    if (!nombre) {
        errores.push('El campo nombre es obligatorio.');
    } else if (nombre.length > 60) {
        errores.push('El nombre no puede superar los 60 caracteres.');
    } else {
        datos.nombre = nombre;
    }

    const tipo = String(body.tipo ?? '').trim().toUpperCase();
    if (!TIPOS.includes(tipo)) {
        errores.push(`El tipo debe ser ${TIPOS.join(' o ')}.`);
    } else {
        datos.tipo = tipo;
    }

    const tipoCalculo = String(body.tipo_calculo ?? 'FIJO').trim().toUpperCase();
    if (!TIPOS_CALCULO.includes(tipoCalculo)) {
        errores.push(`El tipo_calculo debe ser ${TIPOS_CALCULO.join(' o ')}.`);
    } else {
        datos.tipoCalculo = tipoCalculo;
    }

    if (datos.tipoCalculo === 'FIJO') {
        const valor = Number(body.valor);
        if (
            body.valor === undefined ||
            body.valor === null ||
            body.valor === '' ||
            !Number.isFinite(valor) ||
            valor < 0
        ) {
            errores.push('Para tipo_calculo FIJO, el campo valor es obligatorio y debe ser mayor o igual a 0.');
        } else {
            datos.valor = valor.toFixed(2);
        }
        datos.porcentaje = null;
    } else if (datos.tipoCalculo === 'PORCENTAJE') {
        const porcentaje = Number(body.porcentaje);
        if (
            body.porcentaje === undefined ||
            body.porcentaje === null ||
            body.porcentaje === '' ||
            !Number.isFinite(porcentaje) ||
            porcentaje < 0 ||
            porcentaje > 100
        ) {
            errores.push('Para tipo_calculo PORCENTAJE, el campo porcentaje es obligatorio y debe estar entre 0 y 100.');
        } else {
            datos.porcentaje = porcentaje.toFixed(4);
        }
        datos.valor = null;
    }

    const estado = body.estado === undefined
        ? 'ACTIVO'
        : String(body.estado).trim().toUpperCase();

    if (!ESTADOS.includes(estado)) {
        errores.push(`El estado debe ser ${ESTADOS.join(' o ')}.`);
    } else {
        datos.estado = estado;
    }

    return { datos, errores };
}

/**
 * GET /api/conceptos-nomina
 * GET /api/conceptos-nomina/:id
 */
export async function mostrarConceptos(req, res) {
    try {
        if (req.params.id !== undefined) {
            const id = parsearId(req.params.id);
            if (!id) {
                return res.status(400).json({ mensaje: 'El id del concepto no es válido.' });
            }

            const concepto = await obtenerConceptoPorId(id);
            if (!concepto) {
                return res.status(404).json({ mensaje: 'Concepto de nómina no encontrado.' });
            }

            return res.json({ concepto });
        }

        const paginacion = parsearPaginacion(req.query);
        if (paginacion.error) {
            return res.status(400).json({ mensaje: paginacion.error });
        }

        const filtros = {
            limite: paginacion.limite,
            offset: paginacion.offset
        };

        if (req.query.buscar !== undefined && String(req.query.buscar).trim() !== '') {
            const buscar = String(req.query.buscar).trim();
            if (buscar.length > 60) {
                return res.status(400).json({
                    mensaje: 'El filtro buscar no puede superar los 60 caracteres.'
                });
            }
            filtros.buscar = buscar;
        }

        if (req.query.tipo !== undefined) {
            const tipo = String(req.query.tipo).trim().toUpperCase();
            if (!TIPOS.includes(tipo)) {
                return res.status(400).json({
                    mensaje: `El filtro tipo debe ser ${TIPOS.join(' o ')}.`
                });
            }
            filtros.tipo = tipo;
        }

        if (req.query.estado !== undefined) {
            const estado = String(req.query.estado).trim().toUpperCase();
            if (!ESTADOS.includes(estado)) {
                return res.status(400).json({
                    mensaje: `El filtro estado debe ser ${ESTADOS.join(' o ')}.`
                });
            }
            filtros.estado = estado;
        }

        const { datos, total } = await listarConceptos(filtros);

        return res.json(
            respuestaPaginada('conceptos', datos, total, paginacion.pagina, paginacion.limite)
        );
    } catch (error) {
        return responderError(error, res);
    }
}

/**
 * POST /api/conceptos-nomina
 */
export async function crearConcepto(req, res) {
    const { datos, errores } = validarConcepto(req.body);

    if (errores.length > 0) {
        return res.status(400).json({ mensaje: 'Datos inválidos.', errores });
    }

    try {
        const id = await crearConceptoEnModelo(datos);
        const concepto = await obtenerConceptoPorId(id);

        return res.status(201).json({
            mensaje: 'Concepto de nómina creado correctamente.',
            concepto
        });
    } catch (error) {
        return responderError(error, res, {
            duplicado: 'Ya existe un concepto de nómina con ese nombre.'
        });
    }
}

/**
 * PUT /api/conceptos-nomina/:id
 */
export async function actualizarConcepto(req, res) {
    const id = parsearId(req.params.id);
    if (!id) {
        return res.status(400).json({ mensaje: 'El id del concepto no es válido.' });
    }

    if (Object.keys(req.body ?? {}).length === 0) {
        return res.status(400).json({ mensaje: 'Envíe al menos un campo para actualizar.' });
    }

    try {
        const existente = await obtenerConceptoPorId(id);
        if (!existente) {
            return res.status(404).json({ mensaje: 'Concepto de nómina no encontrado.' });
        }

        const combinado = {
            nombre: req.body.nombre !== undefined ? req.body.nombre : existente.nombre,
            tipo: req.body.tipo !== undefined ? req.body.tipo : existente.tipo,
            tipo_calculo: req.body.tipo_calculo !== undefined
                ? req.body.tipo_calculo
                : existente.tipo_calculo,
            valor: req.body.valor !== undefined ? req.body.valor : existente.valor,
            porcentaje: req.body.porcentaje !== undefined
                ? req.body.porcentaje
                : existente.porcentaje,
            estado: req.body.estado !== undefined ? req.body.estado : existente.estado
        };

        const { datos, errores } = validarConcepto(combinado);
        if (errores.length > 0) {
            return res.status(400).json({ mensaje: 'Datos inválidos.', errores });
        }

        await actualizarConceptoEnModelo(id, datos);
        const concepto = await obtenerConceptoPorId(id);

        return res.json({
            mensaje: 'Concepto de nómina actualizado correctamente.',
            concepto
        });
    } catch (error) {
        return responderError(error, res, {
            duplicado: 'Ya existe un concepto de nómina con ese nombre.'
        });
    }
}

/**
 * DELETE /api/conceptos-nomina/:id
 */
export async function eliminarConcepto(req, res) {
    try {
        const id = parsearId(req.params.id);
        if (!id) {
            return res.status(400).json({ mensaje: 'El id del concepto no es válido.' });
        }

        const existente = await obtenerConceptoPorId(id);
        if (!existente) {
            return res.status(404).json({ mensaje: 'Concepto de nómina no encontrado.' });
        }

        await eliminarConceptoEnModelo(id);

        return res.json({ mensaje: 'Concepto de nómina eliminado correctamente.' });
    } catch (error) {
        return responderError(error, res, {
            borrado: 'No se puede eliminar el concepto porque ya fue usado en una planilla.'
        });
    }
}
