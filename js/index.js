iniciarFirebaseMrDiro().then(function(fb) {
    fb.auth.signOut();
    var wspLink = document.getElementById("btn-wsp-footer");
if (wspLink) {
    var dominioWsp = ["api", "whatsapp", "com"].join(".");
    var texto = encodeURIComponent("Hola Mr. Diro, deseo información sobre sus servicios.");
    wspLink.href = "https://" + dominioWsp + "/send?phone=51966720901&text=" + texto;
}

});
