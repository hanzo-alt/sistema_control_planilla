import pool from '../config/database.js';

const CAMPOS_PLANILLA = `
    id,
    codigo_periodo,
    fecha_inicio,
    fecha_fin,
    fecha_pago,
    estado,
    total_pagado,
    created_at,
    updated_at
`;

const SELECT_PLANILLA = `SELECT ${CAMPOS_PLANILLA} FROM planilla`;

const redondear = (valor) => Math.round((Number(valor) + Number.EPSILON) * 100) / 100;

/**
 * Lista planillas con filtros y paginación.
 * Devuelve { datos, total }.
 */
export async function listarPlanillas({
    estado,
    buscar,
    limite = 20,
    offset = 0
} = {}) {
    const condiciones = [];
    const valores = [];

    if (estado) {
        condiciones.push('estado = ?');
        valores.push(estado);
    }

    if (buscar) {
        condiciones.push('codigo_periodo LIKE ?');
        valores.push(`%${buscar}%`);
    }

    const where = condiciones.length > 0
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const [conteo] = await pool.execute(
        `SELECT COUNT(*) AS total FROM planilla ${where}`,
        valores
    );

    const [filas] = await pool.execute(
        `${SELECT_PLANILLA}
         ${where}
         ORDER BY fecha_inicio DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...valores, limite, offset]
    );

    return {
        datos: filas,
        total: Number(conteo[0].total)
    };
}

export async function obtenerPlanillaPorId(id) {
    const [filas] = await pool.execute(
        `${SELECT_PLANILLA} WHERE id = ? LIMIT 1`,
        [id]
    );

    return filas[0] ?? null;
}

export async function crearPlanilla({
    codigoPeriodo,
    fechaInicio,
    fechaFin,
    fechaPago
}) {
    const [resultado] = await pool.execute(
        `INSERT INTO planilla
            (codigo_periodo, fecha_inicio, fecha_fin, fecha_pago, estado, total_pagado)
         VALUES (?, ?, ?, ?, 'ABIERTA', 0.00)`,
        [codigoPeriodo, fechaInicio, fechaFin, fechaPago]
    );

    return String(resultado.insertId);
}

/**
 * Calcula la nómina de todos los empleados ACTIVOS dentro de una transacción.
 *
 * Reglas:
 *  - Solo se calculan planillas en estado ABIERTA.
 *  - Se aplican los conceptos ACTIVOS (FIJO usa valor, PORCENTAJE usa porcentaje).
 *  - salario_neto = salario_devengado + percepciones - deducciones.
 *  - Si algún empleado queda con salario_neto negativo, se hace ROLLBACK
 *    de toda la planilla para no dejar datos parciales.
 *
 * Devuelve:
 *  { ok: false, motivo: 'NO_ENCONTRADA' | 'CERRADA' | 'SIN_EMPLEADOS' | 'NETO_NEGATIVO' }
 *  { ok: true, resumen: {...} }
 */
export async function calcularPlanilla(planillaId) {
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        // Bloquea la fila para evitar cálculos simultáneos.
        const [planillas] = await conn.execute(
            'SELECT id, codigo_periodo, estado FROM planilla WHERE id = ? FOR UPDATE',
            [planillaId]
        );
        const planilla = planillas[0];

        if (!planilla) {
            await conn.rollback();
            return { ok: false, motivo: 'NO_ENCONTRADA' };
        }

        if (planilla.estado !== 'ABIERTA') {
            await conn.rollback();
            return { ok: false, motivo: 'CERRADA' };
        }

        const [empleados] = await conn.execute(
            `SELECT id, dni, nombres, apellidos, salario_base
             FROM empleado
             WHERE estado = 'ACTIVO'
             ORDER BY id ASC`
        );

        if (empleados.length === 0) {
            await conn.rollback();
            return { ok: false, motivo: 'SIN_EMPLEADOS' };
        }

        const [conceptos] = await conn.execute(
            `SELECT id, nombre, tipo, tipo_calculo, valor, porcentaje
             FROM concepto_nomina
             WHERE estado = 'ACTIVO'
             ORDER BY id ASC`
        );

        // Recalcular: se elimina el cálculo anterior de esta planilla.
        await conn.execute(
            `DELETE m
             FROM movimiento_planilla m
             INNER JOIN detalle_planilla d ON d.id = m.detalle_planilla_id
             WHERE d.planilla_id = ?`,
            [planillaId]
        );
        await conn.execute(
            'DELETE FROM detalle_planilla WHERE planilla_id = ?',
            [planillaId]
        );

        let totalPercepciones = 0;
        let totalDeducciones = 0;
        let totalNeto = 0;

        for (const empleado of empleados) {
            const salarioDevengado = redondear(empleado.salario_base);
            const movimientos = [];
            let percepciones = 0;
            let deducciones = 0;

            for (const concepto of conceptos) {
                const monto = concepto.tipo_calculo === 'PORCENTAJE'
                    ? redondear(salarioDevengado * (Number(concepto.porcentaje) / 100))
                    : redondear(concepto.valor);

                if (monto <= 0) continue;

                movimientos.push({ conceptoId: concepto.id, monto });

                if (concepto.tipo === 'PERCEPCION') {
                    percepciones += monto;
                } else {
                    deducciones += monto;
                }
            }

            percepciones = redondear(percepciones);
            deducciones = redondear(deducciones);
            const salarioNeto = redondear(salarioDevengado + percepciones - deducciones);

            // Regla de negocio: una nómina no puede generar saldo negativo.
            // Se revierte TODA la transacción para no dejar detalles parciales.
            if (salarioNeto < 0) {
                await conn.rollback();
                return {
                    ok: false,
                    motivo: 'NETO_NEGATIVO',
                    empleado: {
                        id: String(empleado.id),
                        dni: empleado.dni,
                        nombres: empleado.nombres,
                        apellidos: empleado.apellidos
                    }
                };
            }

            const [detalle] = await conn.execute(
                `INSERT INTO detalle_planilla
                    (planilla_id, empleado_id, salario_devengado,
                     total_percepciones, total_deducciones, salario_neto)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    planillaId,
                    empleado.id,
                    salarioDevengado.toFixed(2),
                    percepciones.toFixed(2),
                    deducciones.toFixed(2),
                    salarioNeto.toFixed(2)
                ]
            );

            for (const movimiento of movimientos) {
                await conn.execute(
                    `INSERT INTO movimiento_planilla
                        (detalle_planilla_id, concepto_nomina_id, monto_calculado)
                     VALUES (?, ?, ?)`,
                    [detalle.insertId, movimiento.conceptoId, movimiento.monto.toFixed(2)]
                );
            }

            totalPercepciones += percepciones;
            totalDeducciones += deducciones;
            totalNeto += salarioNeto;
        }

        totalPercepciones = redondear(totalPercepciones);
        totalDeducciones = redondear(totalDeducciones);
        totalNeto = redondear(totalNeto);

        await conn.execute(
            'UPDATE planilla SET total_pagado = ? WHERE id = ?',
            [totalNeto.toFixed(2), planillaId]
        );

        await conn.commit();

        return {
            ok: true,
            resumen: {
                planilla_id: String(planilla.id),
                codigo_periodo: planilla.codigo_periodo,
                empleados_procesados: empleados.length,
                total_percepciones: totalPercepciones,
                total_deducciones: totalDeducciones,
                total_neto: totalNeto
            }
        };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
}

