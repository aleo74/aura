// ============================================================
//  AURA — server.js
// ============================================================
const express  = require('express');
const mysql    = require('mysql2');
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');
const cors     = require('cors');
const dotenv   = require('dotenv');
const crypto   = require('crypto');
dotenv.config();
// ─── Filtre de mots interdits ────────────────────────────────
const MOTS_INTERDITS = [
  // Insultes homophobes
  'pédé', 'tapette', 'fiotte', 'gouine', 'travelo',
  // Insultes racistes
  'nègre', 'negro', 'nigg', 'bougnoule', 'raton', 'youpin', 'feuj', 'chinetoque',
  // Insultes sexistes
  'salope', 'pute', 'chienne', 'connasse',
  // Terrorisme
  'jihad', 'daesh', 'attentat', 'bombe', 'terroriste', 'allah akbar',
  // Harcèlement
  'suicide', 'tue-toi', 'crève', 'mort', 'je vais te tuer',
];

function contientMotInterdit(texte) {
  const texteLower = texte.toLowerCase();
  return MOTS_INTERDITS.some(mot => texteLower.includes(mot));
}
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ─── Connexion MySQL ─────────────────────────────────────────
const db = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     3306,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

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

// Login admin
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (password !== 'Aura@Admin2024!') {
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }
  const token = jwt.sign({ admin: true }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token });
});

