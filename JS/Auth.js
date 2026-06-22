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
// 🔐 HASHAGE
// ========================

async function hasherMotDePasse(motdepasse) {
    let encoder = new TextEncoder();
    let data = encoder.encode(motdepasse);
    let hash = await crypto.subtle.digest("SHA-256", data);
    let hashArray = Array.from(new Uint8Array(hash));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

// ========================
// 🔐 INSCRIPTION
// ========================

let formInscription = document.getElementById("formInscription");

if (formInscription) {
    formInscription.addEventListener("submit", async (e) => {
        e.preventDefault();

        let email = document.getElementById("email").value.trim();
        let pseudo = document.getElementById("pseudo").value.trim();
        let motdepasse = document.getElementById("motdepasse").value;
        let naissance = document.getElementById("naissance").value;
        let ville = document.getElementById("ville").value.trim();

        let age = new Date().getFullYear() - new Date(naissance).getFullYear();
        if (age < 18) return afficherErreur("🔞 Tu dois avoir au moins 18 ans pour t'inscrire.");
        if (motdepasse.length < 8) return afficherErreur("🔒 Ton mot de passe doit contenir au moins 8 caractères.");
        if (!/[A-Z]/.test(motdepasse)) return afficherErreur("🔒 Ton mot de passe doit contenir au moins une majuscule.");
        if (!/[0-9]/.test(motdepasse)) return afficherErreur("🔒 Ton mot de passe doit contenir au moins un chiffre.");

        let userData = {
            pseudo: sanitize(pseudo),
            email,
            motdepasse,
            naissance,
            ville: sanitize(ville),
            taille: document.getElementById("taille") ? document.getElementById("taille").value : "",
            questionSecrete: document.getElementById("questionSecrete") ? document.getElementById("questionSecrete").value : "",
            reponseSecrete: document.getElementById("reponseSecrete") ? document.getElementById("reponseSecrete").value.toLowerCase() : "",
            sexe: document.getElementById("sexe") ? document.getElementById("sexe").value : "",
            recherche: document.getElementById("recherche") ? document.getElementById("recherche").value : "",
            profession: sanitize(document.getElementById("profession") ? document.getElementById("profession").value : ""),
            interets: sanitize(document.getElementById("interets") ? document.getElementById("interets").value : ""),
            description: sanitize(document.getElementById("description") ? document.getElementById("description").value : ""),
            photo: "",
            photos: []
        };

        async function finaliserInscription() {
            let result = await apiInscription(userData);
            if (result.erreur) return afficherErreur("❌ " + result.erreur);
            logInscription(userData);
            afficherSucces("✅ Compte créé ! Redirection...");
            setTimeout(() => window.location.href = "connexion.html", 1500);
        }

        let photoFile = document.getElementById("photo").files[0];
        if (photoFile) {
            let reader = new FileReader();
            reader.onload = async (ev) => {
                userData.photo = ev.target.result;

                let photo2 = document.getElementById("photo2") ? document.getElementById("photo2").files[0] : null;
                let photo3 = document.getElementById("photo3") ? document.getElementById("photo3").files[0] : null;

                let extraPhotos = [];
                let promises = [photo2, photo3].filter(Boolean).map(f => new Promise(resolve => {
                    let r = new FileReader();
                    r.onload = ev2 => { extraPhotos.push(ev2.target.result); resolve(); };
                    r.readAsDataURL(f);
                }));
                await Promise.all(promises);
                userData.photos = extraPhotos;

                await finaliserInscription();
            };
            reader.readAsDataURL(photoFile);
        } else {
            await finaliserInscription();
        }
    });
}

// ========================
// 🔐 CONNEXION
// ========================

let formConnexion = document.getElementById("formConnexion");
let tentatives = 0;
let blockedUntil = null;

if (formConnexion) {
    formConnexion.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (blockedUntil && new Date() < blockedUntil) {
            let secondes = Math.ceil((blockedUntil - new Date()) / 1000);
            return afficherErreur(`🔒 Trop de tentatives. Réessaie dans ${secondes} secondes.`);
        }

        let email = document.getElementById("emailConnexion").value.trim();
        let mdp = document.getElementById("motdepasseConnexion").value;

        let result = await apiConnexion(email, mdp);

        if (result.erreur) {
            tentatives++;
            logConnexion(email, false);
            if (tentatives >= 5) {
                blockedUntil = new Date(new Date().getTime() + 30000);
                tentatives = 0;
                return afficherErreur("🔒 5 tentatives échouées. Bloqué 30 secondes.");
            }
            return afficherErreur(`❌ ${result.erreur} (${tentatives}/5 tentatives)`);
        }

        tentatives = 0;
        blockedUntil = null;
        logConnexion(email, true);

        localStorage.setItem("connecte", JSON.stringify(result.user));
        localStorage.setItem("token", result.token);
        localStorage.setItem("session_expiry", new Date().getTime() + 86400000);

        window.location.href = "profil.html";
    });
}

// ========================
// 🚪 DECONNEXION
// ========================

let btnDeco = document.getElementById("deconnexion");
if (btnDeco) {
    btnDeco.addEventListener("click", () => {
        localStorage.removeItem("connecte");
        localStorage.removeItem("token");
        localStorage.removeItem("session_expiry");
        window.location.href = "index.html";
    });
}

function deconnexion() {
    localStorage.removeItem("connecte");
    localStorage.removeItem("token");
    localStorage.removeItem("session_expiry");
    window.location.href = "index.html";
}

// ========================
// ⏱️ SESSION EXPIRY
// ========================

(function checkSession() {
    let user = getUser();
    let expiry = localStorage.getItem("session_expiry");
    if (user && expiry && new Date().getTime() > expiry) {
        localStorage.removeItem("connecte");
        localStorage.removeItem("token");
        localStorage.removeItem("session_expiry");
        window.location.href = "connexion.html";
    }
})();

// ========================
// 🧹 SANITIZE INPUT
// ========================

function sanitize(str) {
    if (!str) return "";
    return str
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#x27;")
        .replace(/\//g, "&#x2F;");
}

// ========================
// 🎨 MESSAGES UI
// ========================

function afficherErreur(msg) {
    let existing = document.getElementById("authMsg");
    if (existing) existing.remove();
    let div = document.createElement("div");
    div.id = "authMsg";
    div.style.cssText = `background:#ff444418;border:0.5px solid #ff444455;border-radius:10px;padding:12px 16px;font-size:13px;color:#ff6b6b;margin-bottom:1rem;font-family:Inter,sans-serif;`;
    div.textContent = msg;
    let form = document.querySelector("form");
    if (form) form.insertBefore(div, form.firstChild);
}

function afficherSucces(msg) {
    let existing = document.getElementById("authMsg");
    if (existing) existing.remove();
    let div = document.createElement("div");
    div.id = "authMsg";
    div.style.cssText = `background:#e8457a18;border:0.5px solid #e8457a44;border-radius:10px;padding:12px 16px;font-size:13px;color:#e8457a;margin-bottom:1rem;font-family:Inter,sans-serif;`;
    div.textContent = msg;
    let form = document.querySelector("form");
    if (form) form.insertBefore(div, form.firstChild);
}