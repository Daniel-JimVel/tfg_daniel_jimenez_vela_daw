const express = require('express');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

const app = express();
const PORT = 3000;

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'beyblade_x',
    password: '12345',
    port: 5432
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: 'beyblade_x_secret',
    resave: false,
    saveUninitialized: false
}));

app.use(express.static(path.join(__dirname, 'public')));

function soloAdmin(req, res, next) {
    if (!req.session.usuario || !req.session.usuario.es_admin) {
        return res.json({ ok: false, mensaje: "No autorizado" });
    }
    next();
}

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/api/test-db', async (req, res) => {
    try {
        const result = await pool.query('SELECT NOW()');
        res.json({ ok: true, time: result.rows[0] });
    } catch (err) {
        res.json({ ok: false, error: err.message });
    }
});

app.post('/api/registro', async (req, res) => {
    const { nombre, email, password } = req.body;

    try {
        const existe = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (existe.rows.length > 0) {
            return res.json({ ok: false, mensaje: 'El email ya está registrado' });
        }

        const hash = await bcrypt.hash(password, 10);

        await pool.query(
            'INSERT INTO users (nombre, email, password_hash) VALUES ($1, $2, $3)',
            [nombre, email, hash]
        );

        const nuevoUsuario = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        const usuario_id = nuevoUsuario.rows[0].id;

        await pool.query(`
            CREATE TABLE IF NOT EXISTS inventario (
                id SERIAL PRIMARY KEY,
                usuario_id INTEGER REFERENCES users(id),
                pieza_id INTEGER REFERENCES piezas(id)
            );
        `);

        await pool.query(`
            INSERT INTO inventario (usuario_id, pieza_id)
            SELECT $1, id FROM piezas
            WHERE nombre IN (
                'Sword Dran', 'Scythe Incedio', 'Wizard Arrow', 'Helm Knight',
                '3-60', '4-60', '4-80', '3-80',
                'Flat', 'Tapper', 'Ball', 'Needle',
                'Proto Launcher'
            )
        `, [usuario_id]);

        res.json({ ok: true, mensaje: 'Usuario registrado correctamente' });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: 'Error en el registro' });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.json({ ok: false, mensaje: 'Email no encontrado' });
        }

        const usuario = result.rows[0];
        const coincide = await bcrypt.compare(password, usuario.password_hash);

        if (!coincide) {
            return res.json({ ok: false, mensaje: 'Contraseña incorrecta' });
        }

        req.session.usuario = {
            id: usuario.id,
            nombre: usuario.nombre,
            puntos_x: usuario.puntos_x,
            puntos_liga: usuario.puntos_liga,
            es_admin: usuario.es_admin
        };

        res.json({ ok: true, mensaje: 'Login correcto' });

    } catch (err) {
        res.json({ ok: false, mensaje: 'Error en el login' });
    }
});

app.get('/api/chequear-sesion', (req, res) => {
    if (req.session.usuario) {
        return res.json({ logueado: true, usuario: req.session.usuario });
    }
    res.json({ logueado: false });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ ok: true });
    });
});

