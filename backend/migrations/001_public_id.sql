-- ============================================================
--  Migration prod — ajout de public_id sur utilisateurs
--  À appliquer sur la base Render AVANT de déployer le nouveau
--  backend (le code génère un public_id à l'inscription et
--  résout les actions via cette colonne).
-- ============================================================

-- 1) Colonne (nullable + unique le temps du backfill ; NULL multiples
--    autorisés sous UNIQUE en MySQL)
ALTER TABLE utilisateurs
  ADD COLUMN public_id CHAR(36) NULL UNIQUE AFTER id;

-- 2) Backfill : un UUID distinct par utilisateur existant
UPDATE utilisateurs SET public_id = (UUID()) WHERE public_id IS NULL;

-- 3) Verrouillage : non nul une fois tout le monde servi
ALTER TABLE utilisateurs
  MODIFY public_id CHAR(36) NOT NULL;