/**
 * Cierra una planilla dentro de una transacción.
 * Solo se puede cerrar si está ABIERTA y tiene detalles calculados.
 */
export async function cerrarPlanilla(planillaId) {
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        const [planillas] = await conn.execute(
            `SELECT id, codigo_periodo, estado
             FROM planilla WHERE id = ? FOR UPDATE`,
            [planillaId]
        );
        const planilla = planillas[0];

        if (!planilla) {
            await conn.rollback();
            return { ok: false, motivo: 'NO_ENCONTRADA' };
        }

        if (planilla.estado !== 'ABIERTA') {
            await conn.rollback();
            return { ok: false, motivo: 'YA_CERRADA' };
        }

        const [detalles] = await conn.execute(
            `SELECT COUNT(*) AS empleados, COALESCE(SUM(salario_neto), 0) AS total
             FROM detalle_planilla
             WHERE planilla_id = ?`,
            [planillaId]
        );

        if (Number(detalles[0].empleados) === 0) {
            await conn.rollback();
            return { ok: false, motivo: 'SIN_DETALLES' };
        }

        const total = redondear(detalles[0].total);

        await conn.execute(
            `UPDATE planilla
             SET estado = 'CERRADA', total_pagado = ?
             WHERE id = ?`,
            [total.toFixed(2), planillaId]
        );

        await conn.commit();

        return {
            ok: true,
            resumen: {
                planilla_id: String(planilla.id),
                codigo_periodo: planilla.codigo_periodo,
                estado: 'CERRADA',
                empleados: Number(detalles[0].empleados),
                total_pagado: total
            }
        };
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
}

/**
 * Detalle completo de una planilla para el reporte administrativo.
 */
