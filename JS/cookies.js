// ========================
// 🍪 BANNIÈRE COOKIES
// ========================

function initCookies() {
    if (localStorage.getItem("cookies_acceptes")) return;

    let banner = document.createElement("div");
    banner.id = "cookieBanner";
    banner.style.cssText = `
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: #161616;
        border-top: 0.5px solid #ffffff15;
        padding: 1.2rem 2rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        z-index: 999999;
        font-family: Inter, sans-serif;
        flex-wrap: wrap;
    `;

    banner.innerHTML = `
        <div style="flex:1;min-width:200px;">
            <p style="font-size:13px;color:#888;line-height:1.6;">
                🍪 Aura utilise le stockage local (localStorage) pour faire fonctionner le site. 
                Aucun cookie publicitaire ou tiers n'est utilisé. 
                <a href="confidentialite.html" style="color:#e8457a;text-decoration:none;">En savoir plus</a>
            </p>
        </div>
        <div style="display:flex;gap:10px;flex-shrink:0;">
            <button id="btnRefuserCookies" style="
                background: transparent;
                color: #555;
                border: 0.5px solid #ffffff20;
                border-radius: 8px;
                padding: 8px 16px;
                font-family: Inter, sans-serif;
                font-size: 12px;
                cursor: pointer;
                transition: color 0.2s;
            ">Refuser</button>
            <button id="btnAccepterCookies" style="
                background: #e8457a;
                color: #fff;
                border: none;
                border-radius: 8px;
                padding: 8px 16px;
                font-family: Syne, sans-serif;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.2s;
            ">Accepter</button>
        </div>
    `;

    document.body.appendChild(banner);

    document.getElementById("btnAccepterCookies").addEventListener("click", () => {
        localStorage.setItem("cookies_acceptes", "true");
        banner.remove();
    });

    document.getElementById("btnRefuserCookies").addEventListener("click", () => {
        localStorage.setItem("cookies_acceptes", "false");
        banner.remove();
    });
}

document.addEventListener("DOMContentLoaded", initCookies);