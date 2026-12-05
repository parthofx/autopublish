-- AutoPublish MySQL 8+ / MariaDB Schema
-- Character Set: utf8mb4 for full Unicode editorial & multilingual support

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `autopublish`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `autopublish`;

-- 1. Users & Role-Based Access Control
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'editor', 'reviewer') NOT NULL DEFAULT 'editor',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` TIMESTAMP NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Articles (Human-in-the-Loop Editorial Lifecycle)
CREATE TABLE IF NOT EXISTS `articles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `author_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `category_id` INT UNSIGNED NULL DEFAULT NULL,
  `title` VARCHAR(220) NOT NULL,
  `slug` VARCHAR(240) NOT NULL,
  `excerpt` TEXT NOT NULL,
  `content` LONGTEXT NOT NULL,
  `meta_title` VARCHAR(220) NULL DEFAULT NULL,
  `meta_description` VARCHAR(320) NULL DEFAULT NULL,
  `keywords` VARCHAR(500) NULL DEFAULT NULL,
  `canonical_url` VARCHAR(500) NULL DEFAULT NULL,
  `featured_image` VARCHAR(500) NULL DEFAULT NULL,
  `status` ENUM('draft', 'pending_review', 'scheduled', 'published', 'archived') NOT NULL DEFAULT 'draft',
  `is_ai_generated` TINYINT(1) NOT NULL DEFAULT 0,
  `ai_model` VARCHAR(80) NULL DEFAULT NULL,
  `validation_notes` TEXT NULL DEFAULT NULL,
  `reviewed_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `reviewed_at` TIMESTAMP NULL DEFAULT NULL,
  `scheduled_at` TIMESTAMP NULL DEFAULT NULL,
  `published_at` TIMESTAMP NULL DEFAULT NULL,
  `view_count` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_articles_slug` (`slug`),
  KEY `idx_articles_status_published` (`status`, `published_at`),
  KEY `idx_articles_category` (`category_id`),
  KEY `idx_articles_ai_flag` (`is_ai_generated`),
  CONSTRAINT `fk_articles_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_articles_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_articles_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tags
CREATE TABLE IF NOT EXISTS `tags` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL,
  `slug` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tags_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Article <-> Tags Pivot
CREATE TABLE IF NOT EXISTS `article_tags` (
  `article_id` BIGINT UNSIGNED NOT NULL,
  `tag_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`article_id`, `tag_id`),
  KEY `idx_article_tags_tag` (`tag_id`),
  CONSTRAINT `fk_article_tags_article` FOREIGN KEY (`article_id`) REFERENCES `articles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_article_tags_tag` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Automation & Editorial Workflow Logs
CREATE TABLE IF NOT EXISTS `automation_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `workflow_name` VARCHAR(120) NOT NULL,
  `event_type` VARCHAR(80) NOT NULL,
  `status` ENUM('success', 'warning', 'error') NOT NULL DEFAULT 'success',
  `article_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `message` TEXT NOT NULL,
  `payload_json` JSON NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_automation_logs_status` (`status`, `created_at`),
  KEY `idx_automation_logs_article` (`article_id`),
  CONSTRAINT `fk_automation_logs_article` FOREIGN KEY (`article_id`) REFERENCES `articles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Analytics (Genuine First-Party Pageview & Referrer Events)
CREATE TABLE IF NOT EXISTS `analytics` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `article_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `path` VARCHAR(255) NOT NULL,
  `visitor_hash` CHAR(64) NOT NULL,
  `referrer_host` VARCHAR(190) NULL DEFAULT NULL,
  `country_code` CHAR(2) NULL DEFAULT NULL,
  `user_agent_group` VARCHAR(60) NULL DEFAULT NULL,
  `recorded_date` DATE NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_analytics_date` (`recorded_date`),
  KEY `idx_analytics_article` (`article_id`, `recorded_date`),
  KEY `idx_analytics_visitor` (`visitor_hash`, `recorded_date`),
  CONSTRAINT `fk_analytics_article` FOREIGN KEY (`article_id`) REFERENCES `articles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Advertising Placements (Official Approved Publisher Codes Only)
CREATE TABLE IF NOT EXISTS `ad_placements` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slot_key` VARCHAR(60) NOT NULL,
  `label` VARCHAR(120) NOT NULL,
  `position` ENUM('header', 'sidebar', 'in_article', 'footer') NOT NULL,
  `provider` VARCHAR(80) NOT NULL DEFAULT 'Adsterra',
  `embed_code` TEXT NULL DEFAULT NULL,
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `impressions_authorized` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ad_placements_slot` (`slot_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. System Settings
CREATE TABLE IF NOT EXISTS `settings` (
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` TEXT NULL DEFAULT NULL,
  `is_public` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Initial Categories
INSERT IGNORE INTO `categories` (`name`, `slug`, `description`) VALUES
  ('Energy & Infrastructure', 'energy-infrastructure', 'Grid modernization, clean energy storage, and power engineering.'),
  ('Science & Computing', 'science-computing', 'Oceanography, optical physics, and reproducible systems engineering.'),
  ('Architecture & Cities', 'architecture-cities', 'Civic design, mass timber construction, and urban resilience.'),
  ('Editorial Workflows', 'editorial-workflows', 'Publishing automation, search standards, and newsroom operations.');

-- Seed Initial Ad Slots (Disabled by default until publisher approval)
INSERT IGNORE INTO `ad_placements` (`slot_key`, `label`, `position`, `provider`, `embed_code`, `is_enabled`) VALUES
  ('header_banner', 'Header Leaderboard (728x90)', 'header', 'Adsterra', '', 0),
  ('sidebar_rect', 'Sidebar Medium Rectangle (300x250)', 'sidebar', 'Adsterra', '', 0),
  ('in_article_native', 'In-Article Native Unit', 'in_article', 'Adsterra', '', 0),
  ('footer_banner', 'Footer Banner (728x90)', 'footer', 'Adsterra', '', 0);

-- Seed Default Public Settings
INSERT IGNORE INTO `settings` (`setting_key`, `setting_value`, `is_public`) VALUES
  ('site_name', 'AutoPublish', 1),
  ('site_tagline', 'Independent technical journalism and automated editorial publishing.', 1),
  ('require_human_approval', '1', 0),
  ('ga_measurement_id', '', 1),
  ('gsc_verification_code', '', 1);

SET FOREIGN_KEY_CHECKS = 1;
