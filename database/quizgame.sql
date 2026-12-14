CREATE DATABASE IF NOT EXISTS quizgame
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE quizgame;

CREATE TABLE IF NOT EXISTS admin_accounts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_accounts_username (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS game_settings (
  id TINYINT UNSIGNED NOT NULL,
  player_count TINYINT UNSIGNED NOT NULL DEFAULT 32,
  player_names_json LONGTEXT NOT NULL,
  categories_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_game_settings_singleton CHECK (id = 1),
  CONSTRAINT chk_game_settings_player_count CHECK (player_count BETWEEN 2 AND 32)
) ENGINE=InnoDB;

INSERT INTO admin_accounts (username, password_hash)
VALUES ('admin', '$2y$12$SZAhKzVDtn1KwUkar5yXI.EEkvwbju6q1Dn8sQKWoYDnYNx45V0Wu')
ON DUPLICATE KEY UPDATE username = VALUES(username);

INSERT INTO game_settings (id, player_count, player_names_json, categories_json)
VALUES (
  1,
  32,
  '["Player 1","Player 2","Player 3","Player 4","Player 5","Player 6","Player 7","Player 8","Player 9","Player 10","Player 11","Player 12","Player 13","Player 14","Player 15","Player 16","Player 17","Player 18","Player 19","Player 20","Player 21","Player 22","Player 23","Player 24","Player 25","Player 26","Player 27","Player 28","Player 29","Player 30","Player 31","Player 32"]',
  '{}'
)
ON DUPLICATE KEY UPDATE id = VALUES(id);
https://github.com/yeowen/quizgame/commits/master
