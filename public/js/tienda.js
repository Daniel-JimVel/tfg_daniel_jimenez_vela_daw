let usuario = null;
let piezasGlobal = [];
let categoriaActual = "blade";

async function cargarSesion() {
    const res = await fetch('/api/chequear-sesion');
    const data = await res.json();
    if (data.logueado) usuario = data.usuario;
}

async function cargarPiezas() {
    const res = await fetch('/api/piezas');
    const data = await res.json();

    if (!data.ok) {
        document.getElementById("listaPiezas").innerHTML = "<p>Error al cargar piezas</p>";
        return;
    }

    piezasGlobal = data.piezas;
    pintarPiezas();
}

function pintarPiezas() {
    const cont = document.getElementById("listaPiezas");
    cont.innerHTML = "";

    const texto = document.getElementById("buscador").value.toLowerCase();

    const filtradas = piezasGlobal.filter(p =>
        p.tipo === categoriaActual &&
        p.nombre.toLowerCase().includes(texto)
    );

    if (filtradas.length === 0) {
        cont.innerHTML = "<p>No hay piezas disponibles</p>";
        return;
    }

    filtradas.forEach(p => {
        const puedeComprar = usuario && usuario.puntos_x >= p.precio_x;
        const color = puedeComprar ? "green" : "red";

        cont.innerHTML += `
            <div class="pieza-card">
                <img src="${p.imagen}" class="pieza-img">
                <h3>${p.nombre}</h3>
                <p>${p.precio_x} puntos X</p>
                <button class="btn-comprar" style="background:${color}" onclick="comprar(${p.id}, ${p.precio_x})">
                    Comprar
                </button>
            </div>
        `;
    });
}

async function comprar(id, precio) {
    if (!usuario) return alert("Debes iniciar sesión");
    if (usuario.puntos_x < precio) return alert("No tienes suficientes puntos X");

    const res = await fetch('/api/comprar-pieza', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pieza_id: id })
    });

    const data = await res.json();
    alert(data.mensaje);

    if (data.ok) {
        usuario.puntos_x -= precio;
        actualizarHeaderPuntos(usuario.puntos_x);
        pintarPiezas();
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    await cargarSesion();
    await cargarPiezas();

    document.getElementById("buscador").addEventListener("input", pintarPiezas);

    document.querySelectorAll(".subheader-tienda button").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".subheader-tienda button").forEach(b => b.classList.remove("activo"));
            btn.classList.add("activo");
            categoriaActual = btn.dataset.cat;
            pintarPiezas();
        });
    });

    document.querySelector(`button[data-cat="${categoriaActual}"]`).classList.add("activo");
});