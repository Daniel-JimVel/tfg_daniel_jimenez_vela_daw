async function cargarSesion() {
    const cont = document.getElementById("sesionUsuario");

    try {
        const res = await fetch('/api/chequear-sesion');
        const data = await res.json();

        if (!data.logueado) {
            cont.innerHTML = `
                <a href="registro.html">Registro</a>
                <a href="login.html">Login</a>
            `;
            return;
        }

        const u = data.usuario;

        cont.innerHTML = `
            <a href="perfil.html">${u.nombre}</a>
            <span class="puntos-x">⭐ ${u.puntos_x} X</span>
        `;
    } catch (err) {
        cont.innerHTML = "Error";
    }
}

cargarSesion();

document.getElementById('formRegistro').addEventListener('submit', async (e) => {
    e.preventDefault();

    const form = e.target;
    const datos = {
        nombre: form.nombre.value,
        email: form.email.value,
        password: form.password.value
    };

    const res = await fetch('/api/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });

    const data = await res.json();
    const msg = document.getElementById('mensajeError');

    if (!data.ok) {
        msg.textContent = data.mensaje;
        return;
    }

    msg.style.color = "#00ff55";
    msg.textContent = "Registro exitoso. Redirigiendo...";

    setTimeout(() => {
        window.location.href = "login.html";
    }, 1500);
});