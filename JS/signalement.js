// ========================
// 🚨 SIGNALEMENT & BLOCAGE
// ========================

const API_URL_SIG = 'https://aura-backend-dmm6.onrender.com/api';

function getAuthHeadersSig() {
    const token = localStorage.getItem('aura_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
}

// ========================
// 🚫 BLOQUER UN USER
// ========================

async function bloquerUser(vers_public_id) {
    try {
        await fetch(`${API_URL_SIG}/bloquer`, {
            method: 'POST',
            headers: getAuthHeadersSig(),
            body: JSON.stringify({ vers_public_id })
        });
        afficherToast("🚫 Utilisateur bloqué.");
    } catch { afficherToast("❌ Erreur réseau."); }
}

async function debloquerUser(vers_public_id) {
    try {
        await fetch(`${API_URL_SIG}/debloquer`, {
            method: 'POST',
            headers: getAuthHeadersSig(),
            body: JSON.stringify({ vers_public_id })
        });
        afficherToast("✅ Utilisateur débloqué.");
    } catch { afficherToast("❌ Erreur réseau."); }
}

async function estBloque(vers_public_id) {
    try {
        const res = await fetch(`${API_URL_SIG}/bloques`, { headers: getAuthHeadersSig() });
        const data = await res.json();
        return data.some(u => u.public_id === vers_public_id);
    } catch { return false; }
}

// ========================
// 🚨 SIGNALER UN USER
// ========================

async function signalerUser(publicId, raison) {
    try {
        const res = await fetch(`${API_URL_SIG}/signalement`, {
            method: 'POST',
            headers: getAuthHeadersSig(),
            body: JSON.stringify({ vers_public_id: publicId, raison })
        });
        const data = await res.json();
        if (res.ok) {
            await bloquerUser(publicId);
            afficherToast("✅ Profil signalé et bloqué.");
        } else {
            afficherToast("❌ " + (data.error || 'Erreur'));
        }
    } catch { afficherToast("❌ Erreur réseau."); }
}

// ========================
// 🚨 POPUP SIGNALEMENT
// ========================

function ouvrirSignalement(publicId) {
    let user = getUser();
    if (!user) return;

    let overlay = document.createElement("div");
    overlay.id = "signalementOverlay";
    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: #00000099;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Inter, sans-serif;
    `;

    overlay.innerHTML = `
        <div style="
            background: #161616;
            border: 0.5px solid #ffffff15;
            border-radius: 20px;
            padding: 2rem;
            max-width: 320px;
            width: 90%;
        ">
            <h3 style="font-family:Syne,sans-serif;font-size:18px;font-weight:700;margin-bottom:0.5rem;color:#fff;">
                🚨 Signalement
            </h3>
            <p style="font-size:13px;color:#555;margin-bottom:1.2rem;">
                Choisis une raison pour ce signalement.
            </p>

            <div id="raisonsList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:1.5rem;">
                ${[
                    "Faux profil / Usurpation d'identité",
                    "Comportement inapproprié",
                    "Harcèlement",
                    "Contenu illégal",
                    "Arnaque / Escroquerie",
                    "Mineur sur la plateforme",
                    "Autre"
                ].map(r => `
                    <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#1e1e1e;border:0.5px solid #ffffff10;border-radius:10px;cursor:pointer;font-size:13px;color:#888;">
                        <input type="radio" name="raison" value="${r}" style="accent-color:#e8457a;">
                        ${r}
                    </label>
                `).join("")}
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <button id="btnSignaler" style="background:#ff4444;color:#fff;border:none;border-radius:10px;padding:12px;font-family:Syne,sans-serif;font-size:13px;font-weight:700;cursor:pointer;">
                    🚨 Signaler
                </button>
                <button id="btnAnnuler" style="background:transparent;color:#666;border:0.5px solid #ffffff20;border-radius:10px;padding:12px;font-family:Inter,sans-serif;font-size:13px;cursor:pointer;">
                    Annuler
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById("btnAnnuler").addEventListener("click", () => overlay.remove());

    document.getElementById("btnSignaler").addEventListener("click", () => {
        let raison = document.querySelector("input[name='raison']:checked");
        if (!raison) { afficherToast("⚠️ Choisis une raison."); return; }
        overlay.remove();
        signalerUser(publicId, raison.value);
    });

    overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
}

// ========================
// 🍞 TOAST
// ========================

function afficherToast(msg) {
    let existing = document.getElementById("toastMsg");
    if (existing) existing.remove();
    let t = document.createElement("div");
    t.id = "toastMsg";
    t.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: #161616;
        border: 0.5px solid #e8457a44;
        border-radius: 100px;
        padding: 10px 20px;
        font-size: 13px;
        color: #e8457a;
        z-index: 99998;
        font-family: Inter, sans-serif;
        white-space: nowrap;
    `;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
}