// Inscription
app.post('/api/inscription', async (req, res) => {
  const { pseudo, email, motdepasse, naissance, ville, sexe, recherche } = req.body;
  if (!email || !motdepasse || !pseudo) {
    return res.status(400).json({ error: 'Pseudo, email et mot de passe requis.' });
  }
  try {
    const [rows] = await db.promise().query(
      'SELECT id FROM utilisateurs WHERE email = ?', [email]
    );
    if (rows.length > 0) return res.status(409).json({ error: 'Email déjà utilisé.' });

    const hash  = await bcrypt.hash(motdepasse, 12);
    const token = crypto.randomBytes(32).toString('hex');

    await db.promise().query(
      `INSERT INTO utilisateurs (pseudo, email, motdepasse, naissance, ville, sexe, recherche, token_verification, verifie)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, true)`,
      [pseudo, email, hash, naissance, ville, sexe, recherche, token]
    );
    res.status(201).json({ message: 'Inscription réussie !' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Connexion
app.post('/api/connexion', async (req, res) => {
  const { email, motdepasse } = req.body;
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM utilisateurs WHERE email = ?', [email]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });

    const user = rows[0];
    const ok   = await bcrypt.compare(motdepasse, user.motdepasse);
    if (!ok) return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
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
      `SELECT id, pseudo, ville, sexe, recherche, profession,
              interets, description, photo, photos, taille, naissance
       FROM utilisateurs WHERE email != ?`,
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
  try {
    await db.promise().query(
      `UPDATE utilisateurs SET pseudo=?, ville=?, description=?, profession=?, interets=?, taille=?, photo=?, photos=? WHERE email=?`,
      [pseudo, ville, description, profession, interets, taille, photo, photos, email]
    );
    res.json({ message: 'Profil mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/like', authenticateToken, async (req, res) => {
  const { vers_email } = req.body;
  const de_email = req.user.email;
  try {
    await db.promise().query(
      'INSERT IGNORE INTO likes (de_email, vers_email) VALUES (?, ?)',
      [de_email, vers_email]
    );

    // Vérifier si c'est un match
    const [rows] = await db.promise().query(
      'SELECT id FROM likes WHERE de_email = ? AND vers_email = ?',
      [vers_email, de_email]
    );
    const isMatch = rows.length > 0;

    if (isMatch) {
      // Récupérer les pseudos
      const [[moi]]  = await db.promise().query('SELECT pseudo FROM utilisateurs WHERE email = ?', [de_email]);
      const [[autre]] = await db.promise().query('SELECT pseudo FROM utilisateurs WHERE email = ?', [vers_email]);

      // Notifier les deux
      await db.promise().query(
        'INSERT INTO notifications (email, type, contenu) VALUES (?, ?, ?)',
        [de_email, 'match', `💞 Tu as un match avec ${autre.pseudo} !`]
      );
      await db.promise().query(
        'INSERT INTO notifications (email, type, contenu) VALUES (?, ?, ?)',
        [vers_email, 'match', `💞 Tu as un match avec ${moi.pseudo} !`]
      );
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
      `SELECT u.id, u.pseudo, u.photo, u.ville FROM likes l JOIN utilisateurs u ON u.email = l.de_email WHERE l.vers_email = ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/message', authenticateToken, async (req, res) => {
  const { to_email, texte } = req.body;
  const from_email = req.user.email;
  if (!to_email || !texte) return res.status(400).json({ error: 'Destinataire et texte requis.' });
  if (contientMotInterdit(texte)) {
  return res.status(400).json({ 
    error: 'Votre message contient des termes inappropriés et ne peut pas être envoyé.',
    interdit: true
  });
}
  try {
    const [userRows] = await db.promise().query(
      'SELECT premium FROM utilisateurs WHERE email = ?', [from_email]
    );
    const isPremium = userRows[0]?.premium || false;

    if (!isPremium) {
      const [[{ count }]] = await db.promise().query(
        'SELECT COUNT(*) as count FROM messages WHERE from_email = ? AND to_email = ?',
        [from_email, to_email]
      );
      if (count >= 3) {
        return res.status(403).json({ 
          error: 'Limite atteinte. Passe à la formule Connexion pour envoyer des messages illimités !',
          limite: true
        });
      }
    }

    const temps = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    await db.promise().query(
      'INSERT INTO messages (from_email, to_email, texte, temps) VALUES (?, ?, ?, ?)',
      [from_email, to_email, texte, temps]
    );
    res.status(201).json({ message: 'Message envoyé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.get('/api/messages', authenticateToken, async (req, res) => {
  const { with: withEmail } = req.query;
  const meEmail = req.user.email;
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM messages WHERE (from_email = ? AND to_email = ?) OR (from_email = ? AND to_email = ?) ORDER BY created_at ASC`,
      [meEmail, withEmail, withEmail, meEmail]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

app.post('/api/signalement', authenticateToken, async (req, res) => {
  const { vers_email, raison } = req.body;
  const de_email = req.user.email;
  try {
    await db.promise().query(
      'INSERT INTO signalements (de_email, vers_email, raison) VALUES (?, ?, ?)',
      [de_email, vers_email, raison]
    );
    await db.promise().query(
      'UPDATE utilisateurs SET signalements = signalements + 1 WHERE email = ?',
      [vers_email]
    );
    res.json({ message: 'Signalement envoyé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});
// Bloquer un utilisateur
app.post('/api/bloquer', authenticateToken, async (req, res) => {
  const { vers_email } = req.body;
  const de_email = req.user.email;
  try {
    await db.promise().query(
      'INSERT IGNORE INTO blocages (de_email, vers_email) VALUES (?, ?)',
      [de_email, vers_email]
    );
    res.json({ message: 'Utilisateur bloqué.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Débloquer un utilisateur
app.post('/api/debloquer', authenticateToken, async (req, res) => {
  const { vers_email } = req.body;
  const de_email = req.user.email;
  try {
    await db.promise().query(
      'DELETE FROM blocages WHERE de_email = ? AND vers_email = ?',
      [de_email, vers_email]
    );
    res.json({ message: 'Utilisateur débloqué.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Voir ses bloqués
app.get('/api/bloques', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT u.id, u.pseudo, u.photo, u.ville
       FROM blocages b
       JOIN utilisateurs u ON u.email = b.vers_email
       WHERE b.de_email = ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});
// Récupérer ses notifications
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

// Marquer les notifications comme lues
app.put('/api/notifications/lues', authenticateToken, async (req, res) => {
  try {
    await db.promise().query(
      'UPDATE notifications SET lu = true WHERE email = ?',
      [req.user.email]
    );
    res.json({ message: 'Notifications lues.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ─── ROUTES ADMIN ────────────────────────────────────────────

// Stats globales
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

// Liste utilisateurs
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

// Liste messages
app.get('/api/admin/messages', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM messages ORDER BY created_at DESC LIMIT 100'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Liste likes
app.get('/api/admin/likes', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM likes ORDER BY created_at DESC LIMIT 100'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Liste signalements
app.get('/api/admin/signalements', authenticateAdmin, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM signalements ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Supprimer un utilisateur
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

// ─── Démarrage ───────────────────────────────────────────────
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`✅  Aura backend lancé sur http://localhost:${PORT}`);
});