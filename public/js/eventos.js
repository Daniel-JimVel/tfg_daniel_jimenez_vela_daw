async function cargarEventos() {
    const res = await fetch('/api/eventos');
    const data = await res.json();

    const contenedor = document.getElementById('listaEventos');

    if (!data.ok) {
        contenedor.innerHTML = `<p class="lista-vacia">Error al cargar eventos</p>`;
        return;
    }

    const eventos = data.eventos;

    if (eventos.length === 0) {
        contenedor.innerHTML = `<p class="lista-vacia">No hay eventos disponibles</p>`;
        return;
    }

    contenedor.innerHTML = "";

    eventos.forEach(ev => {
        const color =
            ev.estado_calculado === "Abierto" ? "var(--primary)" :
            ev.estado_calculado === "En Proceso" ? "yellow" :
            "red";

        const botonInscribir =
            ev.estado_calculado === "Abierto"
            ? `<button class="btn-principal" onclick="event.stopPropagation(); inscribirse(${ev.id})">Inscribirme</button>`
            : `<button class="btn-principal" disabled style="opacity:0.5; cursor:not-allowed;">${ev.estado_calculado}</button>`;

        contenedor.innerHTML += `
            <div class="evento-card" style="border-left: 4px solid ${color}; cursor: pointer;"
                 onclick="window.location.href='evento.html?id=${ev.id}'">
                <div class="evento-info">
                    <h3 class="evento-nombre">${ev.nombre}</h3>
                    <p class="evento-meta">${new Date(ev.fecha).toLocaleDateString("es-ES")} — ${ev.hora}</p>
                    <p class="evento-meta">${ev.lugar}</p>
                    <p class="evento-meta">Inscritos: ${ev.inscritos}</p>
                    <p class="evento-meta" style="color:${color}; font-weight:bold;">
                        Estado: ${ev.estado_calculado}
                    </p>
                </div>
                ${botonInscribir}
            </div>
        `;
    });
}

async function inscribirse(id) {
    const res = await fetch('/api/inscribirse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evento_id: id })
    });

    const data = await res.json();

    alert(data.mensaje || (data.ok ? "Inscripción realizada" : "Error"));
    cargarEventos();
}

cargarEventos();