app.get('/api/jugadores', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, nombre, puntos_liga 
            FROM users
            ORDER BY puntos_liga DESC, nombre ASC
        `);
        res.json({ ok: true, jugadores: result.rows });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener jugadores" });
    }
});

app.get('/api/piezas', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM piezas ORDER BY precio_x ASC');
        res.json({ ok: true, piezas: result.rows });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener piezas" });
    }
});

app.get('/api/inventario', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const usuario_id = req.session.usuario.id;

    try {
        const result = await pool.query(`
            SELECT p.id, p.nombre, p.imagen, p.tipo, p.precio_x
            FROM inventario i
            JOIN piezas p ON p.id = i.pieza_id
            WHERE i.usuario_id = $1
            ORDER BY p.tipo ASC, p.nombre ASC
        `, [usuario_id]);

        res.json({ ok: true, piezas: result.rows });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al obtener inventario" });
    }
});

app.post('/api/comprar-pieza', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const { pieza_id } = req.body;
    const usuario_id = req.session.usuario.id;

    try {
        const yaTiene = await pool.query(
            'SELECT id FROM inventario WHERE usuario_id = $1 AND pieza_id = $2',
            [usuario_id, pieza_id]
        );

        if (yaTiene.rows.length > 0) {
            return res.json({ ok: false, mensaje: "Ya tienes esta pieza" });
        }

        const pieza = await pool.query(
            'SELECT precio_x FROM piezas WHERE id = $1',
            [pieza_id]
        );

        if (pieza.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Pieza no encontrada" });
        }

        const precio = pieza.rows[0].precio_x;

        const usuario = await pool.query(
            'SELECT puntos_x FROM users WHERE id = $1',
            [usuario_id]
        );

        if (usuario.rows[0].puntos_x < precio) {
            return res.json({ ok: false, mensaje: "No tienes suficientes puntos X" });
        }

        await pool.query(
            'UPDATE users SET puntos_x = puntos_x - $1 WHERE id = $2',
            [precio, usuario_id]
        );

        await pool.query(
            'INSERT INTO inventario (usuario_id, pieza_id) VALUES ($1, $2)',
            [usuario_id, pieza_id]
        );

        const nuevosPuntos = await pool.query(
            'SELECT puntos_x FROM users WHERE id = $1',
            [usuario_id]
        );

        req.session.usuario.puntos_x = nuevosPuntos.rows[0].puntos_x;

        res.json({ ok: true, mensaje: "Pieza comprada con éxito" });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al comprar pieza" });
    }
});

app.get('/api/eventos', async (req, res) => {
    try {
        const eventos = await pool.query(`
            SELECT 
                e.*,
                (SELECT COUNT(*) FROM inscripciones i WHERE i.evento_id = e.id) AS inscritos,
                CASE
                    WHEN e.fecha < CURRENT_DATE THEN 'Finalizado'
                    WHEN e.fecha = CURRENT_DATE THEN 'En Proceso'
                    ELSE 'Abierto'
                END AS estado_calculado
            FROM eventos e
            ORDER BY fecha ASC
        `);
        res.json({ ok: true, eventos: eventos.rows });
    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al obtener eventos" });
    }
});

app.post('/api/inscribirse', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const { evento_id } = req.body;
    const usuario_id = req.session.usuario.id;

    try {
        const ev = await pool.query(
            `SELECT fecha FROM eventos WHERE id = $1`,
            [evento_id]
        );

        if (ev.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Evento no encontrado" });
        }

        const fecha = ev.rows[0].fecha;
        const hoy = new Date().toISOString().slice(0, 10);

        if (fecha <= hoy) {
            return res.json({ ok: false, mensaje: "No puedes inscribirte en un evento en proceso o finalizado" });
        }

        await pool.query(
            `INSERT INTO inscripciones (usuario_id, evento_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [usuario_id, evento_id]
        );

        res.json({ ok: true, mensaje: "Inscripción realizada" });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al inscribirse" });
    }
});

app.post('/api/cancelar-inscripcion', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const { evento_id } = req.body;
    const usuario_id = req.session.usuario.id;

    try {
        await pool.query(
            `DELETE FROM inscripciones WHERE usuario_id = $1 AND evento_id = $2`,
            [usuario_id, evento_id]
        );
        res.json({ ok: true });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al cancelar inscripción" });
    }
});

app.get('/api/evento/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const evento = await pool.query(
            `SELECT * FROM eventos WHERE id = $1`,
            [id]
        );

        if (evento.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Evento no encontrado" });
        }

        res.json({ ok: true, evento: evento.rows[0] });

    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener evento" });
    }
});

app.get('/api/inscritos/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const inscritos = await pool.query(
            `SELECT u.id, u.nombre, u.puntos_liga
             FROM inscripciones i
             JOIN users u ON u.id = i.usuario_id
             WHERE i.evento_id = $1
             ORDER BY u.puntos_liga DESC`,
            [id]
        );
        res.json({ ok: true, inscritos: inscritos.rows });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener inscritos" });
    }
});

app.post('/api/admin/crear-evento', soloAdmin, async (req, res) => {
    const { nombre, fecha, hora, lugar, notas } = req.body;

    try {
        await pool.query(
            `INSERT INTO eventos (nombre, fecha, hora, lugar, notas)
             VALUES ($1, $2, $3, $4, $5)`,
            [nombre, fecha, hora, lugar, notas]
        );
        res.json({ ok: true });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al crear evento" });
    }
});

app.post('/api/admin/editar-evento', soloAdmin, async (req, res) => {
    const { id, nombre, fecha, hora, lugar, notas, estado } = req.body;

    try {
        await pool.query(
            `UPDATE eventos
             SET nombre=$1, fecha=$2, hora=$3, lugar=$4, notas=$5, estado=$6
             WHERE id=$7`,
            [nombre, fecha, hora, lugar, notas, estado, id]
        );
        res.json({ ok: true });
    } catch (err) {
        res.json({ ok: false, mensaje: "Error al editar evento" });
    }
});

app.post('/api/admin/eliminar-evento', soloAdmin, async (req, res) => {
    const { id } = req.body;

    try {
        await pool.query(`DELETE FROM inscripciones WHERE evento_id=$1`, [id]);
        await pool.query(`DELETE FROM eventos WHERE id=$1`, [id]);
        res.json({ ok: true });
    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al eliminar evento" });
    }
});

