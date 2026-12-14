CREATE DATABASE IF NOT EXISTS levelup
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE levelup;

CREATE TABLE IF NOT EXISTS stock_items (
  id VARCHAR(80) NOT NULL,
  game_index TINYINT UNSIGNED NOT NULL,
  package_name VARCHAR(60) NOT NULL,
  price BIGINT UNSIGNED NOT NULL,
  quantity BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY unique_game_package (game_index, package_name)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
