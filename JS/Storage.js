// ========================
// 🧠 STORAGE - API + LocalStorage
// ========================

function getUser() {
    return JSON.parse(localStorage.getItem("connecte"));
}

// Les users viennent maintenant de l'API
async function getUsersAsync() {
    return await apiGetUsers();
}

// Garde localStorage en fallback
function getUsers() {
    return JSON.parse(localStorage.getItem("utilisateurs")) || [];
}

// ========================
// ❤️ LIKES
// ========================

async function getLikesAsync() {
    return await apiGetLikes();
}

function getLikes() {
    return JSON.parse(localStorage.getItem("likes")) || [];
}

async function saveLike(de, vers) {
    // Sauvegarde en API ET localStorage
    await apiLike(de, vers);
    let likes = getLikes();
    if (!likes.find(l => l.de === de && l.vers === vers)) {
        likes.push({ de, vers });
        localStorage.setItem("likes", JSON.stringify(likes));
    }
}

// ========================
// 💬 MESSAGES
// ========================

async function getChatAsync() {
    return await apiGetMessages();
}

function getChat() {
    return JSON.parse(localStorage.getItem("chat_messages")) || [];
}

async function saveMessage(from, to, texte, temps) {
    // Sauvegarde en API ET localStorage
    await apiEnvoyerMessage(from, to, texte, temps);
    let messages = getChat();
    messages.push({ from, to, text: texte, time: temps, id: Date.now() });
    localStorage.setItem("chat_messages", JSON.stringify(messages));
}