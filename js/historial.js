var MESES = ["ENERO","FEBRERO","MARZO","ABRIL","MAYO","JUNIO","JULIO","AGOSTO","SEPTIEMBRE","OCTUBRE","NOVIEMBRE","DICIEMBRE"];
var mapaRegistros = {}, todosLosRegistros = [], registrosParaExcel = [];
var limiteVisible = 60, dbRef = null, puedeEditar = false;

function formatearHoraLimpia(t) {
    if (!t) return "---";
    var limpio = t.replace(/(\d{1,2}:\d{2}):\d{2}/, "$1").replace(/\s*[ap]\.?\s*m\.?/i, "").trim();
    return limpio.replace(/(\d{1,2}\/\d{1,2}\/)\d{2}(\d{2})/, "$1$2").replace(/\s+/, "  ");
}

function obtenerClaveMes(textoFecha) {
    if (!textoFecha) return "";
    var m = textoFecha.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (!m) return "";
    var mes = m[2].padStart(2, "0");
    var anio = m[3].length === 2 ? "20" + m[3] : m[3];
    return anio + "-" + mes;
}

function claseEstado(e) { return e === "OPE" ? "b-op" : (e === "INOP" ? "b-in" : (e === "INTERNADO" ? "b-it" : "b-pe")); }
function resaltarInopHTML(t) { return t ? t.replace(/\b(INOP|NO EST[AÁ])\b/gi, "<span style='color:#ef4444;font-weight:800'>$1</span>") : "No aplica"; }

function inicializarSelectorMeses() {
    var sel = document.getElementById("filtro-mes"), hoy = new Date();
    for (var i = 0; i < 12; i++) {
        var f = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
        var opt = document.createElement("option");
        opt.value = f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0");
        opt.textContent = MESES[f.getMonth()] + " " + f.getFullYear() + (i === 0 ? " (Actual)" : "");
        sel.appendChild(opt);
    }
    var optTodos = document.createElement("option");
    optTodos.value = "ANUAL"; optTodos.textContent = "TODO EL AÑO (12 MESES)";
    sel.appendChild(optTodos);
}

inicializarSelectorMeses();

iniciarFirebaseMrDiro().then(function(fb) {
    dbRef = fb.db;
    document.getElementById("btn-salir").onclick = function() { fb.auth.signOut().then(function() { location.href = "revista.html"; }); };

    fb.auth.onAuthStateChanged(function(u) {
        if (!u) { location.href = "revista.html"; return; }
        var correo = u.email.toLowerCase();
        if (correo === ADMIN_PRINCIPAL) {
            puedeEditar = true;
            document.getElementById("btn-nuevo").style.display = "flex";
            escucharRegistros(true);
        } else {
            dbRef.collection("usuarios").doc(correo).get().then(function(doc) {
                if (!doc.exists || doc.data().rol === "pendiente") { fb.auth.signOut().then(function() { location.href = "revista.html"; }); return; }
                var rol = doc.data().rol;
                puedeEditar = (rol === "admin" || rol === "editor");
                if (puedeEditar) { document.getElementById("btn-nuevo").style.display = "inline-block"; }
                else { document.getElementById("cabecera-tabla").classList.add("solo-vista"); document.getElementById("col-acciones").style.display = "none"; }
                escucharRegistros(rol === "admin");
            });
        }
    });
});

function escucharRegistros(esAdmin) {
    var haceUnAnio = new Date();
    haceUnAnio.setFullYear(haceUnAnio.getFullYear() - 1);

    dbRef.collection("revistas_mrdiro").orderBy("ts", "desc").onSnapshot(function(snap) {
        mapaRegistros = {}; todosLosRegistros = [];
        snap.forEach(function(doc) {
            var d = doc.data(); d._id = doc.id;
            if (d.ts && d.ts.toDate && d.ts.toDate() < haceUnAnio) {
                if (esAdmin) dbRef.collection("revistas_mrdiro").doc(doc.id).delete();
                return;
            }
            mapaRegistros[doc.id] = d;
            todosLosRegistros.push(d);
        });
        renderizarTabla();
    });
}

