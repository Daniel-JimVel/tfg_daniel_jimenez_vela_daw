let usuario = null;
let inventario = [];
let seleccion = {
    blade: null,
    ratchet: null,
    bit: null,
    lanzador: null,
    complemento1: null,
    complemento2: null
};

async function cargarPerfil() {
    const res = await fetch('/api/chequear-sesion');
    const data = await res.json();

    if (!data.logueado) {
        alert("Debes iniciar sesión");
        window.location.href = "index.html";
        return;
    }

    usuario = data.usuario;

    document.getElementById("perfilNombre").textContent = usuario.nombre;
    document.getElementById("perfilPuntosX").textContent = usuario.puntos_x;
    document.getElementById("perfilPuntosLiga").textContent = usuario.puntos_liga;

    await cargarRanking();
    await cargarInventario();
    await cargarBeybladeActivo();
    activarDesplegables();
}

async function cargarRanking() {
    const res = await fetch('/api/jugadores');
    const data = await res.json();

    const pos = data.jugadores.findIndex(j => j.id === usuario.id) + 1;
    document.getElementById("perfilRanking").textContent = "#" + pos;
}

async function cargarInventario() {
    const res = await fetch('/api/inventario');
    const data = await res.json();

    inventario = data.piezas;
    cargarListas();
}

function cargarListas() {
    cargarLista("blade", "listaBlade");
    cargarLista("ratchet", "listaRatchet");
    cargarLista("bit", "listaBit");
    cargarLista("lanzador", "listaLanzador");
    cargarLista("complemento", "listaComplemento1");
    cargarLista("complemento", "listaComplemento2");
}

function cargarLista(tipo, idLista) {
    const cont = document.getElementById(idLista);
    cont.innerHTML = "";

    const piezas = inventario.filter(p => p.tipo === tipo);

    piezas.forEach(p => {
        const btn = document.createElement("button");
        btn.classList.add("pieza-item");
        btn.textContent = p.nombre;

        btn.addEventListener("click", () => {
            const key = idLista.replace("lista", "").toLowerCase();
            seleccion[key] = p;
            actualizarPreview();
        });

        cont.appendChild(btn);
    });
}

function activarDesplegables() {
    const botones = document.querySelectorAll(".selector-btn");

    botones.forEach(boton => {
        boton.addEventListener("click", () => {
            const tipo = boton.dataset.tipo;
            const lista = document.getElementById("lista" + capitalizar(tipo));

            document.querySelectorAll(".selector-lista").forEach(l => {
                if (l !== lista) l.classList.add("oculto");
            });

            lista.classList.toggle("oculto");
        });
    });
}

function capitalizar(texto) {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function actualizarPreview() {
    const tipos = ["Blade", "Ratchet", "Bit", "Lanzador", "Complemento1", "Complemento2"];

    tipos.forEach(t => {
        const key = t.toLowerCase();
        const pieza = seleccion[key];

        document.getElementById(`preview${t}Nombre`).textContent = pieza ? pieza.nombre : "--";
        document.getElementById(`preview${t}Img`).src = pieza ? pieza.imagen : "";
    });
}

document.getElementById("btnGuardarActivo").addEventListener("click", async () => {
    const body = {
        blade: seleccion.blade?.id || null,
        ratchet: seleccion.ratchet?.id || null,
        bit: seleccion.bit?.id || null,
        lanzador: seleccion.lanzador?.id || null,
        complemento1: seleccion.complemento1?.id || null,
        complemento2: seleccion.complemento2?.id || null
    };

    await fetch('/api/guardar-beyblade-activo', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    alert("Beyblade activo guardado");
});

async function cargarBeybladeActivo() {
    const res = await fetch('/api/beyblade-activo');
    const data = await res.json();

    if (!data.ok || !data.activo) return;

    const activo = data.activo;
    const buscar = (id) => inventario.find(p => p.id === id);

    seleccion.blade = buscar(activo.blade_id);
    seleccion.ratchet = buscar(activo.ratchet_id);
    seleccion.bit = buscar(activo.bit_id);
    seleccion.lanzador = buscar(activo.lanzador_id);
    seleccion.complemento1 = buscar(activo.complemento1_id);
    seleccion.complemento2 = buscar(activo.complemento2_id);

    actualizarPreview();
}

document.getElementById("btnCerrarSesion").addEventListener("click", async () => {
    try {
        const res = await fetch("/api/logout", { method: "POST" });

        if (res.ok) {
            window.location.href = "index.html";
            return;
        }

        alert("No se pudo cerrar sesión");
    } catch (err) {
        alert("Error al cerrar sesión");
    }
});

document.addEventListener("DOMContentLoaded", cargarPerfil);