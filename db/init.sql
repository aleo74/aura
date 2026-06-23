-- ============================================================
--  AURA — schéma + seed pour l'environnement de test Docker
--  (NE PAS utiliser tel quel en prod : la prod existe déjà,
--   voir backend/migrations pour l'ALTER à appliquer)
-- ============================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS utilisateurs (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  public_id         CHAR(36) NOT NULL UNIQUE,
  pseudo            VARCHAR(40)  NOT NULL,
  email             VARCHAR(254) NOT NULL UNIQUE,
  motdepasse        VARCHAR(255) NOT NULL,
  naissance         DATE         NULL,
  ville             VARCHAR(80)  NULL,
  sexe              VARCHAR(10)  NULL,
  recherche         VARCHAR(20)  NULL,
  profession        VARCHAR(80)  NULL,
  interets          VARCHAR(300) NULL,
  description       VARCHAR(1000) NULL,
  photo             LONGTEXT     NULL,
  photos            LONGTEXT     NULL,
  taille            INT          NULL,
  question_secrete  VARCHAR(120) NULL,
  reponse_secrete   VARCHAR(255) NULL,
  token_verification VARCHAR(64) NULL,
  verifie           BOOLEAN      NOT NULL DEFAULT TRUE,
  signalements      INT          NOT NULL DEFAULT 0,
  premium           BOOLEAN      NOT NULL DEFAULT FALSE,
  lat               DOUBLE       NULL,
  lon               DOUBLE       NULL,
  seek_genre        VARCHAR(10)  NULL DEFAULT 'ALL',
  seek_age_min      INT          NULL DEFAULT 18,
  seek_age_max      INT          NULL DEFAULT 99,
  seek_radius_km    INT          NULL DEFAULT 50,
  reset_token       VARCHAR(64)  NULL,
  reset_expires     DATETIME     NULL,
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS likes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  de_email    VARCHAR(254) NOT NULL,
  vers_email  VARCHAR(254) NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_like (de_email, vers_email)
);

CREATE TABLE IF NOT EXISTS messages (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  from_email  VARCHAR(254) NOT NULL,
  to_email    VARCHAR(254) NOT NULL,
  texte       TEXT         NOT NULL,
  temps       VARCHAR(10)  NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(254) NOT NULL,
  type        VARCHAR(30)  NOT NULL,
  contenu     VARCHAR(255) NOT NULL,
  lu          BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS blocages (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  de_email    VARCHAR(254) NOT NULL,
  vers_email  VARCHAR(254) NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_bloc (de_email, vers_email)
);

CREATE TABLE IF NOT EXISTS signalements (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  de_email    VARCHAR(254) NOT NULL,
  vers_email  VARCHAR(254) NOT NULL,
  raison      VARCHAR(255) NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS preferences (
  email         VARCHAR(254) PRIMARY KEY,
  fumeur        INT NULL,
  enfants       INT NULL,
  animaux       INT NULL,
  sport         INT NULL,
  sortie        INT NULL,
  politique     VARCHAR(255) NULL,
  religion      VARCHAR(255) NULL,
  valeurs       VARCHAR(255) NULL,
  deal_breakers VARCHAR(255) NULL
);

-- ─── Seed (mot de passe de tous les comptes : Test1234) ──────
INSERT INTO utilisateurs
  (public_id, pseudo, email, motdepasse, naissance, ville, sexe, recherche, profession, interets, description, photo, taille, question_secrete, reponse_secrete, lat, lon, seek_genre)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Alice', 'alice@test.com',
   '$2b$12$Rr48N/uUdtyHVBaIahYfJ.ZK0.HoE3KmXjGKwgGgtKbuAs8tcdPcu',
   '1995-04-12', 'Paris', 'Femme', 'Relation', 'Designer', 'cinéma,voyage,cuisine',
   'Curieuse et créative.', NULL, 168, 'Quel est le nom de ton premier animal ?',
   '$2b$10$Hh5ksUomNO4c2gWgC3rSMOY52OUF7sJAw04Ni2ztYQQoXk4sh1lTC',
   48.8566, 2.3522, 'Homme'),
  ('22222222-2222-2222-2222-222222222222', 'Bob', 'bob@test.com',
   '$2b$12$Rr48N/uUdtyHVBaIahYfJ.ZK0.HoE3KmXjGKwgGgtKbuAs8tcdPcu',
   '1992-09-03', 'Paris', 'Homme', 'Relation', 'Développeur', 'voyage,cuisine,sport',
   'Toujours partant pour un resto.', NULL, 182, NULL, NULL,
   48.8606, 2.3376, 'Femme'),
  ('33333333-3333-3333-3333-333333333333', 'Carol', 'carol@test.com',
   '$2b$12$Rr48N/uUdtyHVBaIahYfJ.ZK0.HoE3KmXjGKwgGgtKbuAs8tcdPcu',
   '1998-01-20', 'Lyon', 'Femme', 'Amitié', 'Photographe', 'cinéma,photo',
   'Je shoote tout ce qui bouge.', NULL, 170, NULL, NULL,
   45.7640, 4.8357, 'Homme');

-- Match réciproque Alice <-> Bob ; Carol a liké Alice (sens unique)
INSERT INTO likes (de_email, vers_email) VALUES
  ('alice@test.com', 'bob@test.com'),
  ('bob@test.com',   'alice@test.com'),
  ('carol@test.com', 'alice@test.com');

INSERT INTO messages (from_email, to_email, texte, temps) VALUES
  ('alice@test.com', 'bob@test.com', 'Salut Bob !', '10:00'),
  ('bob@test.com',   'alice@test.com', 'Hey Alice :)', '10:02');

INSERT INTO notifications (email, type, contenu) VALUES
  ('alice@test.com', 'match', '💞 Tu as un match avec Bob !'),
  ('bob@test.com',   'match', '💞 Tu as un match avec Alice !');
