function cambiarOpciones() {
    var s = document.getElementById("unidad").value;
    var c = document.getElementById("bloque-camioneta");
    var m = document.getElementById("bloque-moto");
    var p = document.getElementById("campo-placa");
    var ip = document.getElementById("placa");

    c.style.display = "none";
    m.style.display = "none";

    if (s === "Camioneta") { c.style.display = "block"; p.style.display = "block"; ip.required = true; }
    else if (s === "Moto") { m.style.display = "block"; p.style.display = "block"; ip.required = true; }
    else { p.style.display = "none"; ip.required = false; ip.value = ""; }
}

function copiarCanvasPortapapeles(canvas) {
    if (navigator.clipboard && window.ClipboardItem) {
        canvas.toBlob(function(blob) {
            navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function() {
                document.getElementById("estado-copia").innerText = "✓ Imagen copiada al portapapeles (lista para pegar en WhatsApp)";
            }).catch(function() {
                document.getElementById("estado-copia").innerText = "✓ Constancia generada (usa Copiar Imagen o Descargar PNG)";
            });
        });
    }
}

function generarImagenConstancia(datos) {
    var canvas = document.getElementById("canvas-constancia"), ctx = canvas.getContext("2d");

    function dibujarContenido() {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#060b19";
        ctx.fillRect(0, 0, 600, 390);

        // Escudo UNITIC como marca de agua centrada en el fondo
        if (escudoImg.complete && escudoImg.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = 0.22;
            var altoEscudo = 215;
            var anchoEscudo = (escudoImg.naturalWidth / escudoImg.naturalHeight) * altoEscudo;
            ctx.drawImage(escudoImg, (600 - anchoEscudo) / 2, 132, anchoEscudo, altoEscudo);
            ctx.restore();
        }

        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, 580, 370);

        ctx.fillStyle = "#0f172a";
        ctx.fillRect(14, 14, 572, 68);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 17px Segoe UI, sans-serif";
        ctx.fillText("ST3 PNP Dante RUIZ ORTIZ", 26, 55);
        ctx.fillStyle = "#22d3ee";
        ctx.font = "bold 13px Segoe UI, sans-serif";
        ctx.fillText("CONSTANCIA DE REVISTA OPERATIVA", 315, 54);

        ctx.fillStyle = "#0c2e2b";
        ctx.fillRect(30, 98, 540, 38);
        ctx.fillStyle = "#10b981";
        ctx.font = "bold 16px Segoe UI, sans-serif";
        ctx.fillText("✓ REVISTA PASADA CONFORME • " + datos.fecha_hora, 45, 123);

        var filas = [
            ["UNIDAD PNP:", datos.dependencia],
            ["EFECTIVO POLICIAL:", datos.nombres + " (CIP: " + datos.cip + ")"],
            ["VEHÍCULO / PLACA:", datos.unidad + " • " + datos.placa],
            ["EQUIPO DE RADIO:", datos.tipo_radio + " | Serie: " + datos.serie_radio + " | ISSI: " + datos.issi_radio],
            ["ESTADO / NOVEDAD:", datos.estado_radio + " • " + datos.novedades]
        ];
        var y = 168;
        for (var i = 0; i < filas.length; i++) {
            ctx.fillStyle = "#22d3ee";
            ctx.font = "bold 13px Segoe UI, sans-serif";
            ctx.fillText(filas[i][0], 30, y);
            ctx.fillStyle = "#f8fafc";
            ctx.font = "14px Segoe UI, sans-serif";
            ctx.fillText(filas[i][1].substring(0, 50), 205, y);
            y += 38;
        }
        ctx.fillStyle = "#94a3b8";
        ctx.font = "12px Segoe UI, sans-serif";
        ctx.fillText("Soporte Técnico Unitic La Libertad • By Mr. Diro", 30, 362);

        copiarCanvasPortapapeles(canvas);
        document.getElementById("btn-copiar-img").onclick = function() { copiarCanvasPortapapeles(canvas); };
        document.getElementById("btn-descargar-img").onclick = function() {
            var a = document.createElement("a"); a.href = canvas.toDataURL("image/png"); a.download = "Constancia_" + datos.cip + ".png"; a.click();
        };

        var tel = datos.celular.replace(/\D/g, "");
        if (tel.length === 9) tel = "51" + tel;
        var txt = encodeURIComponent("Hola " + datos.nombres + ", adjunto la constancia de tu Revista Operativa pasada hoy (" + datos.fecha_hora + ") en " + datos.dependencia + ". Atte. ST3 PNP Dante RUIZ ORTIZ");
        var wspHost = ["wa", "me"].join(".");
        var btnWsp = document.getElementById("btn-wsp-img");
        btnWsp.href = "https://" + wspHost + "/" + tel + "?text=" + txt;
        btnWsp.onclick = function() { copiarCanvasPortapapeles(canvas); };
        document.getElementById("caja-constancia").style.display = "block";
    }

    var escudoImg = new Image();
    escudoImg.onload = dibujarContenido;
    escudoImg.onerror = dibujarContenido;
    escudoImg.src = "img/unitic.png";
}

