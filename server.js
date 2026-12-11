import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import authRouter from './src/routes/auth.router.js';
import empleadosRouter from './src/routes/empleados.router.js';
import asistenciasRouter from './src/routes/asistencias.router.js';
import departamentosRouter from './src/routes/departamentos.route.js';
import puestosRouter from './src/routes/puesto.route.js';
import conceptosRouter from './src/routes/conceptos-nomina.route.js';
import planillasRouter from './src/routes/planillas.route.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// RNF-03: toda la configuración y credenciales se leen desde .env
dotenv.config({ path: resolve(__dirname, '.env') });

const app = express();

// Seguridad HTTP básica y CORS configurable.
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== '*'
        ? process.env.CORS_ORIGIN.split(',').map((origen) => origen.trim())
        : '*'
}));

app.use(express.json({ limit: '100kb' }));

// Ruta pública de salud para verificar que el servidor está arriba.
app.get('/api/health', (req, res) => {
    res.json({ estado: 'OK', servicio: 'sistema_control_planilla' });
});

app.use('/api/auth', authRouter);
app.use('/api/empleados', empleadosRouter);
app.use('/api/asistencias', asistenciasRouter);
app.use('/api/departamentos', departamentosRouter);
app.use('/api/puestos', puestosRouter);
app.use('/api/conceptos-nomina', conceptosRouter);
app.use('/api/planillas', planillasRouter);

app.use((req, res) => {
    res.status(404).json({ mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ mensaje: 'El cuerpo de la petición no es un JSON válido.' });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({ mensaje: 'El cuerpo de la petición es demasiado grande.' });
    }

    console.error('Error no controlado:', error);
    return res.status(500).json({ mensaje: 'Error interno del servidor.' });
});

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => console.log(`http://${HOST === '0.0.0.0' ? '192.168.24.174' : HOST}:${PORT}`));