export async function obtenerReportePlanilla(planillaId) {
    const [planillas] = await pool.execute(
        `${SELECT_PLANILLA} WHERE id = ? LIMIT 1`,
        [planillaId]
    );
    const planilla = planillas[0];

    if (!planilla) return null;

    const [resumen] = await pool.execute(
        `SELECT
            COUNT(*) AS empleados,
            COALESCE(SUM(salario_devengado), 0) AS total_devengado,
            COALESCE(SUM(total_percepciones), 0) AS total_percepciones,
            COALESCE(SUM(total_deducciones), 0) AS total_deducciones,
            COALESCE(SUM(salario_neto), 0) AS total_neto
         FROM detalle_planilla
         WHERE planilla_id = ?`,
        [planillaId]
    );

    const [detalles] = await pool.execute(
        `SELECT
            d.id,
            d.empleado_id,
            e.dni,
            e.nombres,
            e.apellidos,
            p.nombre AS puesto,
            dep.nombre AS departamento,
            d.salario_devengado,
            d.total_percepciones,
            d.total_deducciones,
            d.salario_neto
         FROM detalle_planilla d
         INNER JOIN empleado e ON e.id = d.empleado_id
         INNER JOIN puesto p ON p.id = e.puesto_id
         INNER JOIN departamento dep ON dep.id = p.departamento_id
         WHERE d.planilla_id = ?
         ORDER BY e.apellidos ASC, e.nombres ASC`,
        [planillaId]
    );

    const [porDepartamento] = await pool.execute(
        `SELECT
            dep.id AS departamento_id,
            dep.nombre AS departamento,
            COUNT(*) AS empleados,
            COALESCE(SUM(d.salario_neto), 0) AS total_neto
         FROM detalle_planilla d
         INNER JOIN empleado e ON e.id = d.empleado_id
         INNER JOIN puesto p ON p.id = e.puesto_id
         INNER JOIN departamento dep ON dep.id = p.departamento_id
         WHERE d.planilla_id = ?
         GROUP BY dep.id, dep.nombre
         ORDER BY dep.nombre ASC`,
        [planillaId]
    );

    return {
        planilla,
        resumen: {
            empleados: Number(resumen[0].empleados),
            total_devengado: Number(resumen[0].total_devengado),
            total_percepciones: Number(resumen[0].total_percepciones),
            total_deducciones: Number(resumen[0].total_deducciones),
            total_neto: Number(resumen[0].total_neto)
        },
        porDepartamento,
        detalles
    };
}

/**
 * Colilla individual: detalle + movimientos de un empleado en una planilla.
 */
export async function obtenerColilla(planillaId, empleadoId) {
    const [planillas] = await pool.execute(
        `${SELECT_PLANILLA} WHERE id = ? LIMIT 1`,
        [planillaId]
    );
    const planilla = planillas[0];

    if (!planilla) return null;

    const [detalles] = await pool.execute(
        `SELECT
            d.id,
            d.planilla_id,
            d.empleado_id,
            e.dni,
            e.nombres,
            e.apellidos,
            p.nombre AS puesto,
            dep.nombre AS departamento,
            d.salario_devengado,
            d.total_percepciones,
            d.total_deducciones,
            d.salario_neto
         FROM detalle_planilla d
         INNER JOIN empleado e ON e.id = d.empleado_id
         INNER JOIN puesto p ON p.id = e.puesto_id
         INNER JOIN departamento dep ON dep.id = p.departamento_id
         WHERE d.planilla_id = ? AND d.empleado_id = ?
         LIMIT 1`,
        [planillaId, empleadoId]
    );

    const detalle = detalles[0];
    if (!detalle) return null;

    const [movimientos] = await pool.execute(
        `SELECT
            m.id,
            m.concepto_nomina_id,
            c.nombre AS concepto,
            c.tipo,
            m.monto_calculado
         FROM movimiento_planilla m
         LEFT JOIN concepto_nomina c ON c.id = m.concepto_nomina_id
         WHERE m.detalle_planilla_id = ?
         ORDER BY m.id ASC`,
        [detalle.id]
    );

    return {
        planilla,
        empleado: {
            id: String(detalle.empleado_id),
            dni: detalle.dni,
            nombres: detalle.nombres,
            apellidos: detalle.apellidos,
            puesto: detalle.puesto,
            departamento: detalle.departamento
        },
        detalle: {
            salario_devengado: Number(detalle.salario_devengado),
            total_percepciones: Number(detalle.total_percepciones),
            total_deducciones: Number(detalle.total_deducciones),
            salario_neto: Number(detalle.salario_neto)
        },
        movimientos
    };
}
