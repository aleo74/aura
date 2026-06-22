// ========================
// 💬 CHAT SYSTEM
// ========================

let chatTarget = null;
let openConversations = [];

// ========================
// 🚫 FILTRAGE MESSAGES
// ========================

const MOTS_INTERDITS = [
    "darknet", "deepweb", "onion", "tor browser",
    "cocaine", "heroine", "drogue", "dealer",
    "pédophile", "pedo", "mineur", "cp",
    "arnaque", "scam", "western union", "moneygram",
    "virement", "bitcoin", "crypto", "investissement"
];

const REGEX_LIENS = /https?:\/\/[^\s]+|www\.[^\s]+|[a-z0-9-]+\.(onion|to|cc|biz|ru|tk)/gi;
const REGEX_TELEPHONE = /(\+33|0033|0)[1-9]([0-9]{8})|(\d[\s.-]?){10}/g;
const REGEX_EMAIL = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

function filtrerMessage(text) {
    if (REGEX_LIENS.test(text)) {
        REGEX_LIENS.lastIndex = 0;
        return { bloque: true, raison: "🔗 Les liens externes ne sont pas autorisés." };
    }
    if (REGEX_TELEPHONE.test(text)) {
        REGEX_TELEPHONE.lastIndex = 0;
        return { bloque: true, raison: "📱 Les numéros de téléphone ne sont pas autorisés dans le chat." };
    }
    if (REGEX_EMAIL.test(text)) {
        REGEX_EMAIL.lastIndex = 0;
        return { bloque: true, raison: "📧 Les adresses email ne sont pas autorisées dans le chat." };
    }
    let textLower = text.toLowerCase();
    for (let mot of MOTS_INTERDITS) {
        if (textLower.includes(mot)) {
            return { bloque: true, raison: "🚫 Ce message contient du contenu non autorisé." };
        }
    }
    return { bloque: false };
}

// ========================
// 💬 NOTIFICATION BADGE
// ========================

async function updateBadge() {
    let user = getUser();
    if (!user) return;

    let messages = await getChatAsync();
    let read = JSON.parse(localStorage.getItem("messages_lus")) || [];

    let unread = messages.filter(m =>
        m.to === user.email && !read.includes(String(m.id))
    ).length;

    let badges = document.querySelectorAll(".chat-badge");
    badges.forEach(b => {
        b.textContent = unread;
        b.style.display = unread > 0 ? "flex" : "none";
    });
}

// ========================
// 💬 BULLE FLOTTANTE
// ========================

function createFloatingBubble() {
    if (document.getElementById("chatBubble")) return;

    let bubble = document.createElement("div");
    bubble.id = "chatBubble";
    bubble.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        width: 52px;
        height: 52px;
        background: #e8457a;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 22px;
        cursor: pointer;
        z-index: 9999;
        transition: transform 0.2s;
        box-shadow: 0 4px 20px #e8457a44;
    `;
    bubble.innerHTML = `
        💬
        <div class="chat-badge" style="
            position: absolute;
            top: -4px;
            right: -4px;
            background: #fff;
            color: #e8457a;
            border-radius: 50%;
            width: 18px;
            height: 18px;
            font-size: 10px;
            font-weight: 700;
            display: none;
            align-items: center;
            justify-content: center;
            font-family: Inter, sans-serif;
        ">0</div>
    `;

    bubble.addEventListener("mouseenter", () => bubble.style.transform = "scale(1.1)");
    bubble.addEventListener("mouseleave", () => bubble.style.transform = "scale(1)");
    bubble.addEventListener("click", toggleConversationList);

    document.body.appendChild(bubble);
}

// ========================
// 💬 LISTE CONVERSATIONS
// ========================

async function toggleConversationList() {
    let existing = document.getElementById("convList");
    if (existing) { existing.remove(); return; }

    let user = getUser();
    if (!user) return;

    let messages = await getChatAsync();
    let users = await getUsersAsync();

    let contacts = [];
    messages.forEach(m => {
        let contactEmail = m.from === user.email ? m.to : m.from;
        if (m.from === user.email || m.to === user.email) {
            if (!contacts.includes(contactEmail)) contacts.push(contactEmail);
        }
    });

    let list = document.createElement("div");
    list.id = "convList";
    list.style.cssText = `
        position: fixed;
        bottom: 90px;
        right: 24px;
        width: 280px;
        background: #161616;
        border: 0.5px solid #ffffff15;
        border-radius: 16px;
        z-index: 9998;
        overflow: hidden;
        font-family: Inter, sans-serif;
    `;

    list.innerHTML = `
        <div style="padding: 14px 16px; border-bottom: 0.5px solid #ffffff10; font-family: Syne, sans-serif; font-size: 15px; font-weight: 700; color: #fff;">
            💬 Messages
        </div>
    `;

    if (contacts.length === 0) {
        list.innerHTML += `<div style="padding: 20px; text-align: center; color: #444; font-size: 13px;">Aucune conversation pour l'instant</div>`;
    } else {
        contacts.forEach(email => {
            let contact = users.find(u => u.email === email);
            if (!contact) return;

            let lastMsg = messages.filter(m =>
                (m.from === user.email && m.to === email) ||
                (m.from === email && m.to === user.email)
            ).pop();

            let read = JSON.parse(localStorage.getItem("messages_lus")) || [];
            let unreadCount = messages.filter(m =>
                m.from === email && m.to === user.email && !read.includes(String(m.id))
            ).length;

            let row = document.createElement("div");
            row.style.cssText = `display:flex;align-items:center;gap:10px;padding:10px 16px;cursor:pointer;border-bottom:0.5px solid #ffffff08;transition:background 0.15s;`;
            row.innerHTML = `
                <div style="width:38px;height:38px;border-radius:50%;background:#e8457a22;border:0.5px solid #e8457a44;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">
                    ${contact.photo ? `<img src="${contact.photo}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">` : "👤"}
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:13px;font-weight:500;color:#fff;margin-bottom:2px;">${contact.pseudo}</div>
                    <div style="font-size:11px;color:#444;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${lastMsg ? lastMsg.text : ""}</div>
                </div>
                ${unreadCount > 0 ? `<div style="background:#e8457a;color:#fff;border-radius:50%;width:18px;height:18px;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;">${unreadCount}</div>` : ""}
            `;

            row.addEventListener("mouseenter", () => row.style.background = "#1e1e1e");
            row.addEventListener("mouseleave", () => row.style.background = "transparent");
            row.addEventListener("click", () => { list.remove(); ouvrirChat(email); });
            list.appendChild(row);
        });
    }

    document.body.appendChild(list);

    setTimeout(() => {
        document.addEventListener("click", function handler(e) {
            if (!list.contains(e.target) && e.target.id !== "chatBubble") {
                list.remove();
                document.removeEventListener("click", handler);
            }
        });
    }, 100);
}

