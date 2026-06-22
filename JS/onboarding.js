// ========================
// 🎓 ONBOARDING
// ========================

const etapes = [
    {
        emoji: "👋",
        titre: "Bienvenue sur Aura !",
        texte: "Tu viens de rejoindre une communauté de rencontres authentiques. On va te montrer comment ça marche en 4 étapes !",
        btn: "C'est parti →"
    },
    {
        emoji: "🔍",
        titre: "Découvre des profils",
        texte: "Glisse les cartes à droite pour liker, à gauche pour passer. Tu peux aussi cliquer sur la photo pour voir le profil complet !",
        btn: "Suivant →"
    },
    {
        emoji: "❤️",
        titre: "Les matchs",
        texte: "Quand deux personnes se likent mutuellement, c'est un match ! Une popup apparaît et vous pouvez commencer à discuter.",
        btn: "Suivant →"
    },
    {
        emoji: "💬",
        titre: "Le chat",
        texte: "Retrouve toutes tes conversations dans Messages. La bulle en bas à droite te permet de chatter rapidement depuis n'importe quelle page !",
        btn: "Suivant →"
    },
    {
        emoji: "✨",
        titre: "Complète ton profil",
        texte: "Un profil complet avec photo attire 3x plus de matchs ! Ajoute une description, tes centres d'intérêt et ta taille.",
        btn: "Terminer 🚀"
    }
];

function lancerOnboarding() {
    // Ne lancer qu'une seule fois
    if (localStorage.getItem("onboarding_fait")) return;

    let etapeActuelle = 0;

    // Overlay
    let overlay = document.createElement("div");
    overlay.id = "onboardingOverlay";
    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: #00000099;
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Inter, sans-serif;
        animation: fadeIn 0.3s ease;
    `;

    // Box
    let box = document.createElement("div");
    box.style.cssText = `
        background: #161616;
        border: 0.5px solid #ffffff15;
        border-radius: 24px;
        padding: 2.5rem 2rem;
        max-width: 340px;
        width: 90%;
        text-align: center;
        position: relative;
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    function afficherEtape(i) {
        let e = etapes[i];
        let progressHtml = etapes.map((_, idx) => `
            <div style="
                width: ${idx === i ? "24px" : "8px"};
                height: 8px;
                border-radius: 100px;
                background: ${idx === i ? "#e8457a" : idx < i ? "#e8457a66" : "#333"};
                transition: all 0.3s ease;
            "></div>
        `).join("");

        box.innerHTML = `
            <button onclick="terminerOnboarding()" style="
                position: absolute;
                top: 16px;
                right: 16px;
                background: none;
                border: none;
                color: #333;
                font-size: 18px;
                cursor: pointer;
                padding: 4px;
            ">✕</button>

            <div style="font-size: 56px; margin-bottom: 1rem; animation: popIn 0.4s cubic-bezier(0.34,1.56,0.64,1);">
                ${e.emoji}
            </div>

            <h2 style="
                font-family: Syne, sans-serif;
                font-size: 22px;
                font-weight: 700;
                letter-spacing: -0.5px;
                margin-bottom: 0.8rem;
                color: #fff;
            ">${e.titre}</h2>

            <p style="
                font-size: 14px;
                color: #666;
                line-height: 1.7;
                margin-bottom: 2rem;
            ">${e.texte}</p>

            <div style="display:flex; justify-content:center; gap:6px; margin-bottom:1.5rem;">
                ${progressHtml}
            </div>

            <button id="btnOnboardingNext" style="
                width: 100%;
                background: #e8457a;
                color: #fff;
                border: none;
                border-radius: 10px;
                padding: 14px;
                font-family: Syne, sans-serif;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.2s;
            ">${e.btn}</button>

            <p style="font-size: 12px; color: #333; margin-top: 1rem;">
                ${i + 1} / ${etapes.length}
            </p>
        `;

        document.getElementById("btnOnboardingNext").addEventListener("click", () => {
            if (i < etapes.length - 1) {
                etapeActuelle++;
                afficherEtape(etapeActuelle);
            } else {
                terminerOnboarding();
            }
        });
    }

    afficherEtape(0);
}

function terminerOnboarding() {
    localStorage.setItem("onboarding_fait", "true");
    let overlay = document.getElementById("onboardingOverlay");
    if (overlay) {
        overlay.style.opacity = "0";
        overlay.style.transition = "opacity 0.3s";
        setTimeout(() => overlay.remove(), 300);
    }
}

// Lancer automatiquement
document.addEventListener("DOMContentLoaded", lancerOnboarding);