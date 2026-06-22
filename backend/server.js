// ============================================================
//  AURA — server.js  (avec vérification email)
// ============================================================
const express  = require('express');
const mysql    = require('mysql2');
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');
const cors     = require('cors');
const dotenv   = require('dotenv');
const crypto   = require('crypto');
const { Resend } = require('resend');
dotenv.config();

const app    = express();
const resend = new Resend(process.env.RESEND_API_KEY);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ─── Connexion MySQL ─────────────────────────────────────────
const db = mysql.createPool({
  host:     process.env.DB_HOST,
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

// ─── ROUTES PUBLIQUES ────────────────────────────────────────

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
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, false)`,
      [pseudo, email, hash, naissance, ville, sexe, recherche, token]
    );

    // Envoyer l'email de vérification
    const lienVerification = `https://aura-production-aa51.up.railway.app/api/verifier-email?token=${token}`;
    await resend.emails.send({
      from: 'Aura <onboarding@resend.dev>',
      to:   email,
      subject: '✨ Confirme ton compte Aura',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;background:#0d0d0d;color:#fff;padding:40px;border-radius:16px;">
          <h1 style="color:#e8457a;font-size:28px;">Bienvenue sur Aura, ${pseudo} !</h1>
          <p style="color:#aaa;margin:20px 0;">Clique sur le bouton ci-dessous pour confirmer ton adresse email et accéder à ton compte.</p>
          <a href="${lienVerification}" style="display:inline-block;background:#e8457a;color:#fff;padding:14px 32px;border-radius:10px;text-decoration:none;font-weight:bold;font-size:16px;">Confirmer mon compte</a>
          <p style="color:#555;margin-top:30px;font-size:12px;">Si tu n'as pas créé de compte sur Aura, ignore cet email.</p>
        </div>
      `,
    });

    res.status(201).json({ message: 'Inscription réussie. Vérifie ton email !' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Vérification email
app.get('/api/verifier-email', async (req, res) => {
  const { token } = req.query;
  try {
    const [rows] = await db.promise().query(
      'SELECT id FROM utilisateurs WHERE token_verification = ?', [token]
    );
    if (rows.length === 0) return res.status(400).send('Lien invalide ou expiré.');

    await db.promise().query(
      'UPDATE utilisateurs SET verifie = true, token_verification = NULL WHERE token_verification = ?',
      [token]
    );

    res.send(`
      <html><body style="font-family:Arial;background:#0d0d0d;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
        <div style="text-align:center;">
          <h1 style="color:#e8457a;">✅ Email confirmé !</h1>
          <p>Ton compte Aura est activé.</p>
          <a href="https://aura-rencontres.netlify.app/connexion.html" style="display:inline-block;margin-top:20px;background:#e8457a;color:#fff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:bold;">Se connecter</a>
        </div>
      </body></html>
    `);
  } catch (err) {
    console.error(err);
    res.status(500).send('Erreur serveur.');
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

    if (!user.verifie) return res.status(403).json({ error: 'Vérifie ton email avant de te connecter.' });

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

// Tous les utilisateurs (découverte)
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

// Modifier son profil
app.put('/api/user/:email', authenticateToken, async (req, res) => {
  const { email } = req.params;
  if (email !== req.user.email) return res.status(403).json({ error: 'Action non autorisée.' });

  const { pseudo, ville, description, profession, interets, taille, photo, photos } = req.body;
  try {
    await db.promise().query(
      `UPDATE utilisateurs
       SET pseudo=?, ville=?, description=?, profession=?, interets=?, taille=?, photo=?, photos=?
       WHERE email=?`,
      [pseudo, ville, description, profession, interets, taille, photo, photos, email]
    );
    res.json({ message: 'Profil mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Liker
app.post('/api/like', authenticateToken, async (req, res) => {
  const { vers_email } = req.body;
  const de_email = req.user.email;
  try {
    await db.promise().query(
      'INSERT IGNORE INTO likes (de_email, vers_email) VALUES (?, ?)',
      [de_email, vers_email]
    );
    const [rows] = await db.promise().query(
      'SELECT id FROM likes WHERE de_email = ? AND vers_email = ?',
      [vers_email, de_email]
    );
    res.json({ like: true, match: rows.length > 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Likes reçus
app.get('/api/likes', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT u.id, u.pseudo, u.photo, u.ville
       FROM likes l
       JOIN utilisateurs u ON u.email = l.de_email
       WHERE l.vers_email = ?`,
      [req.user.email]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Envoyer un message
app.post('/api/message', authenticateToken, async (req, res) => {
  const { to_email, texte } = req.body;
  const from_email = req.user.email;
  if (!to_email || !texte) return res.status(400).json({ error: 'Destinataire et texte requis.' });
  try {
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

// Lire messages d'une conversation
app.get('/api/messages', authenticateToken, async (req, res) => {
  const { with: withEmail } = req.query;
  const meEmail = req.user.email;
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM messages
       WHERE (from_email = ? AND to_email = ?)
          OR (from_email = ? AND to_email = ?)
       ORDER BY created_at ASC`,
      [meEmail, withEmail, withEmail, meEmail]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Signalement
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

// ─── Démarrage ───────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅  Aura backend lancé sur http://localhost:${PORT}`);
});