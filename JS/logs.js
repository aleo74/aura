// ========================
// 📝 SYSTÈME DE LOGS
// ========================

const CATEGORIES = {
    INSCRIPTION: "logs_inscription",
    CONNEXION: "logs_connexion",
    SIGNALEMENT: "logs_signalement",
    MESSAGE: "logs_message",
    LIKE: "logs_like",
    MATCH: "logs_match",
    ERREUR: "logs_erreur",
    ABONNEMENT: "logs_abonnement"
};

function getLogs(categorie) {
    return JSON.parse(localStorage.getItem(categorie)) || [];
}

function ajouterLog(categorie, data) {
    let logs = getLogs(categorie);
    logs.push({
        id: Date.now() + Math.random().toString(36).substr(2, 5),
        date: new Date().toLocaleDateString("fr-FR"),
        heure: new Date().toLocaleTimeString("fr-FR"),
        timestamp: Date.now(),
        ...data
    });
    localStorage.setItem(categorie, JSON.stringify(logs));
}

// ========================
// 📝 LOGS INSCRIPTION
// ========================

function logInscription(user) {
    ajouterLog(CATEGORIES.INSCRIPTION, {
        pseudo: user.pseudo,
        ville: user.ville,
        sexe: user.sexe,
        recherche: user.recherche,
        age: user.naissance
            ? new Date().getFullYear() - new Date(user.naissance).getFullYear()
            : "?"
    });
}

// ========================
// 📝 LOGS CONNEXION
// ========================

function logConnexion(email, succes, raison = null) {
    ajouterLog(CATEGORIES.CONNEXION, {
        email,
        succes,
        raison: raison || (succes ? "Connexion réussie" : "Identifiants incorrects")
    });
}

// ========================
// 📝 LOGS SIGNALEMENT
// ========================

function logSignalement(de, vers, raison) {
    ajouterLog(CATEGORIES.SIGNALEMENT, {
        de,
        vers,
        raison
    });
}

// ========================
// 📝 LOGS MESSAGE
// ========================

function logMessage(de, vers) {
    ajouterLog(CATEGORIES.MESSAGE, {
        de,
        vers
    });
}

// ========================
// 📝 LOGS LIKE
// ========================

function logLike(de, vers) {
    ajouterLog(CATEGORIES.LIKE, {
        de,
        vers
    });
}

// ========================
// 📝 LOGS MATCH
// ========================

function logMatch(user1, user2) {
    ajouterLog(CATEGORIES.MATCH, {
        user1,
        user2
    });
}

// ========================
// 📝 LOGS ERREUR
// ========================

function logErreur(message, page) {
    ajouterLog(CATEGORIES.ERREUR, {
        message,
        page: page || window.location.pathname
    });
}

// ========================
// 📝 LOGS ABONNEMENT
// ========================

function logAbonnement(email, plan, action) {
    ajouterLog(CATEGORIES.ABONNEMENT, {
        email,
        plan,
        action
    });
}

// ========================
// 📊 STATS GLOBALES
// ========================

function getStats() {
    return {
        inscriptions: getLogs(CATEGORIES.INSCRIPTION).length,
        connexions: getLogs(CATEGORIES.CONNEXION).filter(l => l.succes).length,
        connexionsEchouees: getLogs(CATEGORIES.CONNEXION).filter(l => !l.succes).length,
        signalements: getLogs(CATEGORIES.SIGNALEMENT).length,
        messages: getLogs(CATEGORIES.MESSAGE).length,
        likes: getLogs(CATEGORIES.LIKE).length,
        matchs: getLogs(CATEGORIES.MATCH).length,
        erreurs: getLogs(CATEGORIES.ERREUR).length,
        abonnements: getLogs(CATEGORIES.ABONNEMENT).filter(l => l.action === "souscription").length
    };
}

// ========================
// 🧹 NETTOYER VIEUX LOGS
// ========================

function nettoyerVieuxLogs(joursMax = 30) {
    let limite = Date.now() - (joursMax * 24 * 60 * 60 * 1000);
    Object.values(CATEGORIES).forEach(cat => {
        let logs = getLogs(cat).filter(l => l.timestamp > limite);
        localStorage.setItem(cat, JSON.stringify(logs));
    });
}

nettoyerVieuxLogs(30);