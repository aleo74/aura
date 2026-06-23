// ========================
// 🔔 NOTIFICATIONS
// ========================

const API_URL_NOTIF = 'https://aura-backend-dmm6.onrender.com/api';

async function chargerNotifications() {
    const token = localStorage.getItem('aura_token');
    if (!token) return [];
    try {
        const res = await fetch(`${API_URL_NOTIF}/notifications`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        return await res.json();
    } catch { return []; }
}

async function marquerNotificationsLues() {
    const token = localStorage.getItem('aura_token');
    if (!token) return;
    await fetch(`${API_URL_NOTIF}/notifications/lues`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
    });
}

function createNotifBell() {
    if (document.getElementById("notifBell")) return;

    // Ajouter la cloche dans la nav avant le profil
    const navLinks = document.querySelector(".nav-links");
    if (!navLinks) return;

    const bell = document.createElement("div");
    bell.id = "notifBell";
    bell.style.cssText = `position:relative;cursor:pointer;`;
    bell.innerHTML = `
        <div style="font-size:18px;color:#666;transition:color 0.2s;" id="bellIcon">🔔</div>
        <div id="notifBadge" style="
            position:absolute;top:-6px;right:-6px;
            background:#e8457a;color:#fff;
            border-radius:50%;width:16px;height:16px;
            font-size:10px;font-weight:700;
            display:none;align-items:center;justify-content:center;
            font-family:Inter,sans-serif;
        ">0</div>
    `;

    // Insérer avant le dernier élément (nav-profil)
    const navProfil = navLinks.querySelector(".nav-profil");
    navLinks.insertBefore(bell, navProfil);

    // Dropdown notifications
    const dropdown = document.createElement("div");
    dropdown.id = "notifDropdown";
    dropdown.style.cssText = `
         position:fixed;top:60px;right:80px;
    width:300px;background:#161616;
    border:0.5px solid #ffffff15;border-radius:14px;
    overflow:hidden;display:none;z-index:9999;
    font-family:Inter,sans-serif;
    box-shadow:0 8px 30px rgba(0,0,0,0.5);
    `;
    dropdown.innerHTML = `
        <div style="padding:12px 16px;border-bottom:0.5px solid #ffffff10;font-family:Syne,sans-serif;font-size:14px;font-weight:700;color:#fff;display:flex;justify-content:space-between;align-items:center;">
            🔔 Notifications
            <button onclick="marquerToutesLues()" style="background:none;border:none;color:#555;cursor:pointer;font-size:11px;font-family:Inter,sans-serif;">Tout marquer lu</button>
        </div>
        <div id="notifList" style="max-height:320px;overflow-y:auto;"></div>
    `;
    document.body.appendChild(dropdown);

    bell.addEventListener("click", async (e) => {
        e.stopPropagation();
        const isOpen = dropdown.style.display === "block";
        dropdown.style.display = isOpen ? "none" : "block";
        if (!isOpen) {
            await afficherNotifications();
            await marquerNotificationsLues();
            document.getElementById("notifBadge").style.display = "none";
        }
    });

    document.addEventListener("click", () => {
        dropdown.style.display = "none";
    });

    // Charger le badge au démarrage
    updateNotifBadge();
    setInterval(updateNotifBadge, 30000);
}

async function updateNotifBadge() {
    const notifs = await chargerNotifications();
    const nonLues = notifs.filter(n => !n.lu).length;
    const badge = document.getElementById("notifBadge");
    if (!badge) return;
    if (nonLues > 0) {
        badge.textContent = nonLues > 9 ? "9+" : nonLues;
        badge.style.display = "flex";
        document.getElementById("bellIcon").style.color = "#e8457a";
    } else {
        badge.style.display = "none";
        document.getElementById("bellIcon").style.color = "#666";
    }
}

async function afficherNotifications() {
    const notifs = await chargerNotifications();
    const list = document.getElementById("notifList");
    if (!list) return;

    if (!notifs.length) {
        list.innerHTML = `<div style="padding:20px;text-align:center;color:#333;font-size:13px;">Aucune notification</div>`;
        return;
    }

    list.innerHTML = notifs.map(n => `
        <div style="
            padding:12px 16px;
            border-bottom:0.5px solid #ffffff08;
            background:${n.lu ? 'transparent' : '#e8457a08'};
            cursor:pointer;
            transition:background 0.15s;
        " onmouseover="this.style.background='#1e1e1e'" onmouseout="this.style.background='${n.lu ? 'transparent' : '#e8457a08'}'">
            <div style="font-size:13px;color:${n.lu ? '#666' : '#fff'};margin-bottom:4px;">${escapeHtml(n.contenu)}</div>
            <div style="font-size:11px;color:#333;">${new Date(n.created_at).toLocaleDateString('fr-FR')} à ${new Date(n.created_at).toLocaleTimeString('fr-FR', {hour:'2-digit',minute:'2-digit'})}</div>
        </div>
    `).join('');
}

async function marquerToutesLues() {
    await marquerNotificationsLues();
    await afficherNotifications();
    const badge = document.getElementById("notifBadge");
    if (badge) badge.style.display = "none";
    document.getElementById("bellIcon").style.color = "#666";
}

document.addEventListener("DOMContentLoaded", () => {
    const user = getUser();
    if (!user) return;
    createNotifBell();
});