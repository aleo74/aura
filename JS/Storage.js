// ========================
// 🧠 STORAGE - API + LocalStorage
// ========================

// En local (Docker/dev), redirige les appels API vers le backend local.
// Inerte en production (n'agit que sur localhost / 127.0.0.1).
(function () {
    const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!LOCAL || window.__auraFetchPatched) return;
    window.__auraFetchPatched = true;
    const orig = window.fetch.bind(window);
    window.fetch = (input, init) => {
        if (typeof input === 'string') {
            input = input.replace('https://aura-backend-dmm6.onrender.com', 'http://localhost:8080');
        }
        return orig(input, init);
    };
})();

const API_URL = 'https://aura-backend-dmm6.onrender.com/api';

// ========================
// 🛡️ ANTI-XSS — échappement du contenu utilisateur
// ========================
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// N'autorise que des URLs d'image http(s) ou data:image, sinon chaîne vide
function safePhotoUrl(url) {
    if (!url) return '';
    const s = String(url).trim();
    if (/^https?:\/\//i.test(s) || /^data:image\//i.test(s)) {
        return s.replaceAll('"', '%22').replaceAll("'", '%27');
    }
    return '';
}

function getAuthHeaders() {
    const token = localStorage.getItem('aura_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
}

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("aura_user")) || JSON.parse(localStorage.getItem("connecte"));
    } catch { return null; }
}

// ========================
// 👥 USERS
// ========================

async function getUsersAsync() {
    try {
        const res = await fetch(`${API_URL}/users`, { headers: getAuthHeaders() });
        if (!res.ok) return [];
        return await res.json();
    } catch { return []; }
}

function getUsers() {
    return JSON.parse(localStorage.getItem("utilisateurs")) || [];
}

// ========================
// ❤️ LIKES
// ========================

async function getLikesAsync() {
    try {
        const res = await fetch(`${API_URL}/likes`, { headers: getAuthHeaders() });
        if (!res.ok) return [];
        return await res.json();
    } catch { return []; }
}

function getLikes() {
    return JSON.parse(localStorage.getItem("likes")) || [];
}

async function saveLike(vers_public_id) {
    try {
        const res = await fetch(`${API_URL}/like`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ vers_public_id })
        });
        return await res.json();
    } catch { return null; }
}

// Profil public par identifiant opaque (sans email)
async function getProfilAsync(publicId) {
    try {
        const res = await fetch(`${API_URL}/profil/${encodeURIComponent(publicId)}`, { headers: getAuthHeaders() });
        if (!res.ok) return null;
        return await res.json();
    } catch { return null; }
}

// Liste des conversations (pairs + dernier message)
async function getConversationsAsync() {
    try {
        const res = await fetch(`${API_URL}/conversations`, { headers: getAuthHeaders() });
        if (!res.ok) return [];
        return await res.json();
    } catch { return []; }
}

// ========================
// 💬 MESSAGES
// ========================

async function getChatAsync(withPublicId = null) {
    try {
        const token = localStorage.getItem('aura_token');
        if (!token || !withPublicId) return [];

        const res = await fetch(`${API_URL}/messages?with=${encodeURIComponent(withPublicId)}`, { headers: getAuthHeaders() });
        if (!res.ok) return [];
        const data = await res.json();
        return data.map(m => ({
            id: m.id,
            mine: m.from_me,
            text: m.texte,
            time: m.temps
        }));
    } catch { return []; }
}

function getChat() {
    return JSON.parse(localStorage.getItem("chat_messages")) || [];
}

async function saveMessage(to_public_id, texte) {
    try {
        await fetch(`${API_URL}/message`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ to_public_id, texte })
        });
    } catch { return null; }
}

// ========================
// 📊 STATS
// ========================

function getStats() {
    return {
        inscriptions: 0, connexions: 0, connexionsEchouees: 0,
        signalements: 0, messages: 0, likes: 0, matchs: 0,
        erreurs: 0, abonnements: 0
    };
}