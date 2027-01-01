var ADMIN_PRINCIPAL = "simpleyo1984@gmail.com";

(function generarFaviconCircular() {
    var img = new Image();
    img.src = "img/android-chrome-192x192.png?v=3";
    img.onload = function() {
        var c = document.createElement("canvas");
        c.width = 64; c.height = 64;
        var ctx = c.getContext("2d");
        ctx.beginPath(); ctx.arc(32, 32, 31, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        ctx.drawImage(img, -12, -12, 88, 88);
        ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 3.5; ctx.stroke();
        var link = document.createElement("link");
        link.rel = "icon"; link.type = "image/png"; link.href = c.toDataURL("image/png");
        document.head.appendChild(link);
    };
})();

function iniciarFirebaseMrDiro() {
    var host = ["www", "gstatic", "com"].join(".");
    var base = "https://" + host + "/firebasejs/8.10.1/";
    function cargar(f) {
        return new Promise(function(ok) {
            var s = document.createElement("script"); s.src = base + f; s.onload = ok; document.head.appendChild(s);
        });
    }
    return cargar("firebase-app.js")
        .then(function() { return cargar("firebase-auth.js"); })
        .then(function() { return cargar("firebase-firestore.js"); })
        .then(function() {
            if (!firebase.apps.length) {
                firebase.initializeApp({
                    apiKey: "AIzaSyB90Jixoav1hya2y_djmBsJxiYc-UYo-0M",
                    authDomain: ["mr-diro", "firebaseapp", "com"].join("."),
                    projectId: "mr-diro"
                });
            }
            var db = firebase.firestore();
            db.enablePersistence({ synchronizeTabs: true }).catch(function() {});
            return { auth: firebase.auth(), db: db };
        });
}