function renderizarTabla() {
    var cont = document.getElementById("lista"), pag = document.getElementById("zona-paginacion"), aviso = document.getElementById("aviso-busqueda");
    var selMes = document.getElementById("filtro-mes"), mesElegido = selMes.value;
    var filtro = document.getElementById("input-buscar").value.trim().toUpperCase();

    var filtrados = filtro ? todosLosRegistros.filter(function(d) {
        return (d.placa||"").indexOf(filtro) !== -1 || (d.cip||"").indexOf(filtro) !== -1 || (d.dependencia||"").indexOf(filtro) !== -1 || (d.nombres||"").indexOf(filtro) !== -1 || (d.serie_radio||"").indexOf(filtro) !== -1 || (d.issi_radio||"").indexOf(filtro) !== -1;
    }) : (mesElegido === "ANUAL" ? todosLosRegistros : todosLosRegistros.filter(function(d) { return obtenerClaveMes(d.fecha_hora) === mesElegido; }));

    aviso.style.display = filtro ? "block" : "none";
    if (filtro) aviso.innerText = "Historial anual para '" + filtro + "': " + filtrados.length + " revista(s) en los últimos 12 meses.";
    document.getElementById("etiqueta-periodo").innerText = filtro ? "Búsqueda Anual" : selMes.options[selMes.selectedIndex].text;
    registrosParaExcel = filtrados;
    document.getElementById("total-contador").innerText = filtrados.length;

    if (!filtrados.length) { cont.innerHTML = "<div style='padding:20px;text-align:center;color:#94a3b8'>No hay revistas registradas en este periodo.</div>"; pag.innerHTML = ""; return; }

    var mostrar = filtro ? filtrados : filtrados.slice(0, limiteVisible);
    var claseFila = puedeEditar ? "fila" : "fila solo-vista";
    var buffer = new Array(mostrar.length);

    for (var i = 0; i < mostrar.length; i++) {
        var d = mostrar[i];
        var botones = puedeEditar ? "<div class='acciones'><button type='button' class='btn-ico btn-editar' title='Editar' onclick=\"abrirModalEditar('" + d._id + "')\">✎</button><button type='button' class='btn-ico btn-eliminar' title='Eliminar' onclick=\"eliminarRegistro('" + d._id + "')\">✕</button></div>" : "";
        buffer[i] = "<div class='" + claseFila + "'><div class='num'>" + (i+1) + "</div><div class='fecha'>" + formatearHoraLimpia(d.fecha_hora) + "</div><div><strong>" + (d.dependencia||"") + "</strong></div><div><span class='badge-placa'>" + (d.placa||"N/A") + "</span></div><div class='cip-txt'>" + (d.cip||"---") + "</div><div>" + (d.nombres||"---") + "</div><div>" + (d.tipo_radio||"---") + "</div><div>" + (d.serie_radio||"---") + "</div><div>" + (d.issi_radio||"---") + "</div><div><span class='bdg " + claseEstado(d.estado_radio) + "'>" + (d.estado_radio||"---") + "</span></div><div class='equip-txt'>" + resaltarInopHTML(d.accesorios) + "</div><div>" + (d.novedades||"Sin novedad") + "</div>" + botones + "</div>";
    }
    cont.innerHTML = buffer.join("");
    pag.innerHTML = (!filtro && filtrados.length > limiteVisible) ? "<button type='button' class='btn-n' onclick='limiteVisible+=100;renderizarTabla()'>Mostrar más (" + mostrar.length + " de " + filtrados.length + ")</button><button type='button' class='btn-n' style='border-color:#475569;color:#94a3b8' onclick='limiteVisible=registrosParaExcel.length;renderizarTabla()'>Ver todos (" + filtrados.length + ")</button>" : "";
}

document.getElementById("filtro-mes").onchange = function() { limiteVisible = 60; renderizarTabla(); };
document.getElementById("input-buscar").oninput = renderizarTabla;

