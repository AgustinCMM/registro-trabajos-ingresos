import { createServer } from 'node:http';
import { type } from 'arktype';
import service from './service.mjs';
const { db } = service.load();
const fecha = /\d{4}-\d{2}-\d{2}/;
const trabajoInput = type({
    titulo: 'string',
    cliente: 'string',
    fecha,
});
const ingresoInput = type({
    trabajoId: 'number.integer',
    concepto: 'string',
    monto: 'string',
    fecha,
});
function escapeHtml(value) {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}
function json(res, status, body) {
    const payload = JSON.stringify(body);
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'content-length': Buffer.byteLength(payload),
    });
    res.end(payload);
}
function leerCuerpo(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', (chunk) => {
            body += chunk;
        });
        req.on('end', () => resolve(body));
        req.on('error', reject);
    });
}
async function paginaInicio(res) {
    const trabajos = await db.client.orm.public.Trabajo.orderBy((t) => t.id.desc()).limit(50).all();
    const total = await db.client.orm.public.Ingreso.aggregate((a) => ({ sum: a.sum('monto') }));
    const filas = trabajos
        .map((t) => `<tr><td>${t.id}</td><td>${escapeHtml(t.titulo)}</td><td>${escapeHtml(t.cliente)}</td><td>${escapeHtml(t.fecha)}</td></tr>`)
        .join('\n');
    const pagina = `<!doctype html>
<html lang="es">
  <head><meta charset="utf-8"><title>Registro de trabajos e ingresos</title></head>
  <body>
    <h1>Registro de trabajos e ingresos</h1>
    <p>Trabajos registrados: ${trabajos.length}. Ingresos totales: ${total.sum ?? '0'}.</p>
    <table border="1">
      <thead><tr><th>Id</th><th>T&iacute;tulo</th><th>Cliente</th><th>Fecha</th></tr></thead>
      <tbody>${filas}</tbody>
    </table>
    <p>API: <code>GET /api/trabajos</code>, <code>POST /api/trabajos</code>, <code>POST /api/ingresos</code>, <code>GET /salud</code>.</p>
  </body>
</html>`;
    res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-length': Buffer.byteLength(pagina),
    });
    res.end(pagina);
}
const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const ruta = url.pathname;
    try {
        if (req.method === 'GET' && ruta === '/salud') {
            json(res, 200, { ok: true });
            return;
        }
        if (req.method === 'GET' && ruta === '/') {
            await paginaInicio(res);
            return;
        }
        if (req.method === 'GET' && ruta === '/api/trabajos') {
            const trabajos = await db.client.orm.public.Trabajo
                .select('id', 'titulo', 'cliente', 'fecha', 'creadoEl')
                .orderBy((t) => t.id.desc())
                .limit(100)
                .all();
            json(res, 200, { trabajos });
            return;
        }
        if (req.method === 'POST' && ruta === '/api/trabajos') {
            const cuerpo = trabajoInput(JSON.parse(await leerCuerpo(req)));
            if (cuerpo instanceof type.errors) {
                json(res, 400, { error: cuerpo.summary });
                return;
            }
            const trabajo = await db.client.orm.public.Trabajo.create(cuerpo);
            json(res, 201, { trabajo });
            return;
        }
        const detalle = ruta.match(/^\/api\/trabajos\/(\d+)$/);
        if (req.method === 'GET' && detalle) {
            const id = Number(detalle[1]);
            const trabajo = await db.client.orm.public.Trabajo.first({ id });
            if (!trabajo) {
                json(res, 404, { error: 'trabajo no encontrado' });
                return;
            }
            const ingresos = await db.client.orm.public.Ingreso
                .where({ trabajoId: id })
                .orderBy((i) => i.fecha.desc())
                .all();
            json(res, 200, { trabajo, ingresos });
            return;
        }
        if (req.method === 'POST' && ruta === '/api/ingresos') {
            const cuerpo = ingresoInput(JSON.parse(await leerCuerpo(req)));
            if (cuerpo instanceof type.errors) {
                json(res, 400, { error: cuerpo.summary });
                return;
            }
            const trabajo = await db.client.orm.public.Trabajo.first({ id: cuerpo.trabajoId });
            if (!trabajo) {
                json(res, 404, { error: 'trabajo no encontrado' });
                return;
            }
            const ingreso = await db.client.orm.public.Ingreso.create(cuerpo);
            json(res, 201, { ingreso });
            return;
        }
        json(res, 404, { error: 'ruta no encontrada' });
    }
    catch (error) {
        console.error('error atendiendo', req.method, ruta, error);
        if (!res.headersSent) {
            json(res, 500, { error: 'error interno' });
        }
        else {
            res.end();
        }
    }
});
const port = service.port();
server.listen(port, '0.0.0.0', () => {
    console.log(`registro-trabajos-ingresos escuchando en 0.0.0.0:${port}`);
});