// ========================
// 💬 OUVRIR CHAT POPUP
// ========================

async function ouvrirChat(email) {
    if (document.getElementById("chat-" + email.replace(/[@.]/g, "_"))) return;

    let users = await getUsersAsync();
    let contact = users.find(u => u.email === email);
    if (!contact) return;

    chatTarget = email;
    localStorage.setItem("chatTarget", email);

    let id = "chat-" + email.replace(/[@.]/g, "_");
    let offset = openConversations.length * 310;

    let popup = document.createElement("div");
    popup.id = id;
    popup.style.cssText = `
        position: fixed;
        bottom: 0;
        right: ${90 + offset}px;
        width: 290px;
        height: 380px;
        background: #161616;
        border: 0.5px solid #ffffff15;
        border-radius: 16px 16px 0 0;
        display: flex;
        flex-direction: column;
        z-index: 9997;
        font-family: Inter, sans-serif;
        overflow: hidden;
    `;

    popup.innerHTML = `
        <div style="background:#1a0d12;border-bottom:0.5px solid #ffffff10;padding:10px 14px;display:flex;align-items:center;gap:10px;cursor:pointer;" onclick="togglePopupSize('${id}')">
            <div style="width:32px;height:32px;border-radius:50%;background:#e8457a22;border:0.5px solid #e8457a44;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;">
                ${contact.photo ? `<img src="${contact.photo}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">` : "👤"}
            </div>
            <div style="flex:1;">
                <div style="font-size:13px;font-weight:500;color:#fff;font-family:Syne,sans-serif;">${contact.pseudo}</div>
                <div style="font-size:10px;color:#e8457a;">📍 ${contact.ville || ""}</div>
            </div>
            <button onclick="event.stopPropagation(); fermerChat('${id}', '${email}')" style="background:none;border:none;color:#444;cursor:pointer;font-size:16px;padding:4px;">✕</button>
        </div>
        <div id="msgs-${id}" style="flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px;"></div>
        <div id="filtreMsg-${id}" style="display:none;padding:6px 10px;font-size:11px;color:#ff6b6b;background:#ff444418;border-top:0.5px solid #ff444433;"></div>
        <div style="display:flex;border-top:0.5px solid #ffffff10;padding:8px;">
            <input id="input-${id}" placeholder="Écrire..." style="flex:1;background:#0d0d0d;border:0.5px solid #ffffff15;border-radius:20px;padding:8px 12px;color:#fff;font-size:13px;outline:none;font-family:Inter,sans-serif;">
            <button onclick="envoyerChatPopup('${email}', '${id}')" style="background:#e8457a;border:none;border-radius:50%;width:34px;height:34px;margin-left:6px;cursor:pointer;font-size:14px;color:#fff;flex-shrink:0;">➤</button>
        </div>
    `;

    popup.querySelector(`#input-${id}`).addEventListener("keydown", e => {
        if (e.key === "Enter") envoyerChatPopup(email, id);
    });

    document.body.appendChild(popup);
    openConversations.push(email);

    marquerLu(email);
    loadChatPopup(email, id);
}

