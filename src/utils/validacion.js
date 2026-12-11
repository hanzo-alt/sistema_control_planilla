/**
 * Convierte un id de la URL a string numérico.
 * Devuelve null si no es un entero positivo.
 */
export function parsearId(valor) {
    const id = String(valor ?? '').trim();
    if (!/^\d+$/.test(id) || id === '0') return null;
    return id;
}

/**
 * Valida una fecha YYYY-MM-DD y la devuelve en ese formato.
 */
export function normalizarFecha(valor) {
    if (typeof valor !== 'string') return null;

    const partes = valor.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!partes) return null;

    const [, anio, mes, dia] = partes;
    const fecha = new Date(`${anio}-${mes}-${dia}T00:00:00`);

    if (Number.isNaN(fecha.getTime())) return null;
    if (
        fecha.getFullYear() !== Number(anio) ||
        fecha.getMonth() + 1 !== Number(mes) ||
        fecha.getDate() !== Number(dia)
    ) {
        return null;
    }

    return `${anio}-${mes}-${dia}`;
}

/**
 * Valida los parámetros page y limit de la URL.
 * Acepta también los alias pagina y limite.
 * Devuelve { pagina, limite, offset } o { error }.
 */
export function parsearPaginacion(query = {}, {
    limitePorDefecto = 20,
    limiteMaximo = 100
} = {}) {
    const paginaTexto = query.page ?? query.pagina;
    const limiteTexto = query.limit ?? query.limite;

    const pagina = paginaTexto === undefined ? 1 : Number(paginaTexto);
    const limite = limiteTexto === undefined ? limitePorDefecto : Number(limiteTexto);

    if (!Number.isInteger(pagina) || pagina < 1) {
        return { error: 'El parámetro page debe ser un entero mayor o igual a 1.' };
    }

    if (!Number.isInteger(limite) || limite < 1 || limite > limiteMaximo) {
        return {
            error: `El parámetro limit debe ser un entero entre 1 y ${limiteMaximo}.`
        };
    }

    return {
        pagina,
        limite,
        offset: (pagina - 1) * limite
    };
}

/**
 * Arma la respuesta estándar de un listado paginado.
 */
export function respuestaPaginada(nombreColeccion, datos, total, pagina, limite) {
    return {
        total,
        pagina,
        limite,
        totalPaginas: total === 0 ? 0 : Math.ceil(total / limite),
        [nombreColeccion]: datos
    };
}

/**
 * Valida una fecha y hora YYYY-MM-DD HH:mm[:ss] (también acepta la T).
 * Devuelve la fecha en formato MySQL: YYYY-MM-DD HH:mm:ss.
 */
export function normalizarFechaHora(valor) {
    if (typeof valor !== 'string') return null;

    const partes = valor.trim().match(
        /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
    );
    if (!partes) return null;

    const [, anio, mes, dia, hora, minuto, segundo = '00'] = partes;

    if (Number(hora) > 23 || Number(minuto) > 59 || Number(segundo) > 59) {
        return null;
    }

    const fecha = new Date(`${anio}-${mes}-${dia}T${hora}:${minuto}:${segundo}`);

    if (Number.isNaN(fecha.getTime())) return null;
    if (
        fecha.getFullYear() !== Number(anio) ||
        fecha.getMonth() + 1 !== Number(mes) ||
        fecha.getDate() !== Number(dia)
    ) {
        return null;
    }

    return `${anio}-${mes}-${dia} ${hora}:${minuto}:${segundo}`;
}
