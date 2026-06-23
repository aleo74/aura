// ========================
// 🧠 STORAGE SAFE
// ========================

const API_URL = 'https://aura-backend-dmm6.onrender.com/api';
function getUser() {
    try {
        return JSON.parse(localStorage.getItem("aura_user")) || JSON.parse(localStorage.getItem("connecte"));
    } catch { return null; }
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
    sexe: document.getElementById("sexe") ? document.getElementById("sexe").value : "",
    recherche: document.getElementById("recherche") ? document.getElementById("recherche").value : "",
    profession: sanitize(document.getElementById("profession") ? document.getElementById("profession").value : ""),
    interets: sanitize(document.getElementById("interets") ? document.getElementById("interets").value : ""),
    description: sanitize(document.getElementById("description") ? document.getElementById("description").value : ""),
    questionSecrete: document.getElementById("questionSecrete") ? document.getElementById("questionSecrete").value : "",
    reponseSecrete: document.getElementById("reponseSecrete") ? document.getElementById("reponseSecrete").value.toLowerCase() : "",
};

        async function finaliserInscription() {
    try {
        const res = await fetch(`${API_URL}/inscription`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                pseudo: userData.pseudo,
                email: userData.email,
                motdepasse: userData.motdepasse,
                naissance: userData.naissance,
                ville: userData.ville,
                sexe: userData.sexe,
                recherche: userData.recherche,
                questionSecrete: userData.questionSecrete,
                reponseSecrete: userData.reponseSecrete
            })
        });
        const data = await res.json();
        if (!res.ok) return afficherErreur("❌ " + (data.error || 'Erreur inscription'));
        afficherSucces("✅ Compte créé ! Redirection...");
        setTimeout(() => window.location.href = "connexion.html", 1500);
    } catch (err) {
        afficherErreur("❌ Erreur réseau");
    }
}

        let photoFile = document.getElementById("photo") ? document.getElementById("photo").files[0] : null;
        if (photoFile) {
            let reader = new FileReader();
            reader.onload = async (ev) => {
                userData.photo = ev.target.result;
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

        try {
            const res = await fetch(`${API_URL}/connexion`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, motdepasse: mdp })
            });
            const data = await res.json();

            if (!res.ok) {
                tentatives++;
                if (tentatives >= 5) {
                    blockedUntil = new Date(new Date().getTime() + 30000);
                    tentatives = 0;
                    return afficherErreur("🔒 5 tentatives échouées. Bloqué 30 secondes.");
                }
                return afficherErreur(`❌ ${data.error || 'Erreur connexion'} (${tentatives}/5 tentatives)`);
            }

            tentatives = 0;
            blockedUntil = null;

            localStorage.setItem("aura_token", data.token);
            localStorage.setItem("aura_user", JSON.stringify(data.user));
            localStorage.setItem("connecte", JSON.stringify(data.user));
            localStorage.setItem("session_expiry", new Date().getTime() + 86400000);

            window.location.href = "profil.html";

        } catch (err) {
            afficherErreur("❌ Erreur réseau");
        }
    });
}

// ========================
// 🚪 DECONNEXION
// ========================

let btnDeco = document.getElementById("deconnexion");
if (btnDeco) {
    btnDeco.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "index.html";
    });
}

function deconnexion() {
    localStorage.clear();
    window.location.href = "index.html";
}

// ========================
// ⏱️ SESSION EXPIRY
// ========================

(function checkSession() {
    let user = getUser();
    let expiry = localStorage.getItem("session_expiry");
    if (user && expiry && new Date().getTime() > expiry) {
        localStorage.clear();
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