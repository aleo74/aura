/**
 * tutoriel.js — Aura
 * Tutoriel première connexion, overlay étape par étape
 */

const AuraTutoriel = (() => {
  const STORAGE_KEY = 'aura_tutoriel_done';

  const etapes = [
    {
      emoji: '✨',
      titre: 'Bienvenue sur Aura',
      texte: 'Tu es au bon endroit. On te montre comment ça marche en 4 étapes.',
    },
    {
      emoji: '👆',
      titre: 'Swipe pour décider',
      texte: 'Glisse la carte à droite pour liker, à gauche pour passer. Sur mobile un vrai swipe suffit, sur desktop utilise les boutons ✕ et ♥.',
    },
    {
      emoji: '🔍',
      titre: 'Filtre ta recherche',
      texte: 'Utilise les filtres en haut pour affiner par âge, ville ou genre. Seuls les profils qui te correspondent s\'affichent.',
    },
    {
      emoji: '💜',
      titre: 'Le match, c\'est réciproque',
      texte: 'Quand vous vous likez mutuellement, un match se crée. Une animation apparaît et vous pouvez commencer à vous écrire.',
    },
    {
      emoji: '💬',
      titre: 'Lance la conversation',
      texte: 'Retrouve tes matchs dans l\'onglet Messages. La bulle flottante te permet de chatter sans quitter la découverte.',
    },
  ];

  let etapeCourante = 0;
  let overlay, boite;

  function doit_afficher() {
    return localStorage.getItem(STORAGE_KEY) !== '1';
  }

  function creer_dom() {
    overlay = document.createElement('div');
    overlay.id = 'tuto-overlay';

    boite = document.createElement('div');
    boite.id = 'tuto-boite';
    boite.innerHTML = `
      <div id="tuto-emoji"></div>
      <h2 id="tuto-titre"></h2>
      <p id="tuto-texte"></p>
      <div id="tuto-dots"></div>
      <div id="tuto-actions">
        <button id="tuto-btn-passer">Passer</button>
        <button id="tuto-btn-suivant">Suivant</button>
      </div>
    `;

    overlay.appendChild(boite);
    document.body.appendChild(overlay);

    document.getElementById('tuto-btn-suivant').addEventListener('click', suivant);
    document.getElementById('tuto-btn-passer').addEventListener('click', terminer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') terminer();
      if (e.key === 'ArrowRight') suivant();
    });
  }

  function afficher_etape(index) {
    const e = etapes[index];
    const est_derniere = index === etapes.length - 1;

    document.getElementById('tuto-emoji').textContent = e.emoji;
    document.getElementById('tuto-titre').textContent = e.titre;
    document.getElementById('tuto-texte').textContent = e.texte;

    const btnSuivant = document.getElementById('tuto-btn-suivant');
    btnSuivant.textContent = est_derniere ? 'C\'est parti !' : 'Suivant';

    document.getElementById('tuto-btn-passer').style.display = est_derniere ? 'none' : 'inline-flex';

    // Dots de progression
    const dots = document.getElementById('tuto-dots');
    dots.innerHTML = '';
    etapes.forEach((_, i) => {
      const dot = document.createElement('span');
      dot.className = 'tuto-dot' + (i === index ? ' actif' : '');
      dots.appendChild(dot);
    });

    // Animation
    boite.classList.remove('tuto-entree');
    void boite.offsetWidth;
    boite.classList.add('tuto-entree');
  }

  function suivant() {
    if (etapeCourante < etapes.length - 1) {
      etapeCourante++;
      afficher_etape(etapeCourante);
    } else {
      terminer();
    }
  }

  function terminer() {
    localStorage.setItem(STORAGE_KEY, '1');
    overlay.classList.add('tuto-sortie');
    overlay.addEventListener('animationend', () => overlay.remove(), { once: true });
  }

  function init() {
    if (!doit_afficher()) return;
    creer_dom();
    afficher_etape(0);
  }

  function relancer() {
    localStorage.removeItem(STORAGE_KEY);
    etapeCourante = 0;
    creer_dom();
    afficher_etape(0);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 400);
  }

  return { relancer };
})();