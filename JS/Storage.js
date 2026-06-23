// ========================
// 🧠 STORAGE - API + LocalStorage
// ========================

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

async function saveLike(vers_email) {
    try {
        const res = await fetch(`${API_URL}/like`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ vers_email })
        });
        return await res.json();
    } catch { return null; }
}

// ========================
// 💬 MESSAGES
// ========================

async function getChatAsync(withEmail = null) {
    try {
        const user = getUser();
        if (!user) return [];
        const token = localStorage.getItem('aura_token');
        if (!token) return [];
        
        if (!withEmail) return [];
        
        const res = await fetch(`${API_URL}/messages?with=${encodeURIComponent(withEmail)}`, { headers: getAuthHeaders() });
        if (!res.ok) return [];
        const data = await res.json();
        return data.map(m => ({
            id: m.id,
            from: m.from_email,
            to: m.to_email,
            text: m.texte,
            time: m.temps
        }));
    } catch { return []; }
}

function getChat() {
    return JSON.parse(localStorage.getItem("chat_messages")) || [];
}

async function saveMessage(from, to, texte, temps) {
    try {
        await fetch(`${API_URL}/message`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ to_email: to, texte })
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