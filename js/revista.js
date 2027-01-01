function verClave(id, btn) {
    var p = document.getElementById(id);
    if (p.type === "password") { p.type = "text"; btn.innerText = "Ocultar"; }
    else { p.type = "password"; btn.innerText = "Mostrar"; }
}

function mostrarVista(vista) {
    document.getElementById("msg-box").style.display = "none";
    document.getElementById("form-login").style.display = vista === "login" ? "block" : "none";
    document.getElementById("form-registro").style.display = vista === "registro" ? "block" : "none";
    document.getElementById("tab-login").className = vista === "login" ? "tab-btn activo" : "tab-btn";
    document.getElementById("tab-reg").className = vista === "registro" ? "tab-btn activo" : "tab-btn";
}

function mostrarMensaje(texto, tipo) {
    var box = document.getElementById("msg-box");
    box.className = "msg " + tipo;
    box.innerText = texto;
    box.style.display = "block";
}

iniciarFirebaseMrDiro().then(function(fb) {
    var auth = fb.auth, db = fb.db;
    auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);

    document.getElementById("form-login").onsubmit = function(e) {
        e.preventDefault();
        var btn = document.getElementById("btn-entrar");
        btn.disabled = true; btn.innerText = "Verificando...";
        var correo = document.getElementById("email").value.trim().toLowerCase();
        var clave = document.getElementById("pass").value.trim();

        auth.signInWithEmailAndPassword(correo, clave).then(function() {
            if (correo === ADMIN_PRINCIPAL) { location.href = "panel.html"; return; }
            return db.collection("usuarios").doc(correo).get().then(function(doc) {
                if (!doc.exists || doc.data().rol === "pendiente") {
                    auth.signOut();
                    mostrarMensaje("Tu cuenta aún está pendiente de aprobación por el administrador.", "err");
                    btn.disabled = false; btn.innerText = "Ingresar";
                } else if (doc.data().rol === "lector") {
                    location.href = "historial.html";
                } else {
                    location.href = "panel.html";
                }
            });
        }).catch(function() {
            mostrarMensaje("Correo o contraseña incorrectos.", "err");
            btn.disabled = false; btn.innerText = "Ingresar";
        });
    };

    document.getElementById("form-registro").onsubmit = function(e) {
        e.preventDefault();
        var btn = document.getElementById("btn-registrar");
        btn.disabled = true; btn.innerText = "Creando cuenta...";
        var nom = document.getElementById("reg-nombre").value.trim().toUpperCase();
        var correo = document.getElementById("reg-email").value.trim().toLowerCase();
        var clave = document.getElementById("reg-pass").value.trim();

        auth.createUserWithEmailAndPassword(correo, clave).then(function() {
            return db.collection("usuarios").doc(correo).set({ nombre: nom, correo: correo, rol: "pendiente" });
        }).then(function() {
            return auth.signOut();
        }).then(function() {
            document.getElementById("form-registro").reset();
            mostrarVista("login");
            mostrarMensaje("¡Registro enviado! Pide al administrador que active tus permisos.", "ok");
            btn.disabled = false; btn.innerText = "Solicitar Registro";
        }).catch(function(err) {
            var msg = err.code === "auth/email-already-in-use" ? "Ese correo ya está registrado." : "Error: " + err.message;
            mostrarMensaje(msg, "err");
            btn.disabled = false; btn.innerText = "Solicitar Registro";
        });
    };
});
