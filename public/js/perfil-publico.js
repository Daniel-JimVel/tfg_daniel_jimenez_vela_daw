function getID() {
    const params = new URLSearchParams(window.location.search);
    return params.get("id");
}

let jugador = null;
let inventario = [];

async function cargarPerfilPublico() {
    const id = getID();

    if (!id) {
        alert("ID de jugador no válido");
        window.location.href = "jugadores.html";
        return;
    }

    const res = await fetch(`/api/jugador/${id}`);
    const data = await res.json();

    if (!data.ok) {
        alert("Jugador no encontrado");
        window.location.href = "jugadores.html";
        return;
    }

    jugador = data.jugador;

    document.getElementById("perfilNombre").textContent = jugador.nombre;
    document.getElementById("perfilPuntosLiga").textContent = jugador.puntos_liga;

    await cargarRanking(id);
    await cargarInventarioJugador(id);
    await cargarBeybladeActivo(id);
}

async function cargarRanking(idJugador) {
    const res = await fetch('/api/jugadores');
    const data = await res.json();

    const pos = data.jugadores.findIndex(j => j.id == idJugador) + 1;
    document.getElementById("perfilRanking").textContent = "#" + pos;
}

async function cargarInventarioJugador(idJugador) {
    const res = await fetch(`/api/inventario/${idJugador}`);
    const data = await res.json();

    inventario = data.piezas;
}

async function cargarBeybladeActivo(idJugador) {
    const res = await fetch(`/api/beyblade-activo/${idJugador}`);
    const data = await res.json();

    if (!data.ok || !data.activo) return;

    const activo = data.activo;
    const buscar = (id) => inventario.find(p => p.id === id);

    const seleccion = {
        blade: buscar(activo.blade_id),
        ratchet: buscar(activo.ratchet_id),
        bit: buscar(activo.bit_id),
        lanzador: buscar(activo.lanzador_id),
        complemento1: buscar(activo.complemento1_id),
        complemento2: buscar(activo.complemento2_id)
    };

    actualizarPreview(seleccion);
}

function actualizarPreview(sel) {
    const tipos = ["Blade", "Ratchet", "Bit", "Lanzador", "Complemento1", "Complemento2"];

    tipos.forEach(t => {
        const key = t.toLowerCase();
        const pieza = sel[key];

        document.getElementById(`preview${t}Nombre`).textContent = pieza ? pieza.nombre : "--";
        document.getElementById(`preview${t}Img`).src = pieza ? pieza.imagen : "";
    });
}

document.addEventListener("DOMContentLoaded", cargarPerfilPublico);