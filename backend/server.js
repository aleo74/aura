// ============================================================
//  AURA — server.js
// ============================================================
const express   = require('express');
const mysql     = require('mysql2');
const jwt       = require('jsonwebtoken');
const bcrypt    = require('bcryptjs');
const cors      = require('cors');
const dotenv    = require('dotenv');
const crypto    = require('crypto');
const rateLimit = require('express-rate-limit');
const helmet    = require('helmet');
dotenv.config();

const app = express();

// Derrière le proxy Render : nécessaire pour obtenir la vraie IP (rate limiting)
app.set('trust proxy', 1);

// En-têtes de sécurité (API JSON : HSTS, noSniff, frameguard, etc.)
app.use(helmet());

// ─── CORS : liste blanche d'origines ─────────────────────────
// Définir ALLOWED_ORIGINS="https://mon-front,https://autre" en prod pour verrouiller.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    // Pas d'origine (curl/app mobile) ou allowlist vide => autorisé (compat déploiement)
    if (!origin || ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) {
      return cb(null, true);
    }
    return cb(new Error('Origine non autorisée par CORS.'));
  }
}));

app.use(express.json({ limit: '10mb' }));

// ─── Rate limiting ───────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 60 * 1000, max: 120,
  standardHeaders: true, legacyHeaders: false
});
// Limiteur strict pour les routes sensibles (anti brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Trop de tentatives. Réessayez dans quelques minutes.' }
});
app.use('/api/', globalLimiter);

// ─── Connexion MySQL ─────────────────────────────────────────
const db = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT || 3306,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// ─── Validation des entrées ──────────────────────────────────
const SEXES      = ['Homme', 'Femme', 'Autre'];
const RECHERCHES = ['Relation', 'Amitié', 'Discussion'];
const SEEK_GENRES = ['ALL', 'Homme', 'Femme', 'Autre'];

function isEmail(s) {
  return typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
function isStrongPassword(s) {
  return typeof s === 'string' && s.length >= 8 && /[A-Z]/.test(s) && /[0-9]/.test(s);
}
function ageDepuisNaissance(naissance) {
  if (!naissance) return null;
  const d = new Date(naissance);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

// Résout un identifiant public (UUID exposé au client) vers l'email interne
async function emailFromPublicId(publicId) {
  if (!publicId || typeof publicId !== 'string') return null;
  const [rows] = await db.promise().query('SELECT email FROM utilisateurs WHERE public_id = ?', [publicId]);
  return rows.length ? rows[0].email : null;
}

// ─── Filtre mots interdits ───────────────────────────────────
const MOTS_INTERDITS = [
  "pédé", "tapette", "fiotte", "gouine", "travelo",
  "nègre", "negro", "nigg", "bougnoule", "raton", "youpin", "feuj", "chinetoque", "nazi",
  "salope", "pute", "chienne", "connasse", "poufiasse",
  "connard", "abruti", "idiot", "attardé", "débile", "crétin",
  "jihad", "daesh", "attentat", "terroriste",
  "tue-toi", "crève", "je vais te tuer",
];

function contientMotInterdit(texte) {
  const normalized = texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return MOTS_INTERDITS.some(mot =>
    normalized.includes(mot.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
  );
}
// ─── Score de confiance ──────────────────────────────────────
const EMAILS_JETABLES = [
  'tempmail.com','guerrillamail.com','mailinator.com','yopmail.com',
  'throwam.com','fakeinbox.com','trashmail.com','sharklasers.com',
  'dispostable.com','maildrop.cc','spamgourmet.com','getairmail.com'
];

function calculerScore(user) {
  let score = 100;
  const flags = [];

  // Email jetable
  const domain = user.email?.split('@')[1]?.toLowerCase();
  if (EMAILS_JETABLES.includes(domain)) {
    score -= 30;
    flags.push('email_jetable');
  }

  // Profil incomplet
  const champs = ['pseudo', 'ville', 'description', 'photo'];
  const manquants = champs.filter(c => !user[c]);
  if (manquants.length > 0) {
    score -= manquants.length * 8;
    flags.push(`profil_incomplet:${manquants.join(',')}`);
  }

  // Pas de photo
  if (!user.photo) {
    score -= 15;
    flags.push('pas_de_photo');
  }

  // Signalements
  if (user.signalements > 0) {
    score -= user.signalements * 10;
    flags.push(`signalements:${user.signalements}`);
  }

  return { score: Math.max(0, Math.min(100, score)), flags };
}

// ─── Middleware JWT ──────────────────────────────────────────
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token      = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant — accès refusé.' });
  jwt.verify(token, process.env.JWT_SECRET, (err, payload) => {
    if (err) return res.status(403).json({ error: 'Token invalide ou expiré.' });
    req.user = payload;
    next();
  });
}

function authenticateAdmin(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token      = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token manquant.' });
  jwt.verify(token, process.env.JWT_SECRET, (err, payload) => {
    if (err || !payload.admin) return res.status(403).json({ error: 'Accès admin requis.' });
    next();
  });
}

// ─── ROUTES PUBLIQUES ────────────────────────────────────────

app.post('/api/admin/login', authLimiter, async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Mot de passe requis.' });
  const hash  = process.env.ADMIN_PASSWORD_HASH;
  const plain = process.env.ADMIN_PASSWORD;
  let ok = false;
  if (hash)       ok = await bcrypt.compare(password, hash);
  else if (plain) ok = password === plain;
  else            return res.status(500).json({ error: 'Authentification admin non configurée.' });
  if (!ok) return res.status(401).json({ error: 'Mot de passe incorrect.' });
  const token = jwt.sign({ admin: true }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token });
});