// ========================
// 💬 FERMER CHAT
// ========================

function fermerChat(id, email) {
    let el = document.getElementById(id);
    if (el) el.remove();
    openConversations = openConversations.filter(e => e !== email);
    openConversations.forEach((e, i) => {
        let popupId = "chat-" + e.replace(/[@.]/g, "_");
        let p = document.getElementById(popupId);
        if (p) p.style.right = (90 + i * 310) + "px";
    });
}

// ========================
// 💬 TOGGLE TAILLE POPUP
// ========================

function togglePopupSize(id) {
    let popup = document.getElementById(id);
    if (!popup) return;
    let msgs = popup.querySelector(`[id^="msgs-"]`);
    let input = popup.querySelector("input");
    if (popup.style.height === "40px") {
        popup.style.height = "380px";
        if (msgs) msgs.style.display = "flex";
        if (input) input.parentElement.style.display = "flex";
    } else {
        popup.style.height = "40px";
        if (msgs) msgs.style.display = "none";
        if (input) input.parentElement.style.display = "none";
    }
}

// ========================
// 💬 ENVOYER MESSAGE
// ========================

async function envoyerChatPopup(email, id) {
    let input = document.getElementById("input-" + id);
    if (!input) return;

    let text = input.value.trim();
    if (!text) return;

    let filtre = filtrerMessage(text);
    if (filtre.bloque) {
        let msgFiltre = document.getElementById("filtreMsg-" + id);
        if (msgFiltre) {
            msgFiltre.textContent = filtre.raison;
            msgFiltre.style.display = "block";
            setTimeout(() => msgFiltre.style.display = "none", 3000);
        }
        input.value = "";
        return;
    }

    let user = getUser();
    if (!user) return;

    try {
        const token = localStorage.getItem('aura_token');
        const res = await fetch('https://aura-backend-dmm6.onrender.com/api/message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ to_email: email, texte: text })
        });

        const data = await res.json();

        if (!res.ok) {
            let msgFiltre = document.getElementById("filtreMsg-" + id);
            if (msgFiltre) {
                msgFiltre.textContent = data.error || 'Message non envoyé.';
                msgFiltre.style.display = "block";
                setTimeout(() => msgFiltre.style.display = "none", 3000);
            }
            return;
        }

        input.value = "";
        loadChatPopup(email, id);
    } catch (err) {
        console.error(err);
    }
}

    // Sauvegarder via API ET localStorage
    await saveMessage(user.email, email, text, temps);

    logMessage(user.email, email);

    input.value = "";
    loadChatPopup(email, id);
}

// ========================
// 💬 CHARGER MESSAGES
// ========================

async function loadChatPopup(email, id) {
    let zone = document.getElementById("msgs-" + id);
    if (!zone) return;

    let user = getUser();
    let messages = await getChatAsync();

    zone.innerHTML = "";

    messages
        .filter(m =>
            (m.from === user.email && m.to === email) ||
            (m.from === email && m.to === user.email)
        )
        .forEach(m => {
            let isMine = m.from === user.email;
            let div = document.createElement("div");
            div.style.cssText = `
                max-width: 80%;
                padding: 7px 11px;
                border-radius: ${isMine ? "14px 14px 4px 14px" : "14px 14px 14px 4px"};
                background: ${isMine ? "#e8457a" : "#222"};
                color: #fff;
                font-size: 13px;
                align-self: ${isMine ? "flex-end" : "flex-start"};
                line-height: 1.4;
            `;
            div.innerHTML = `${m.text}<div style="font-size:10px;opacity:0.6;margin-top:3px;text-align:right;">${m.time || ""}</div>`;
            zone.appendChild(div);
        });

    zone.scrollTop = zone.scrollHeight;
}

// ========================
// 💬 MARQUER LU
// ========================

async function marquerLu(email) {
    let user = getUser();
    if (!user) return;

    let messages = await getChatAsync();
    let read = JSON.parse(localStorage.getItem("messages_lus")) || [];

    messages
        .filter(m => m.from === email && m.to === user.email)
        .forEach(m => { if (!read.includes(String(m.id))) read.push(String(m.id)); });

    localStorage.setItem("messages_lus", JSON.stringify(read));
    updateBadge();
}

// ========================
// 💬 INIT
// ========================

document.addEventListener("DOMContentLoaded", () => {
    let user = getUser();
    if (!user) return;

    createFloatingBubble();
    updateBadge();

    setInterval(() => {
        updateBadge();
        openConversations.forEach(email => {
            let id = "chat-" + email.replace(/[@.]/g, "_");
            loadChatPopup(email, id);
        });
    }, 3000);
});