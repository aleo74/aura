// ========================
// 🔐 HASHAGE MOT DE PASSE
// ========================

async function hasherMotDePasse(motdepasse) {
    let encoder = new TextEncoder();
    let data = encoder.encode(motdepasse);
    let hash = await crypto.subtle.digest("SHA-256", data);
    let hashArray = Array.from(new Uint8Array(hash));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

async function verifierMotDePasse(motdepasse, hash) {
    let hashSaisi = await hasherMotDePasse(motdepasse);
    return hashSaisi === hash;
}