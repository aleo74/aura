// ========================
// 🚨 SIGNALEMENT & BLOCAGE
// ========================

function getBlocklist() {
    return JSON.parse(localStorage.getItem("blocklist")) || [];
}

function getSignalements() {
    return JSON.parse(localStorage.getItem("signalements")) || [];
}

// ========================
// 🚫 BLOQUER UN USER
// ========================

function bloquerUser(email) {
    let blocklist = getBlocklist();
    if (blocklist.includes(email)) return;
    blocklist.push(email);
    localStorage.setItem("blocklist", JSON.stringify(blocklist));
}

function debloquerUser(email) {
    let blocklist = getBlocklist().filter(e => e !== email);
    localStorage.setItem("blocklist", JSON.stringify(blocklist));
}

function estBloque(email) {
    return getBlocklist().includes(email);
}

// ========================
// 🚨 SIGNALER UN USER
// ========================

function signalerUser(email, raison) {
    let user = getUser();
    if (!user) return;

    let signalements = getSignalements();

    if (signalements.find(s => s.de === user.email && s.vers === email)) {
        afficherToast("⚠️ Tu as déjà signalé ce profil.");
        return;
    }

    signalements.push({
        de: user.email,
        vers: email,
        raison,
        date: new Date().toLocaleDateString()
    });

    localStorage.setItem("signalements", JSON.stringify(signalements));

    logSignalement(user.email, email, raison); // 📝 LOG

    // Bloquer automatiquement après signalement
    bloquerUser(email);

    afficherToast("✅ Profil signalé et bloqué.");
}

// ========================
// 🚨 POPUP SIGNALEMENT
// ========================

function ouvrirSignalement(email) {
    let users = getUsers();
    let contact = users.find(u => u.email === email);
    if (!contact) return;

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
                🚨 Signaler ${contact.pseudo}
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
        if (!raison) {
            afficherToast("⚠️ Choisis une raison.");
            return;
        }
        overlay.remove();
        signalerUser(email, raison.value);
    });

    overlay.addEventListener("click", e => {
        if (e.target === overlay) overlay.remove();
    });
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