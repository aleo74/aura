// ============================================================
//  AURA — api.js  (frontend)
//  Toutes les requêtes vers le backend passent par ici.
//  Le token JWT est ajouté automatiquement si présent.
// ============================================================

const API_URL = 'https://ton-projet.up.railway.app/api';
// ⬆️  Remplace par l'URL Railway une fois déployé.
//      En local : 'http://localhost:3000/api'

// ─── Helper : headers avec token JWT ────────────────────────
function authHeaders(extra = {}) {
  const token = localStorage.getItem('aura_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...extra,
  };
}

// ─── Helper générique fetch + gestion d'erreur ───────────────
async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Token expiré → déconnexion automatique
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('aura_token');
      localStorage.removeItem('aura_user');
      window.location.href = '/connexion.html';
      return;
    }
    throw new Error(data.error || `Erreur ${res.status}`);
  }
  return data;
}

// ─── AUTH ────────────────────────────────────────────────────

export async function inscrire(donnees) {
  return apiFetch('/inscription', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(donnees),
  });
}

export async function connecter(email, mot_de_passe) {
  const data = await apiFetch('/connexion', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email, mot_de_passe }),
  });

  if (data?.token) {
    localStorage.setItem('aura_token', data.token);
    localStorage.setItem('aura_user', JSON.stringify(data.user));
  }
  return data;
}

export function deconnecter() {
  localStorage.removeItem('aura_token');
  localStorage.removeItem('aura_user');
  window.location.href = '/connexion.html';
}

// ─── USERS ───────────────────────────────────────────────────

export async function getUsers() {
  return apiFetch('/users', { headers: authHeaders() });
}

export async function modifierProfil(email, donnees) {
  return apiFetch(`/user/${encodeURIComponent(email)}`, {
    method:  'PUT',
    headers: authHeaders(),
    body:    JSON.stringify(donnees),
  });
}

// ─── LIKES ───────────────────────────────────────────────────

export async function liker(liked_id) {
  return apiFetch('/like', {
    method:  'POST',
    headers: authHeaders(),
    body:    JSON.stringify({ liked_id }),
  });
}

export async function getLikes() {
  return apiFetch('/likes', { headers: authHeaders() });
}

// ─── MESSAGES ────────────────────────────────────────────────

export async function envoyerMessage(destinataire_id, contenu) {
  return apiFetch('/message', {
    method:  'POST',
    headers: authHeaders(),
    body:    JSON.stringify({ destinataire_id, contenu }),
  });
}

export async function getMessages(withId) {
  return apiFetch(`/messages?with=${withId}`, { headers: authHeaders() });
}

// ─── Utilitaire : utilisateur connecté ──────────────────────

export function getLocalUser() {
  try {
    return JSON.parse(localStorage.getItem('aura_user'));
  } catch {
    return null;
  }
}

export function isConnecte() {
  return !!localStorage.getItem('aura_token');
}