app.post('/api/admin/guardar-resultados', soloAdmin, async (req, res) => {
    const { evento_id, resultados } = req.body;

    try {
        for (const r of resultados) {
            await pool.query(
                `UPDATE inscripciones
                 SET posicion = $1, victorias = $2
                 WHERE usuario_id = $3 AND evento_id = $4`,
                [r.posicion, r.victorias, r.usuario_id, evento_id]
            );

            let puntosX_base = 0;
            if (r.posicion === 1) puntosX_base = 20;
            if (r.posicion === 2) puntosX_base = 15;
            if (r.posicion === 3) puntosX_base = 10;
            if (r.posicion === 4) puntosX_base = 5;

            const puntosX_victorias = r.victorias * 10;
            const puntosLiga_victorias = r.victorias * 2;
            const totalX = puntosX_base + puntosX_victorias;
            const totalLiga = puntosLiga_victorias;

            await pool.query(
                `UPDATE users
                 SET puntos_x = puntos_x + $1,
                     puntos_liga = puntos_liga + $2
                 WHERE id = $3`,
                [totalX, totalLiga, r.usuario_id]
            );
        }

        res.json({ ok: true, mensaje: "Resultados guardados y puntos asignados" });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al guardar resultados" });
    }
});

app.post('/api/guardar-beyblade-activo', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const usuario_id = req.session.usuario.id;
    const { blade, ratchet, bit, lanzador, complemento1, complemento2 } = req.body;

    try {
        await pool.query(`
            INSERT INTO beyblade_activo (usuario_id)
            VALUES ($1)
            ON CONFLICT (usuario_id) DO NOTHING
        `, [usuario_id]);

        await pool.query(`
            UPDATE beyblade_activo
            SET 
                blade_id = $1,
                ratchet_id = $2,
                bit_id = $3,
                lanzador_id = $4,
                complemento1_id = $5,
                complemento2_id = $6
            WHERE usuario_id = $7
        `, [blade, ratchet, bit, lanzador, complemento1, complemento2, usuario_id]);

        res.json({ ok: true, mensaje: "Beyblade activo guardado correctamente" });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al guardar el beyblade activo" });
    }
});

app.get('/api/beyblade-activo', async (req, res) => {
    if (!req.session.usuario) {
        return res.json({ ok: false, mensaje: "Debes iniciar sesión" });
    }

    const usuario_id = req.session.usuario.id;

    try {
        const result = await pool.query(`
            SELECT *
            FROM beyblade_activo
            WHERE usuario_id = $1
        `, [usuario_id]);

        res.json({ ok: true, activo: result.rows[0] || {} });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al cargar beyblade activo" });
    }
});

app.get('/api/perfil-publico/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const usuario = await pool.query(`
            SELECT id, nombre, puntos_x, puntos_liga
            FROM users
            WHERE id = $1
        `, [id]);

        if (usuario.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Jugador no encontrado" });
        }

        const bey = await pool.query(`
            SELECT 
                b.blade_id, b.ratchet_id, b.bit_id,
                b.lanzador_id, b.complemento1_id, b.complemento2_id,
                (SELECT nombre FROM piezas WHERE id = b.blade_id) AS blade,
                (SELECT nombre FROM piezas WHERE id = b.ratchet_id) AS ratchet,
                (SELECT nombre FROM piezas WHERE id = b.bit_id) AS bit,
                (SELECT nombre FROM piezas WHERE id = b.lanzador_id) AS lanzador,
                (SELECT nombre FROM piezas WHERE id = b.complemento1_id) AS complemento1,
                (SELECT nombre FROM piezas WHERE id = b.complemento2_id) AS complemento2
            FROM beyblade_activo b
            WHERE usuario_id = $1
        `, [id]);

        res.json({
            ok: true,
            usuario: {
                ...usuario.rows[0],
                ranking: null,
                ...bey.rows[0]
            }
        });

    } catch (err) {
        console.error(err);
        res.json({ ok: false, mensaje: "Error al cargar perfil" });
    }
});

app.get('/api/jugador/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const result = await pool.query(
            'SELECT id, nombre, puntos_liga FROM users WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Jugador no encontrado" });
        }

        res.json({ ok: true, jugador: result.rows[0] });

    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener jugador" });
    }
});

app.get('/api/inventario/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const result = await pool.query(`
            SELECT p.id, p.nombre, p.imagen, p.tipo
            FROM inventario i
            JOIN piezas p ON p.id = i.pieza_id
            WHERE i.usuario_id = $1
            ORDER BY p.tipo ASC, p.nombre ASC
        `, [id]);

        res.json({ ok: true, piezas: result.rows });

    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener inventario" });
    }
});

app.get('/api/beyblade-activo/:id', async (req, res) => {
    const id = req.params.id;

    try {
        const result = await pool.query(`
            SELECT *
            FROM beyblade_activo
            WHERE usuario_id = $1
        `, [id]);

        if (result.rows.length === 0) {
            return res.json({ ok: false, mensaje: "Sin beyblade activo" });
        }

        res.json({ ok: true, activo: result.rows[0] });

    } catch (err) {
        res.json({ ok: false, mensaje: "Error al obtener beyblade activo" });
    }
});

app.listen(PORT, () => {
    console.log(`Servidor funcionando en http://localhost:${PORT}`);
});