app.post('/api/inscription', authLimiter, async (req, res) => {
  const { pseudo, email, motdepasse, naissance, ville, sexe, recherche, questionSecrete, reponseSecrete } = req.body;
  if (!email || !motdepasse || !pseudo) return res.status(400).json({ error: 'Pseudo, email et mot de passe requis.' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Adresse email invalide.' });
  if (!isStrongPassword(motdepasse)) return res.status(400).json({ error: 'Mot de passe trop faible (8 caractères, 1 majuscule, 1 chiffre).' });
  const pseudoTrim = String(pseudo).trim();
  if (pseudoTrim.length < 2 || pseudoTrim.length > 40) return res.status(400).json({ error: 'Pseudo invalide (2 à 40 caractères).' });
  const age = ageDepuisNaissance(naissance);
  if (age === null) return res.status(400).json({ error: 'Date de naissance invalide.' });
  if (age < 18) return res.status(400).json({ error: 'Vous devez avoir au moins 18 ans.' });
  if (sexe && !SEXES.includes(sexe)) return res.status(400).json({ error: 'Valeur « sexe » invalide.' });
  if (recherche && !RECHERCHES.includes(recherche)) return res.status(400).json({ error: 'Valeur « recherche » invalide.' });
  if (ville && String(ville).length > 80) return res.status(400).json({ error: 'Ville trop longue.' });
  try {
    const [rows] = await db.promise().query('SELECT id FROM utilisateurs WHERE email = ?', [email]);
    if (rows.length > 0) return res.status(409).json({ error: 'Email déjà utilisé.' });
    const hash = await bcrypt.hash(motdepasse, 12);
    const token = crypto.randomBytes(32).toString('hex');
    const publicId = crypto.randomUUID();
    // La réponse secrète est hashée (normalisée minuscule/trim pour rester insensible à la casse)
    const reponseHash = reponseSecrete
      ? await bcrypt.hash(String(reponseSecrete).toLowerCase().trim(), 10)
      : null;
    await db.promise().query(
      `INSERT INTO utilisateurs (public_id, pseudo, email, motdepasse, naissance, ville, sexe, recherche, question_secrete, reponse_secrete, token_verification, verifie) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, true)`,
      [publicId, pseudo, email, hash, naissance, ville, sexe, recherche, questionSecrete || null, reponseHash, token]
    );
    res.status(201).json({ message: 'Inscription réussie !' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/connexion', authLimiter, async (req, res) => {
  const { email, motdepasse } = req.body;
  try {
    const [rows] = await db.promise().query('SELECT * FROM utilisateurs WHERE email = ?', [email]);
    if (rows.length === 0) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    const user = rows[0];
    const ok   = await bcrypt.compare(motdepasse, user.motdepasse);
    if (!ok) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const { motdepasse: _, ...userSafe } = user;
    res.json({ token, user: userSafe });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── ROUTES PROTÉGÉES ────────────────────────────────────────

app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT public_id, pseudo, ville, sexe, recherche, profession, interets, description, photo, photos, taille, naissance FROM utilisateurs WHERE email != ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.put('/api/user/:email', authenticateToken, async (req, res) => {
  const { email } = req.params;
  if (email !== req.user.email) return res.status(403).json({ error: 'Action non autorisée.' });
  const { pseudo, ville, description, profession, interets, taille, photo, photos } = req.body;
  if (pseudo !== undefined && (String(pseudo).trim().length < 2 || String(pseudo).trim().length > 40))
    return res.status(400).json({ error: 'Pseudo invalide (2 à 40 caractères).' });
  if (ville && String(ville).length > 80)            return res.status(400).json({ error: 'Ville trop longue.' });
  if (description && String(description).length > 1000) return res.status(400).json({ error: 'Description trop longue (1000 max).' });
  if (profession && String(profession).length > 80)  return res.status(400).json({ error: 'Profession trop longue.' });
  if (interets && String(interets).length > 300)     return res.status(400).json({ error: 'Liste d\'intérêts trop longue.' });
  let tailleVal = taille && taille !== '' ? parseInt(taille) : null;
  if (tailleVal !== null && (isNaN(tailleVal) || tailleVal < 100 || tailleVal > 250))
    return res.status(400).json({ error: 'Taille invalide (100 à 250 cm).' });
  try {
    await db.promise().query(
      `UPDATE utilisateurs SET pseudo=?, ville=?, description=?, profession=?, interets=?, taille=?, photo=?, photos=? WHERE email=?`,
      [pseudo, ville, description, profession, interets, tailleVal, photo, photos, email]
    );
    res.json({ message: 'Profil mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/like', authenticateToken, async (req, res) => {
  const { vers_public_id } = req.body;
  const de_email = req.user.email;
  if (!vers_public_id) return res.status(400).json({ error: 'Destinataire requis.' });
  const vers_email = await emailFromPublicId(vers_public_id);
  if (!vers_email) return res.status(404).json({ error: 'Profil introuvable.' });
  if (vers_email === de_email) return res.status(400).json({ error: 'Action invalide.' });
  try {
    await db.promise().query('INSERT IGNORE INTO likes (de_email, vers_email) VALUES (?, ?)', [de_email, vers_email]);
    const [rows] = await db.promise().query(
      'SELECT id FROM likes WHERE de_email = ? AND vers_email = ?', [vers_email, de_email]
    );
    const isMatch = rows.length > 0;
    if (isMatch) {
      const [[moi]]   = await db.promise().query('SELECT pseudo FROM utilisateurs WHERE email = ?', [de_email]);
      const [[autre]] = await db.promise().query('SELECT pseudo FROM utilisateurs WHERE email = ?', [vers_email]);
      await db.promise().query('INSERT INTO notifications (email, type, contenu) VALUES (?, ?, ?)', [de_email, 'match', `💞 Tu as un match avec ${autre.pseudo} !`]);
      await db.promise().query('INSERT INTO notifications (email, type, contenu) VALUES (?, ?, ?)', [vers_email, 'match', `💞 Tu as un match avec ${moi.pseudo} !`]);
    }
    res.json({ like: true, match: isMatch });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/likes', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT u.public_id, u.pseudo, u.photo, u.ville FROM likes l JOIN utilisateurs u ON u.email = l.de_email WHERE l.vers_email = ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/message', authenticateToken, async (req, res) => {
  const { to_public_id, texte } = req.body;
  const from_email = req.user.email;
  if (!to_public_id || !texte) return res.status(400).json({ error: 'Destinataire et texte requis.' });
  if (typeof texte !== 'string' || texte.trim().length === 0 || texte.length > 2000) {
    return res.status(400).json({ error: 'Message invalide (2000 caractères max).' });
  }
  const to_email = await emailFromPublicId(to_public_id);
  if (!to_email) return res.status(404).json({ error: 'Profil introuvable.' });
  if (to_email === from_email) return res.status(400).json({ error: 'Action invalide.' });
  if (contientMotInterdit(texte)) {
    return res.status(400).json({ error: 'Votre message contient des termes inappropriés.', interdit: true });
  }
  try {
    // Blocage dans un sens ou l'autre => interdit
    const [blk] = await db.promise().query(
      'SELECT 1 FROM blocages WHERE (de_email = ? AND vers_email = ?) OR (de_email = ? AND vers_email = ?) LIMIT 1',
      [from_email, to_email, to_email, from_email]
    );
    if (blk.length) return res.status(403).json({ error: 'Conversation impossible.' });

    // Un match réciproque (like dans les deux sens) est requis pour écrire
    const [match] = await db.promise().query(
      `SELECT 1 FROM likes l1
       JOIN likes l2 ON l1.de_email = l2.vers_email AND l1.vers_email = l2.de_email
       WHERE l1.de_email = ? AND l1.vers_email = ? LIMIT 1`,
      [from_email, to_email]
    );
    if (!match.length) {
      return res.status(403).json({ error: 'Vous devez être en match pour envoyer un message.', match: false });
    }

    const [userRows] = await db.promise().query('SELECT premium FROM utilisateurs WHERE email = ?', [from_email]);
    const isPremium = userRows[0]?.premium || false;
    if (!isPremium) {
      const [[{ count }]] = await db.promise().query(
        'SELECT COUNT(*) as count FROM messages WHERE from_email = ? AND to_email = ?', [from_email, to_email]
      );
      if (count >= 3) {
        return res.status(403).json({ error: 'Limite atteinte. Passe à la formule Connexion pour envoyer des messages illimités !', limite: true });
      }
    }
    const temps = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    await db.promise().query('INSERT INTO messages (from_email, to_email, texte, temps) VALUES (?, ?, ?, ?)', [from_email, to_email, texte, temps]);
    res.status(201).json({ message: 'Message envoyé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/messages', authenticateToken, async (req, res) => {
  const meEmail = req.user.email;
  try {
    const withEmail = await emailFromPublicId(req.query.with);
    if (!withEmail) return res.json([]);
    const [rows] = await db.promise().query(
      `SELECT id, texte, temps, from_email FROM messages WHERE (from_email = ? AND to_email = ?) OR (from_email = ? AND to_email = ?) ORDER BY created_at ASC`,
      [meEmail, withEmail, withEmail, meEmail]
    );
    res.json(rows.map(m => ({ id: m.id, texte: m.texte, temps: m.temps, from_me: m.from_email === meEmail })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/signalement', authenticateToken, async (req, res) => {
  const { vers_public_id, raison } = req.body;
  const de_email = req.user.email;
  const vers_email = await emailFromPublicId(vers_public_id);
  if (!vers_email) return res.status(404).json({ error: 'Profil introuvable.' });
  if (raison && String(raison).length > 255) return res.status(400).json({ error: 'Raison trop longue.' });
  try {
    await db.promise().query('INSERT INTO signalements (de_email, vers_email, raison) VALUES (?, ?, ?)', [de_email, vers_email, raison]);
    await db.promise().query('UPDATE utilisateurs SET signalements = signalements + 1 WHERE email = ?', [vers_email]);
    res.json({ message: 'Signalement envoyé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/bloquer', authenticateToken, async (req, res) => {
  const { vers_public_id } = req.body;
  const de_email = req.user.email;
  const vers_email = await emailFromPublicId(vers_public_id);
  if (!vers_email) return res.status(404).json({ error: 'Profil introuvable.' });
  try {
    await db.promise().query('INSERT IGNORE INTO blocages (de_email, vers_email) VALUES (?, ?)', [de_email, vers_email]);
    res.json({ message: 'Utilisateur bloqué.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/debloquer', authenticateToken, async (req, res) => {
  const { vers_public_id } = req.body;
  const de_email = req.user.email;
  const vers_email = await emailFromPublicId(vers_public_id);
  if (!vers_email) return res.status(404).json({ error: 'Profil introuvable.' });
  try {
    await db.promise().query('DELETE FROM blocages WHERE de_email = ? AND vers_email = ?', [de_email, vers_email]);
    res.json({ message: 'Utilisateur débloqué.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/bloques', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT u.public_id, u.pseudo, u.photo, u.ville FROM blocages b JOIN utilisateurs u ON u.email = b.vers_email WHERE b.de_email = ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM notifications WHERE email = ? ORDER BY created_at DESC LIMIT 20',
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.put('/api/notifications/lues', authenticateToken, async (req, res) => {
  try {
    await db.promise().query('UPDATE notifications SET lu = true WHERE email = ?', [req.user.email]);
    res.json({ message: 'Notifications lues.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── ROUTES ADMIN ────────────────────────────────────────────

app.get('/api/admin/stats', authenticateAdmin, async (req, res) => {
  try {
    const [[{ utilisateurs }]] = await db.promise().query('SELECT COUNT(*) as utilisateurs FROM utilisateurs');
    const [[{ messages }]]     = await db.promise().query('SELECT COUNT(*) as messages FROM messages');
    const [[{ likes }]]        = await db.promise().query('SELECT COUNT(*) as likes FROM likes');
    const [[{ signalements }]] = await db.promise().query('SELECT COUNT(*) as signalements FROM signalements');
    res.json({ utilisateurs, messages, likes, signalements });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/admin/utilisateurs', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT id, pseudo, email, ville, sexe, verifie, signalements, created_at FROM utilisateurs ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/admin/messages', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM messages ORDER BY created_at DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/admin/likes', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM likes ORDER BY created_at DESC LIMIT 100');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/admin/signalements', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM signalements ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.delete('/api/admin/utilisateur/:id', authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await db.promise().query('DELETE FROM utilisateurs WHERE id = ?', [id]);
    res.json({ message: 'Utilisateur supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});
// Score de confiance d'un utilisateur
app.get('/api/admin/score/:id', authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const [[user]] = await db.promise().query('SELECT * FROM utilisateurs WHERE id = ?', [id]);
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' });
    const { score, flags } = calculerScore(user);
    res.json({ score, flags, niveau: score >= 80 ? 'valide' : score >= 50 ? 'suspect' : 'bloque' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Scores de tous les utilisateurs
app.get('/api/admin/scores', authenticateAdmin, async (req, res) => {
  try {
    const [users] = await db.promise().query('SELECT * FROM utilisateurs ORDER BY created_at DESC');
    const scores = users.map(u => {
      const { score, flags } = calculerScore(u);
      return {
        id: u.id, pseudo: u.pseudo, email: u.email,
        score, flags,
        niveau: score >= 80 ? 'valide' : score >= 50 ? 'suspect' : 'bloque'
      };
    });
    res.json(scores);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Bannir un utilisateur
app.post('/api/admin/bannir/:id', authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await db.promise().query('UPDATE utilisateurs SET verifie = false WHERE id = ?', [id]);
    res.json({ message: 'Utilisateur banni.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Valider un utilisateur
app.post('/api/admin/valider/:id', authenticateAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await db.promise().query('UPDATE utilisateurs SET verifie = true, signalements = 0 WHERE id = ?', [id]);
    res.json({ message: 'Utilisateur validé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Supprimer une conversation
app.delete('/api/messages/:publicId', authenticateToken, async (req, res) => {
  const meEmail = req.user.email;
  try {
    const email = await emailFromPublicId(req.params.publicId);
    if (!email) return res.status(404).json({ error: 'Profil introuvable.' });
    await db.promise().query(
      `DELETE FROM messages WHERE (from_email = ? AND to_email = ?) OR (from_email = ? AND to_email = ?)`,
      [meEmail, email, email, meEmail]
    );
    res.json({ message: 'Conversation supprimée.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});
// Mettre à jour la géolocalisation
app.put('/api/user/geo', authenticateToken, async (req, res) => {
  const { lat, lon, seek_genre, seek_age_min, seek_age_max, seek_radius_km } = req.body;
  if (lat !== undefined && lat !== null && (typeof lat !== 'number' || lat < -90 || lat > 90))
    return res.status(400).json({ error: 'Latitude invalide.' });
  if (lon !== undefined && lon !== null && (typeof lon !== 'number' || lon < -180 || lon > 180))
    return res.status(400).json({ error: 'Longitude invalide.' });
  if (seek_genre && !SEEK_GENRES.includes(seek_genre))
    return res.status(400).json({ error: 'Critère de genre invalide.' });
  const ageMin = seek_age_min || 18;
  const ageMax = seek_age_max || 99;
  if (ageMin < 18 || ageMax > 120 || ageMin > ageMax)
    return res.status(400).json({ error: 'Tranche d\'âge invalide (18 min).' });
  const radius = seek_radius_km || 50;
  if (radius < 1 || radius > 20000)
    return res.status(400).json({ error: 'Rayon invalide.' });
  try {
    await db.promise().query(
      `UPDATE utilisateurs SET lat=?, lon=?, seek_genre=?, seek_age_min=?, seek_age_max=?, seek_radius_km=? WHERE email=?`,
      [lat, lon, seek_genre || 'ALL', ageMin, ageMax, radius, req.user.email]
    );
    res.json({ message: 'Géolocalisation mise à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/decouverte', authenticateToken, async (req, res) => {
  try {
    const [[moi]] = await db.promise().query('SELECT * FROM utilisateurs WHERE email = ?', [req.user.email]);
    if (!moi) return res.status(404).json({ error: 'Utilisateur introuvable.' });

    // Mes préférences privées
    const [mesPrefsRows] = await db.promise().query('SELECT * FROM preferences WHERE email = ?', [req.user.email]);
    const mesPrefs = mesPrefsRows[0] || null;

    const radius = moi.seek_radius_km || 50;
    const seekGenre = moi.seek_genre || 'ALL';
    const seekAgeMin = moi.seek_age_min || 18;
    const seekAgeMax = moi.seek_age_max || 99;
    const monSexe = moi.sexe || '';
    const monAge = moi.naissance ? new Date().getFullYear() - new Date(moi.naissance).getFullYear() : 25;
    const mesInterets = moi.interets ? moi.interets.split(',').map(i => i.trim().toLowerCase()) : [];

    const [bloques] = await db.promise().query('SELECT vers_email FROM blocages WHERE de_email = ?', [req.user.email]);
    const emailsBloques = bloques.map(b => b.vers_email);

    const [users] = await db.promise().query(
      `SELECT u.*, p.fumeur as pref_fumeur, p.enfants as pref_enfants, p.animaux as pref_animaux, p.sport as pref_sport, p.sortie as pref_sortie
       FROM utilisateurs u
       LEFT JOIN preferences p ON p.email = u.email
       WHERE u.email != ? AND u.verifie = true`,
      [req.user.email]
    );

    const profils = users
      .filter(u => {
        if (emailsBloques.includes(u.email)) return false;
        const age = u.naissance ? new Date().getFullYear() - new Date(u.naissance).getFullYear() : 25;
        const jeChercheGenre = seekGenre === 'ALL' || u.sexe === seekGenre;
        const ilChercheMon = !u.seek_genre || u.seek_genre === 'ALL' || u.seek_genre === monSexe;
        const sonAgeMeConvient = age >= seekAgeMin && age <= seekAgeMax;
        const monAgeLuiConvient = !u.seek_age_min || (monAge >= u.seek_age_min && monAge <= (u.seek_age_max || 99));
        let distanceOk = true;
        if (moi.lat && moi.lon && u.lat && u.lon) {
          const d = calculerDistance(moi.lat, moi.lon, u.lat, u.lon);
          distanceOk = d <= radius && d <= (u.seek_radius_km || 999);
        }
        return jeChercheGenre && ilChercheMon && sonAgeMeConvient && monAgeLuiConvient && distanceOk;
      })
      .map(u => {
        const age = u.naissance ? new Date().getFullYear() - new Date(u.naissance).getFullYear() : 25;
        const sesInterets = u.interets ? u.interets.split(',').map(i => i.trim().toLowerCase()) : [];
        const interetsCommuns = mesInterets.filter(i => sesInterets.includes(i));
        const sesPrefs = { fumeur: u.pref_fumeur, enfants: u.pref_enfants, animaux: u.pref_animaux, sport: u.pref_sport, sortie: u.pref_sortie };

        let score = 0;

        // Intérêts (40%)
        const maxInterets = Math.max(mesInterets.length, sesInterets.length, 1);
        score += (interetsCommuns.length / maxInterets) * 40;

        // Profil complet (20%)
        if (u.photo) score += 10;
        if (u.description) score += 5;
        if (u.ville) score += 5;

        // Distance (20%)
        let distanceKm = null;
        if (moi.lat && moi.lon && u.lat && u.lon) {
          distanceKm = calculerDistance(moi.lat, moi.lon, u.lat, u.lon);
          score += Math.max(0, 20 - (distanceKm / radius) * 20);
        } else {
          score += 10;
        }

        // Préférences privées (20%)
        if (mesPrefs && sesPrefs) {
          let prefScore = 0, prefTotal = 0;
          if (mesPrefs.fumeur !== null && sesPrefs.fumeur !== null) { prefTotal += 5; if (mesPrefs.fumeur === sesPrefs.fumeur) prefScore += 5; }
          if (mesPrefs.enfants !== null && sesPrefs.enfants !== null) { prefTotal += 5; if (mesPrefs.enfants === sesPrefs.enfants) prefScore += 5; }
          if (mesPrefs.animaux !== null && sesPrefs.animaux !== null) { prefTotal += 5; if (mesPrefs.animaux === sesPrefs.animaux) prefScore += 5; }
          if (mesPrefs.sport !== null && sesPrefs.sport !== null) { prefTotal += 5; if (Math.abs(mesPrefs.sport - sesPrefs.sport) <= 1) prefScore += 5; }
          score += prefTotal > 0 ? (prefScore / prefTotal) * 20 : 10;
        } else {
          score += 10;
        }

        return {
          public_id: u.public_id, pseudo: u.pseudo, ville: u.ville, age,
          sexe: u.sexe, recherche: u.recherche, profession: u.profession,
          description: u.description, photo: u.photo, photos: u.photos,
          taille: u.taille, interets: u.interets, interetsCommuns,
          score: Math.round(score),
          distanceKm: distanceKm ? Math.round(distanceKm) : null
        };
      })
      .sort((a, b) => b.score - a.score);

    res.json(profils);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Calcul distance Haversine
function calculerDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
// Sauvegarder ses préférences privées
app.post('/api/preferences', authenticateToken, async (req, res) => {
  const { fumeur, enfants, animaux, sport, sortie, politique, religion, valeurs, deal_breakers } = req.body;
  try {
    await db.promise().query(
      `INSERT INTO preferences (email, fumeur, enfants, animaux, sport, sortie, politique, religion, valeurs, deal_breakers)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE fumeur=?, enfants=?, animaux=?, sport=?, sortie=?, politique=?, religion=?, valeurs=?, deal_breakers=?`,
      [req.user.email, fumeur, enfants, animaux, sport, sortie, politique, religion, valeurs, deal_breakers,
       fumeur, enfants, animaux, sport, sortie, politique, religion, valeurs, deal_breakers]
    );
    res.json({ message: 'Préférences sauvegardées.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Récupérer ses préférences
app.get('/api/preferences', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM preferences WHERE email = ?', [req.user.email]);
    res.json(rows[0] || {});
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/matchs', authenticateToken, async (req, res) => {
  const meEmail = req.user.email;
  try {
    const [rows] = await db.promise().query(
      `SELECT u.public_id, u.pseudo, u.photo, u.ville, u.naissance
       FROM likes l1
       JOIN likes l2 ON l1.de_email = l2.vers_email AND l1.vers_email = l2.de_email
       JOIN utilisateurs u ON u.email = l1.vers_email
       WHERE l1.de_email = ?`,
      [meEmail]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Liste des conversations (un pair = quelqu'un avec qui j'ai échangé), avec dernier message
app.get('/api/conversations', authenticateToken, async (req, res) => {
  const me = req.user.email;
  try {
    const [rows] = await db.promise().query(
      `SELECT id, from_email, to_email, texte, temps,
              CASE WHEN from_email = ? THEN to_email ELSE from_email END AS peer_email
       FROM messages
       WHERE from_email = ? OR to_email = ?
       ORDER BY created_at ASC`,
      [me, me, me]
    );
    const byPeer = new Map();
    for (const m of rows) {
      byPeer.set(m.peer_email, { last_text: m.texte, last_time: m.temps, last_from_me: m.from_email === me });
    }
    const peers = [...byPeer.keys()];
    if (!peers.length) return res.json([]);
    const [users] = await db.promise().query(
      `SELECT email, public_id, pseudo, photo, ville FROM utilisateurs WHERE email IN (?)`,
      [peers]
    );
    const out = users.map(u => ({
      public_id: u.public_id, pseudo: u.pseudo, photo: u.photo, ville: u.ville,
      ...byPeer.get(u.email)
    }));
    res.json(out);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Profil public d'un utilisateur par son identifiant public (sans email)
app.get('/api/profil/:publicId', authenticateToken, async (req, res) => {
  const me = req.user.email;
  try {
    const [[u]] = await db.promise().query('SELECT * FROM utilisateurs WHERE public_id = ?', [req.params.publicId]);
    if (!u) return res.status(404).json({ error: 'Profil introuvable.' });
    const [liked]     = await db.promise().query('SELECT 1 FROM likes WHERE de_email = ? AND vers_email = ? LIMIT 1', [me, u.email]);
    const [likedBack] = await db.promise().query('SELECT 1 FROM likes WHERE de_email = ? AND vers_email = ? LIMIT 1', [u.email, me]);
    const age = u.naissance ? ageDepuisNaissance(u.naissance) : null;
    res.json({
      public_id: u.public_id, pseudo: u.pseudo, ville: u.ville, sexe: u.sexe,
      recherche: u.recherche, profession: u.profession, interets: u.interets,
      description: u.description, photo: u.photo, photos: u.photos,
      taille: u.taille, naissance: u.naissance, age,
      liked: liked.length > 0,
      match: liked.length > 0 && likedBack.length > 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Récupération mot de passe - étape 1 : trouver l'email
app.post('/api/recuperation/email', authLimiter, async (req, res) => {
  const { email } = req.body;
  try {
    const [rows] = await db.promise().query(
      'SELECT question_secrete FROM utilisateurs WHERE email = ?', [email]
    );
    if (!rows.length) return res.status(404).json({ error: 'Aucun compte trouvé.' });
    if (!rows[0].question_secrete) return res.status(400).json({ error: 'Ce compte n\'a pas de question secrète.' });
    res.json({ question: rows[0].question_secrete });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Récupération mot de passe - étape 2 : vérifier la réponse + émettre un jeton à usage unique
app.post('/api/recuperation/verifier', authLimiter, async (req, res) => {
  const { email, reponse } = req.body;
  try {
    const [rows] = await db.promise().query(
      'SELECT reponse_secrete FROM utilisateurs WHERE email = ?', [email]
    );
    if (!rows.length) return res.status(404).json({ error: 'Compte introuvable.' });
    const stored = rows[0].reponse_secrete || '';
    const given  = (reponse || '').toLowerCase().trim();
    let ok = false;
    if (stored.startsWith('$2')) {
      ok = await bcrypt.compare(given, stored);          // réponse hashée (nouveau format)
    } else if (stored) {
      ok = stored.toLowerCase().trim() === given;        // ancien format en clair (compat)
    }
    if (!stored || !ok) {
      return res.status(401).json({ error: 'Réponse incorrecte.' });
    }
    // Jeton aléatoire renvoyé au client ; seul son hash est stocké, valable 15 min
    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash  = crypto.createHash('sha256').update(resetToken).digest('hex');
    await db.promise().query(
      'UPDATE utilisateurs SET reset_token = ?, reset_expires = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE email = ?',
      [tokenHash, email]
    );
    res.json({ ok: true, resetToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Récupération mot de passe - étape 3 : changer le mot de passe (jeton obligatoire)
app.post('/api/recuperation/reset', authLimiter, async (req, res) => {
  const { email, motdepasse, resetToken } = req.body;
  if (!email || !motdepasse || !resetToken) {
    return res.status(400).json({ error: 'Requête invalide.' });
  }
  if (motdepasse.length < 8 || !/[A-Z]/.test(motdepasse) || !/[0-9]/.test(motdepasse)) {
    return res.status(400).json({ error: 'Mot de passe trop faible (8 caractères, 1 majuscule, 1 chiffre).' });
  }
  try {
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const [rows] = await db.promise().query(
      'SELECT id FROM utilisateurs WHERE email = ? AND reset_token = ? AND reset_expires > NOW()',
      [email, tokenHash]
    );
    if (!rows.length) {
      return res.status(403).json({ error: 'Lien de réinitialisation invalide ou expiré.' });
    }
    const hash = await bcrypt.hash(motdepasse, 12);
    await db.promise().query(
      'UPDATE utilisateurs SET motdepasse = ?, reset_token = NULL, reset_expires = NULL WHERE email = ?',
      [hash, email]
    );
    res.json({ message: 'Mot de passe mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});
// ─── Démarrage ───────────────────────────────────────────────
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`✅  Aura backend lancé sur http://localhost:${PORT}`);
});