import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Carga el .env una sola vez para que cualquier módulo de autenticación
// tenga disponibles el secreto y el tiempo de expiración.
dotenv.config({ path: resolve(__dirname, '../../.env') });

export const JWT_SECRET = process.env.JWT_SECRET;
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error(
        'JWT_SECRET no está definido o tiene menos de 32 caracteres. ' +
        'Configúralo en el archivo .env antes de iniciar el servidor.'
    );
}
