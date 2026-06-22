// ========================
// 🧠 STORAGE SAFE
// ========================

function getUser() {
    return JSON.parse(localStorage.getItem("connecte"));
}

function getUsers() {
    return JSON.parse(localStorage.getItem("utilisateurs")) || [];
}

function getLikes() {
    return JSON.parse(localStorage.getItem("likes")) || [];
}

function getChat() {
    return JSON.parse(localStorage.getItem("chat_messages")) || [];
}

// ========================
// 💬 STATE CHAT
// ========================

let chatTarget = null;

// ========================
// 🔐 INSCRIPTION
// ========================

let formInscription = document.getElementById("formInscription");

if (formInscription) {

    formInscription.addEventListener("submit", (e) => {
        e.preventDefault();

        let users = getUsers();
        let email = document.getElementById("email").value;

        if (users.find(u => u.email === email)) {
            return alert("❌ Email déjà utilisé");
        }

        let user = {
            pseudo: document.getElementById("pseudo").value,
            email,
            motdepasse: document.getElementById("motdepasse").value,
            ville: document.getElementById("ville").value,
            photo: ""
        };

        users.push(user);
        localStorage.setItem("utilisateurs", JSON.stringify(users));

        alert("✅ Compte créé !");
        window.location.href = "connexion.html";
    });
}

// ========================
// 🔐 CONNEXION
// ========================

let formConnexion = document.getElementById("formConnexion");

if (formConnexion) {

    formConnexion.addEventListener("submit", (e) => {
        e.preventDefault();

        let email = document.getElementById("emailConnexion").value;
        let mdp = document.getElementById("motdepasseConnexion").value;

        let user = getUsers().find(u =>
            u.email === email && u.motdepasse === mdp
        );

        if (!user) return alert("❌ Identifiants incorrects");

        localStorage.setItem("connecte", JSON.stringify(user));

        window.location.href = "profil.html";
    });
}

// ========================
// 👤 PROFIL
// ========================

let profilPseudo = document.getElementById("profilPseudo");

if (profilPseudo) {

    let user = getUser();

    if (!user) {
        window.location.href = "connexion.html";
    } else {
        document.getElementById("profilPseudo").textContent = user.pseudo;
        document.getElementById("profilEmail").textContent = user.email;
        document.getElementById("profilVille").textContent = user.ville || "";

        let photo = document.getElementById("profilPhoto");
        if (photo) photo.src = user.photo || "https://via.placeholder.com/120";
    }
}

// ========================
// 🚪 DECONNEXION
// ========================

let btnDeco = document.getElementById("deconnexion");

if (btnDeco) {
    btnDeco.addEventListener("click", () => {
        localStorage.removeItem("connecte");
        window.location.href = "index.html";
    });
}

// ========================
// 🍔 MENU FIX
// ========================

function ouvrirMenuProfil() {
    const menu = document.getElementById("menuDeroulant");
    if (!menu) return;

    menu.classList.toggle("visible");
}

// fermer menu si clic extérieur
document.addEventListener("click", (e) => {

    const menu = document.getElementById("menuDeroulant");
    const btn = document.querySelector("button[onclick='ouvrirMenuProfil()']");

    if (!menu || !btn) return;

    if (!menu.contains(e.target) && !btn.contains(e.target)) {
        menu.classList.remove("visible");
    }
});

// ========================
// 🔍 DÉCOUVERTE
// ========================

let container = document.getElementById("listeProfils");

if (container) {

    let users = getUsers();
    let me = getUser();

    container.innerHTML = "";

    users.forEach(u => {

        if (!me || u.email !== me.email) {

            let div = document.createElement("div");
            div.className = "profil";

            div.innerHTML = `
                <h2>${u.pseudo}</h2>
                <p>${u.ville || ""}</p>

                <button class="like-btn" data-email="${u.email}">
                    ❤️ Like
                </button>

                <button onclick="ouvrirChat('${u.email}')">
                    💬 Message
                </button>
            `;

            container.appendChild(div);
        }
    });
}

// ========================
// ❤️ LIKE SYSTEM
// ========================

