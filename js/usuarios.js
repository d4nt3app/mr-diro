var dbRef = null;

iniciarFirebaseMrDiro().then(function(fb) {
    dbRef = fb.db;

    fb.auth.onAuthStateChanged(function(u) {
        if (!u) { location.href = "revista.html"; return; }
        var correo = u.email.toLowerCase();
        if (correo !== ADMIN_PRINCIPAL) {
            dbRef.collection("usuarios").doc(correo).get().then(function(doc) {
                if (!doc.exists || doc.data().rol !== "admin") location.href = "historial.html";
            });
        }
    });

    document.getElementById("form-permiso").onsubmit = function(e) {
        e.preventDefault();
        var c = document.getElementById("correo-user").value.trim().toLowerCase();
        var r = document.getElementById("rol-user").value;
        dbRef.collection("usuarios").doc(c).set({ correo: c, rol: r }, { merge: true }).then(function() {
            document.getElementById("form-permiso").reset();
        });
    };

    dbRef.collection("usuarios").onSnapshot(function(snap) {
        var cont = document.getElementById("lista-usuarios");
        cont.innerHTML = "<div class='fila'><div><strong>" + ADMIN_PRINCIPAL + "</strong></div><div><span class='rol-tag r-admin'>Admin Principal</span></div></div>";
        snap.forEach(function(doc) {
            var d = doc.data();
            if (d.correo === ADMIN_PRINCIPAL) return;
            var cls = d.rol === "admin" ? "r-admin" : (d.rol === "editor" ? "r-editor" : (d.rol === "lector" ? "r-lector" : "r-pend"));
            var txt = d.rol === "admin" ? "Administrador" : (d.rol === "editor" ? "Modificar y Registrar" : (d.rol === "lector" ? "Solo Vista" : "Pendiente"));
            var nombreInfo = d.nombre ? " <span style='color:#94a3b8;font-size:12px'>(" + d.nombre + ")</span>" : "";
            var div = document.createElement("div");
            div.className = "fila";
            div.innerHTML = "<div>" + d.correo + nombreInfo + "</div><div style='display:flex;gap:8px;align-items:center'><span class='rol-tag " + cls + "'>" + txt + "</span><button class='btn-del' onclick=\"quitarPermiso('" + d.correo + "')\">Quitar</button></div>";
            cont.appendChild(div);
        });
    });
});

window.quitarPermiso = function(c) {
    if (confirm("¿Quitar acceso a " + c + "?")) dbRef.collection("usuarios").doc(c).delete();
};
