const API_URL = 'https://aura-production-aa51.up.railway.app/api';

function authHeaders(extra = {}) {
  const token = localStorage.getItem('aura_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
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

export async function inscrire(donnees) {
  return apiFetch('/inscription', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees),
  });
}

export async function connecter(email, motdepasse) {
  const data = await apiFetch('/connexion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, motdepasse }),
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

export async function getUsers() {
  return apiFetch('/users', { headers: authHeaders() });
}

export async function modifierProfil(email, donnees) {
  return apiFetch(`/user/${encodeURIComponent(email)}`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(donnees),
  });
}

export async function liker(vers_email) {
  return apiFetch('/like', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ vers_email }),
  });
}

export async function getLikes() {
  return apiFetch('/likes', { headers: authHeaders() });
}

export async function envoyerMessage(to_email, texte) {
  return apiFetch('/message', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ to_email, texte }),
  });
}

export async function getMessages(withEmail) {
  return apiFetch(`/messages?with=${withEmail}`, { headers: authHeaders() });
}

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