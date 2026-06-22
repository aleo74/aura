// ========================
// 🍔 MENU
// ========================
 
function ouvrirMenuProfil() {
    const menu = document.getElementById("menuDeroulant");
    if (!menu) return;
 
    menu.classList.toggle("visible");
}
 
// Fermer menu si clic extérieur
document.addEventListener("click", (e) => {
 
    const menu = document.getElementById("menuDeroulant");
    const btn = document.querySelector("button[onclick='ouvrirMenuProfil()']");
 
    if (!menu || !btn) return;
 
    if (!menu.contains(e.target) && !btn.contains(e.target)) {
        menu.classList.remove("visible");
    }
});
 