iniciarFirebaseMrDiro().then(function(fb) {
    var auth = fb.auth, db = fb.db;

    auth.onAuthStateChanged(function(u) {
        if (!u) { location.href = "revista.html"; return; }
        var correo = u.email.toLowerCase();
        if (correo === ADMIN_PRINCIPAL) {
            document.getElementById("btn-usuarios").style.display = "inline-flex";
        } else {
            db.collection("usuarios").doc(correo).get().then(function(doc) {
                if (!doc.exists || doc.data().rol === "lector" || doc.data().rol === "pendiente") { location.href = "historial.html"; }
                else if (doc.data().rol === "admin") { document.getElementById("btn-usuarios").style.display = "inline-block"; }
            });
        }
    });

    document.getElementById("btn-salir").onclick = function() { auth.signOut().then(function() { location.href = "revista.html"; }); };

    document.getElementById("form-revista").onsubmit = function(e) {
        e.preventDefault();
        var b = document.getElementById("btn-guardar"), ok = document.getElementById("alerta-ok");
        b.disabled = true; b.innerText = "Guardando..."; ok.style.display = "none";

        var u = document.getElementById("unidad").value;
        var pl = (u === "Camioneta" || u === "Moto") ? document.getElementById("placa").value.trim().toUpperCase() : "N/A";
        var acc = "No aplica";
        if (u === "Camioneta") { acc = "Circulina: " + c_circulina.value + " | Sirena: " + c_sirena.value + " | Parlante: " + c_parlante.value + " | Neblineros: " + c_neblineros.value + " | Micrófono: " + c_microfono.value; }
        else if (u === "Moto") { acc = "Circ. Delantera: " + m_circ_del.value + " | Circ. Posterior: " + m_circ_post.value + " | Micrófono: " + m_microfono.value + " | Control: " + m_control.value; }

        var d = new Date();
        var fh = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getFullYear()).slice(-2) + "  " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");

        var registro = {
            fecha_hora: fh,
            dependencia: dependencia.value.trim().toUpperCase(),
            placa: pl,
            cip: cip.value.trim(),
            unidad: u,
            nombres: nombres.value.trim().toUpperCase(),
            celular: celular.value.trim(),
            accesorios: acc,
            tipo_radio: document.getElementById("tipo-radio").value,
            serie_radio: document.getElementById("serie-radio").value.trim().toUpperCase(),
            issi_radio: document.getElementById("issi-radio").value.trim(),
            estado_radio: document.getElementById("estado-radio").value,
            novedades: document.getElementById("novedades-radio").value.trim() || "Sin novedad",
            ts: firebase.firestore.FieldValue.serverTimestamp()
        };

        db.collection("revistas_mrdiro").add(registro).then(function() {
            generarImagenConstancia(registro);
            document.getElementById("form-revista").reset();
            cambiarOpciones();
            b.disabled = false; b.innerText = "Guardar Revista";
            ok.style.display = "block";
            setTimeout(function() { ok.style.display = "none"; }, 4000);
        }).catch(function(err) {
            alert("Error: " + err.message);
            b.disabled = false; b.innerText = "Guardar Revista";
        });
    };
});
