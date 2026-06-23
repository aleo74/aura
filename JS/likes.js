// ========================
// ❤️ LIKE SYSTEM + MATCH
// ========================

document.addEventListener("click", (e) => {

    let btn = e.target.closest(".like-btn");
    if (!btn) return;

    let user = getUser();
    if (!user) return;

    let email = btn.getAttribute("data-email");
    let likes = getLikes();

    if (likes.find(l => l.de === user.email && l.vers === email)) {
        return;
    }

    likes.push({ de: user.email, vers: email });
    localStorage.setItem("likes", JSON.stringify(likes));

    // Vérifier si c'est un match
    let isMatch = likes.find(l => l.de === email && l.vers === user.email);
    if (isMatch) showMatchPopup(email);
});

// ========================
// ❤️ SHOW MATCH POPUP
// ========================

function showMatchPopup(email) {

    let users = getUsers();
    let contact = users.find(u => u.email === email);
    if (!contact) return;

    let overlay = document.createElement("div");
    overlay.id = "matchOverlay";
    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: #00000099;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Inter, sans-serif;
        animation: fadeIn 0.3s ease;
    `;

    overlay.innerHTML = `
        <style>
            @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
            @keyframes popIn { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
            @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        </style>

        <div style="
            background: #161616;
            border: 0.5px solid #e8457a44;
            border-radius: 24px;
            padding: 2.5rem 2rem;
            text-align: center;
            max-width: 320px;
            width: 90%;
            animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        ">
            <div style="font-size: 52px; margin-bottom: 0.5rem; animation: float 2s ease infinite;">❤️</div>

            <h2 style="
                font-family: Syne, sans-serif;
                font-size: 26px;
                font-weight: 700;
                letter-spacing: -1px;
                margin-bottom: 0.5rem;
                color: #fff;
            ">C'est un match !</h2>

            <p style="font-size: 13px; color: #555; margin-bottom: 1.5rem;">
                Toi et <span style="color: #e8457a; font-weight: 500;">${escapeHtml(contact.pseudo)}</span> vous vous aimez mutuellement 🎉
            </p>

            <div style="display: flex; justify-content: center; gap: 16px; margin-bottom: 1.5rem;">
                <div style="
                    width: 64px; height: 64px;
                    border-radius: 50%;
                    border: 3px solid #e8457a;
                    background: #e8457a22;
                    display: flex; align-items: center; justify-content: center;
                    font-size: 28px;
                    overflow: hidden;
                ">
                    ${safePhotoUrl(getUser().photo) ? `<img src="${safePhotoUrl(getUser().photo)}" style="width:100%;height:100%;object-fit:cover;">` : "👤"}
                </div>
                <div style="display: flex; align-items: center; color: #e8457a; font-size: 22px;">💞</div>
                <div style="
                    width: 64px; height: 64px;
                    border-radius: 50%;
                    border: 3px solid #e8457a;
                    background: #e8457a22;
                    display: flex; align-items: center; justify-content: center;
                    font-size: 28px;
                    overflow: hidden;
                ">
                    ${safePhotoUrl(contact.photo) ? `<img src="${safePhotoUrl(contact.photo)}" style="width:100%;height:100%;object-fit:cover;">` : "👤"}
                </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <button onclick="
                    document.getElementById('matchOverlay').remove();
                    ouvrirChat('${email}');
                " style="
                    background: #e8457a;
                    color: #fff;
                    border: none;
                    border-radius: 10px;
                    padding: 12px;
                    font-family: Syne, sans-serif;
                    font-size: 13px;
                    font-weight: 700;
                    cursor: pointer;
                ">💬 Envoyer un message</button>

                <button onclick="document.getElementById('matchOverlay').remove()" style="
                    background: transparent;
                    color: #555;
                    border: 0.5px solid #ffffff20;
                    border-radius: 10px;
                    padding: 12px;
                    font-family: Inter, sans-serif;
                    font-size: 13px;
                    cursor: pointer;
                ">Continuer</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    // Fermer si clic extérieur
    overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.remove();
    });
}