document.getElementById("btn-excel").onclick = function() {
    if (!registrosParaExcel.length) { alert("No hay registros en este periodo."); return; }
    var mesVal = document.getElementById("filtro-mes").value, filtroTxt = document.getElementById("input-buscar").value.trim().toUpperCase();
    var partes = mesVal.split("-"), nomMes = MESES[parseInt(partes[1], 10) - 1] || "", nomAnio = partes[0] || "";
    var tituloOficial = filtroTxt ? 'CUADRO DE "HISTORIAL ANUAL DE REVISTA DE EQUIPOS TELEMATICOS - FILTRO: ' + filtroTxt + ' (REGION POLICIAL LA LIBERTAD)"' : (mesVal === "ANUAL" ? 'CUADRO DE "REVISTA ANUAL DE EQUIPOS TELEMATICOS PERTENECIENTES A LA REGION POLICIAL LA LIBERTAD"' : 'CUADRO DE "REVISTA DE EQUIPOS TELEMATICOS PERTENECIENTES A LA REGION POLICIAL LA LIBERTAD DEL MES DE ' + nomMes + ' DEL ' + nomAnio + '"');
    var nombreArchivo = filtroTxt ? "Historial_Anual_" + filtroTxt + ".xls" : (mesVal === "ANUAL" ? "Revista_Telematica_ANUAL.xls" : "Revista_Telematica_" + nomMes + "_" + nomAnio + ".xls");

    var rows = ['<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><' + '/head><' + 'body><table style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;">'];
    rows.push('<tr><th colspan="13" style="border:none;background:none;color:#000000;font-size:13pt;font-weight:bold;text-align:center;vertical-align:middle;height:38px;">' + tituloOficial + '</th></tr>');
    rows.push('<tr><td colspan="13" style="height:16px;border:none;background:none;"></td></tr>');
    rows.push('<tr style="background-color:#C6EFCE;color:#000000;font-weight:bold;text-align:center;vertical-align:middle;height:36px;"><th style="border:1px solid #000;background:#C6EFCE;">N°</th><th style="border:1px solid #000;background:#C6EFCE;">FECHA Y HORA</th><th style="border:1px solid #000;background:#C6EFCE;">UNIDAD PNP</th><th style="border:1px solid #000;background:#C6EFCE;">TIPO UNIDAD</th><th style="border:1px solid #000;background:#C6EFCE;">PLACA</th><th style="border:1px solid #000;background:#C6EFCE;">CIP</th><th style="border:1px solid #000;background:#C6EFCE;">GRADO, APELLIDOS Y NOMBRES</th><th style="border:1px solid #000;background:#C6EFCE;">TIPO RADIO</th><th style="border:1px solid #000;background:#C6EFCE;">SERIE</th><th style="border:1px solid #000;background:#C6EFCE;">ISSI</th><th style="border:1px solid #000;background:#C6EFCE;">ESTADO RADIO</th><th style="border:1px solid #000;background:#C6EFCE;">EQUIPAMIENTO (SIRENA / CIRCULINA)</th><th style="border:1px solid #000;background:#C6EFCE;">NOVEDADES</th></tr>');

    var st = 'border:1px solid #000000;text-align:center;vertical-align:middle;padding:6px;';
    for (var i = 0; i < registrosParaExcel.length; i++) {
        var r = registrosParaExcel[i];
var eq = (r.accesorios || "No aplica").replace(/\b(INOP|NO EST[AÁ])\b/gi, '$1');
var ce = (r.estado_radio && r.estado_radio !== "OPE") ? 'color:#dc2626;font-weight:bold;' : 'color:#059669;font-weight:bold;';
rows.push(''+(i+1)+''+formatearHoraLimpia(r.fecha_hora)+''+(r.dependencia||"")+''+(r.unidad||"")+''+(r.placa||"")+''+(r.cip||"")+''+(r.nombres||"")+''+(r.tipo_radio||"")+''+(r.serie_radio||"")+''+(r.issi_radio||"")+''+(r.estado_radio||"")+''+eq+''+(r.novedades||"")+'');
}
rows.push('<' + '/body><' + '/html>');
var a = document.createElement("a");
a.href = URL.createObjectURL(new Blob(["\uFEFF" + rows.join("")], { type: "application/vnd.ms-excel;charset=utf-8;" }));
a.download = nombreArchivo; a.click();
};
window.eliminarRegistro = function(id) {
if (puedeEditar && confirm("¿Eliminar este registro permanentemente?")) dbRef.collection("revistas_mrdiro").doc(id).delete();
};
window.abrirModalEditar = function(id) {
var d = mapaRegistros[id]; if (!puedeEditar || !d) return;
document.getElementById("edit-id").value = id;
document.getElementById("edit-dependencia").value = d.dependencia || "";
document.getElementById("edit-placa").value = d.placa || "";
document.getElementById("edit-cip").value = d.cip || "";
document.getElementById("edit-unidad").value = d.unidad || "Camioneta";
document.getElementById("edit-nombres").value = d.nombres || "";
document.getElementById("edit-tipo-radio").value = d.tipo_radio || "Móvil";
document.getElementById("edit-serie").value = d.serie_radio || "";
document.getElementById("edit-issi").value = d.issi_radio || "";
document.getElementById("edit-estado").value = d.estado_radio || "OPE";
document.getElementById("edit-accesorios").value = d.accesorios || "";
document.getElementById("edit-novedades").value = d.novedades || "";
document.getElementById("modal-editar").style.display = "flex";
};
document.getElementById("btn-cerrar-modal").onclick = function() { document.getElementById("modal-editar").style.display = "none"; };
document.getElementById("form-editar").onsubmit = function(e) {
e.preventDefault(); if (!puedeEditar) return;
var id = document.getElementById("edit-id").value, btn = document.getElementById("btn-actualizar");
btn.disabled = true; btn.innerText = "Guardando...";
dbRef.collection("revistas_mrdiro").doc(id).update({
dependencia: document.getElementById("edit-dependencia").value.trim().toUpperCase(),
placa: document.getElementById("edit-placa").value.trim().toUpperCase(),
cip: document.getElementById("edit-cip").value.trim(),
unidad: document.getElementById("edit-unidad").value,
nombres: document.getElementById("edit-nombres").value.trim().toUpperCase(),
tipo_radio: document.getElementById("edit-tipo-radio").value,
serie_radio: document.getElementById("edit-serie").value.trim().toUpperCase(),
issi_radio: document.getElementById("edit-issi").value.trim(),
estado_radio: document.getElementById("edit-estado").value,
accesorios: document.getElementById("edit-accesorios").value.trim(),
novedades: document.getElementById("edit-novedades").value.trim() || "Sin novedad"
}).then(function() { document.getElementById("modal-editar").style.display = "none"; btn.disabled = false; btn.innerText = "Guardar Cambios"; });
};