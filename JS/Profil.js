// ========================
// 👤 PROFIL
// ========================

let profilPseudo = document.getElementById("profilPseudo");

if (profilPseudo) {

    let user = getUser();

    if (!user) {
        window.location.href = "connexion.html";
    } else {
        document.getElementById("profilPseudo").textContent = user.pseudo;
        document.getElementById("profilVille").textContent = user.ville || "Ville non renseignée";

        // Âge
        if (user.naissance) {
            let age = new Date().getFullYear() - new Date(user.naissance).getFullYear();
            document.getElementById("profilAge").textContent = age;
        } else {
            document.getElementById("profilAge").textContent = "?";
        }

        // Taille
        if (user.taille) {
            document.getElementById("profilTaille").textContent = user.taille;
            document.getElementById("profilTailleWrap").style.display = "inline";
        }

        // Photo principale
        let photo = document.getElementById("profilPhoto");
        if (photo) photo.src = user.photo || "https://via.placeholder.com/80";

        // Description
        let desc = document.getElementById("profilDescription");
        if (desc) desc.textContent = user.description || "Aucune description pour l'instant...";

        // Ce que je cherche
        let recherche = document.getElementById("profilRecherche");
        if (recherche) recherche.textContent = "🎯 Cherche : " + (user.recherche || "Non renseigné");

        // Centres d'intérêt
        let interetsBox = document.getElementById("profilInterets");
        if (interetsBox && user.interets) {
            user.interets.split(",").forEach(i => {
                let badge = document.createElement("span");
                badge.className = "interet-badge";
                badge.textContent = i.trim();
                interetsBox.appendChild(badge);
            });
        }

        // Galerie photos
        if (user.photos && user.photos.length > 0) {
            let galerieSection = document.getElementById("galerieSection");
            let galerieGrid = document.getElementById("galerieGrid");
            if (galerieSection && galerieGrid) {
                galerieSection.style.display = "block";
                user.photos.forEach(src => {
                    if (!src) return;
                    let img = document.createElement("img");
                    img.src = src;
                    img.className = "galerie-photo";
                    img.addEventListener("click", () => ouvrirLightbox(src));
                    galerieGrid.appendChild(img);
                });
            }
        }

        // Stats
        let likes = getLikes();
        let messages = getChat();
        let likesRecus = likes.filter(l => l.vers === user.email).length;
        let matchs = likes.filter(l =>
            l.vers === user.email &&
            likes.find(l2 => l2.de === user.email && l2.vers === l.de)
        ).length;
        let messagesCount = messages.filter(m =>
            m.from === user.email || m.to === user.email
        ).length;

        document.getElementById("statLikes").textContent = likesRecus;
        document.getElementById("statMatchs").textContent = matchs;
        document.getElementById("statMessages").textContent = messagesCount;
    }
}

// ========================
// 🖼️ LIGHTBOX
// ========================

function ouvrirLightbox(src) {
    let lb = document.createElement("div");
    lb.className = "lightbox";
    lb.innerHTML = `
        <button class="lightbox-close" onclick="this.parentElement.remove()">✕</button>
        <img src="${src}">
    `;
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.remove(); });
    document.body.appendChild(lb);
}

// ========================
// ✏️ TOGGLE EDIT
// ========================

function toggleEdit() {
    const box = document.getElementById("editProfil");
    if (!box) return;
    box.style.display = box.style.display === "block" ? "none" : "block";
}