document.addEventListener("click", (e) => {

    let btn = e.target.closest(".like-btn");
    if (!btn) return;

    let user = getUser();
    if (!user) return;

    let email = btn.getAttribute("data-email");
    let likes = getLikes();

    if (likes.find(l => l.de === user.email && l.vers === email)) {
        alert("❤️ Déjà liké !");
        return;
    }

    likes.push({
        de: user.email,
        vers: email
    });

    localStorage.setItem("likes", JSON.stringify(likes));

    alert("❤️ Like envoyé !");
});

// ========================
// 💬 OUVRIR CHAT
// ========================

function ouvrirChat(email) {

    chatTarget = email;
    localStorage.setItem("chatTarget", email);

    let box = document.getElementById("chatPopup");

    if (!box) return;

    box.style.display = "flex";

    loadChat(email);
}

// ========================
// 💬 ENVOYER MESSAGE
// ========================

function envoyerChat() {

    let input = document.getElementById("chatInput");
    if (!input) return;

    let text = input.value.trim();
    if (!text) return;

    let user = getUser();
    let target = chatTarget || localStorage.getItem("chatTarget");

    if (!user || !target) return;

    let messages = getChat();

    messages.push({
        from: user.email,
        to: target,
        text,
        time: new Date().toLocaleTimeString()
    });

    localStorage.setItem("chat_messages", JSON.stringify(messages));

    input.value = "";

    loadChat(target);
}

// ========================
// 💬 LOAD CHAT CLEAN
// ========================

function loadChat(target) {

    let zone = document.getElementById("chatMessages");
    if (!zone) return;

    let user = getUser();
    let messages = getChat();

    zone.innerHTML = "";

    messages
        .filter(m =>
            (m.from === user.email && m.to === target) ||
            (m.from === target && m.to === user.email)
        )
        .forEach(m => {

            let div = document.createElement("div");

            div.style.margin = "5px";
            div.style.padding = "8px";
            div.style.borderRadius = "10px";

            if (m.from === user.email) {
                div.style.textAlign = "right";
                div.style.background = "hotpink";
                div.style.color = "white";
            } else {
                div.style.textAlign = "left";
                div.style.background = "#333";
                div.style.color = "white";
            }

            div.innerHTML = `${m.text}<br><small>${m.time}</small>`;

            zone.appendChild(div);
        });

    zone.scrollTop = zone.scrollHeight;
}

// ========================
// 💬 POPUP AUTO
// ========================

document.addEventListener("DOMContentLoaded", () => {

    if (document.getElementById("chatPopup")) return;

    let box = document.createElement("div");

    box.id = "chatPopup";

    box.style.position = "fixed";
    box.style.bottom = "20px";
    box.style.right = "20px";
    box.style.width = "320px";
    box.style.height = "420px";
    box.style.background = "#1c1c1c";
    box.style.border = "2px solid hotpink";
    box.style.borderRadius = "15px";
    box.style.display = "none";
    box.style.flexDirection = "column";
    box.style.zIndex = "9999";

    box.innerHTML = `
        <div style="background:hotpink;color:white;padding:10px;">
            💬 Chat
            <button onclick="document.getElementById('chatPopup').style.display='none'">
                ✖
            </button>
        </div>

        <div id="chatMessages" style="flex:1;overflow:auto;padding:10px;"></div>

        <div style="display:flex;">
            <input id="chatInput" style="flex:1;padding:10px;border:none;">
            <button onclick="envoyerChat()" style="background:hotpink;color:white;">
                ➤
            </button>
        </div>
    `;

    document.body.appendChild(box);
});
// ========================
// ⚙️ PARAMÈTRES (GLOBAL FIX)
// ========================

function viderLikes() {
    localStorage.removeItem("likes");
    alert("❤️ Likes supprimés !");
}

function viderMessages() {
    localStorage.removeItem("chat_messages");
    alert("💬 Messages supprimés !");
}

function deconnexion() {
    localStorage.removeItem("connecte");
    window.location.href = "index.html";
}

function toggleEdit() {
    const box = document.getElementById("editProfil");
    if (!box) return;

    box.style.display = box.style.display === "block" ? "none" : "block";
}