================================================================================
-- CHAT SCHEMA — Full SQL Export
-- Generated : 2026-03-09 11:12:28
-- Host      : localhost:3306
-- Database  : chat
================================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS `chat`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `chat`;
--------------------------------------------------------------------------------
-- DROP ALL TABLES (safe re-run)
--------------------------------------------------------------------------------

DROP TABLE IF EXISTS `chat_users`;
DROP TABLE IF EXISTS `chat_status_views`;
DROP TABLE IF EXISTS `chat_status`;
DROP TABLE IF EXISTS `chat_messages`;
DROP TABLE IF EXISTS `chat_media_assets`;
DROP TABLE IF EXISTS `chat_group_metadata`;
DROP TABLE IF EXISTS `chat_conversations`;
DROP TABLE IF EXISTS `chat_conversation_participants`;
DROP TABLE IF EXISTS `chat_contacts`;

--------------------------------------------------------------------------------
-- TABLE: chat_contacts
--------------------------------------------------------------------------------
CREATE TABLE `chat_contacts` (
  `contact_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `owner_user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'User who saved this contact',
  `contact_user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'The contact who is a registered user',
  `nickname` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Name as saved in owner phone book',
  `is_blocked` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Owner personally blocked this contact',
  `blocked_at` datetime DEFAULT NULL,
  `synced_at` datetime DEFAULT NULL,
  PRIMARY KEY (`contact_id`),
  UNIQUE KEY `ak_owner_contact` (`owner_user_id`, `contact_user_id`),
  INDEX `idx_contact_user` (`contact_user_id`),
  CONSTRAINT `fk_contacts_contact` FOREIGN KEY (`contact_user_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE CASCADE,
  CONSTRAINT `fk_contacts_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_conversation_participants
--------------------------------------------------------------------------------
CREATE TABLE `chat_conversation_participants` (
  `participant_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `conversation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `role` enum('member','admin','superAdmin') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'member',
  `joined_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `left_at` datetime DEFAULT NULL,
  `last_read_message_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `last_read_at` datetime DEFAULT NULL,
  `unread_count` int NOT NULL DEFAULT '0' COMMENT 'CACHED value. Increment on new msg, reset on read.',
  `is_muted` tinyint(1) NOT NULL DEFAULT '0',
  `mute_until` datetime DEFAULT NULL,
  `is_archived` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Per-user archive (moved from conversations table)',
  `is_pinned` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Per-user pin to top',
  `pinned_at` datetime DEFAULT NULL,
  `notification_pref` json DEFAULT NULL COMMENT '{"sound":true,"preview":true}',
  `added_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`participant_id`),
  UNIQUE KEY `ak_conv_user` (`conversation_id`, `user_id`),
  INDEX `fk_part_added_by` (`added_by`),
  INDEX `idx_user_conv` (`user_id`, `left_at`),
  CONSTRAINT `fk_part_added_by` FOREIGN KEY (`added_by`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE NO ACTION,
  CONSTRAINT `fk_part_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `chat_conversations` (`conversation_id`) ON UPDATE NO ACTION ON DELETE CASCADE,
  CONSTRAINT `fk_part_user` FOREIGN KEY (`user_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_conversations
--------------------------------------------------------------------------------
CREATE TABLE `chat_conversations` (
  `conversation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `type` enum('direct','group','broadcast','channel') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `last_message_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'FK added post-creation (circular dep)',
  `last_activity_at` datetime DEFAULT NULL,
  `disappearing_timer` int NOT NULL DEFAULT '0' COMMENT 'Auto-delete timer in seconds; 0=off',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`conversation_id`),
  INDEX `fk_conv_last_message` (`last_message_id`),
  INDEX `idx_created_by` (`created_by`),
  INDEX `idx_last_activity` (`last_activity_at`),
  CONSTRAINT `fk_conv_created_by` FOREIGN KEY (`created_by`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE NO ACTION,
  CONSTRAINT `fk_conv_last_message` FOREIGN KEY (`last_message_id`) REFERENCES `chat_messages` (`message_id`) ON UPDATE NO ACTION ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_group_metadata
--------------------------------------------------------------------------------
CREATE TABLE `chat_group_metadata` (
  `group_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `conversation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `avatar_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `invite_link` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `invite_link_expires` datetime DEFAULT NULL,
  `max_participants` int NOT NULL DEFAULT '256',
  `is_public` tinyint(1) NOT NULL DEFAULT '0',
  `join_approval_required` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`group_id`),
  UNIQUE KEY `ak_conversation` (`conversation_id`),
  UNIQUE KEY `ak_invite_link` (`invite_link`),
  CONSTRAINT `fk_grp_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `chat_conversations` (`conversation_id`) ON UPDATE NO ACTION ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_media_assets
--------------------------------------------------------------------------------
CREATE TABLE `chat_media_assets` (
  `media_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `uploaded_by` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `message_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'NULL for status-only media',
  `status_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'NULL for message media',
  `asset_order` int NOT NULL DEFAULT '0' COMMENT 'For multi-image messages',
  `type` enum('image','video','audio','document','sticker','gif','reaction') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `storage_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'Primary cloud storage URL',
  `cdn_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'CDN delivery URL',
  `thumbnail_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `mime_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `file_size_bytes` bigint DEFAULT NULL,
  `duration_secs` int DEFAULT NULL COMMENT 'For audio/video',
  `width` int DEFAULT NULL COMMENT 'Pixels',
  `height` int DEFAULT NULL COMMENT 'Pixels',
  `checksum` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'SHA256 for dedup / integrity check',
  `encryption_key` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Per-asset E2E encryption key',
  `is_expired` tinyint(1) NOT NULL DEFAULT '0',
  `uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime DEFAULT NULL,
  PRIMARY KEY (`media_id`),
  INDEX `idx_message` (`message_id`),
  INDEX `idx_status` (`status_id`),
  INDEX `idx_uploader` (`uploaded_by`),
  CONSTRAINT `fk_media_message` FOREIGN KEY (`message_id`) REFERENCES `chat_messages` (`message_id`) ON UPDATE NO ACTION ON DELETE SET NULL,
  CONSTRAINT `fk_media_status` FOREIGN KEY (`status_id`) REFERENCES `chat_status` (`status_id`) ON UPDATE NO ACTION ON DELETE SET NULL,
  CONSTRAINT `fk_media_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_messages
--------------------------------------------------------------------------------
CREATE TABLE `chat_messages` (
  `message_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `conversation_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sender_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `type` enum('text','image','video','audio','document','location','contact','sticker','poll','deleted') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `content` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `reply_to_message_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `forwarded_from_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `is_forwarded` tinyint(1) NOT NULL DEFAULT '0',
  `forward_count` int NOT NULL DEFAULT '0' COMMENT 'Approximate cached count',
  `expires_at` datetime DEFAULT NULL COMMENT 'Disappearing message expiry',
  `edited_at` datetime DEFAULT NULL COMMENT 'Timestamp of last edit',
  `client_message_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Client-side dedup key',
  `sent_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `deleted_at` datetime DEFAULT NULL COMMENT '"Delete for everyone". "Delete for me" → chat_message_deletes',
  PRIMARY KEY (`message_id`),
  UNIQUE KEY `ak_sender_client` (`sender_id`, `client_message_id`),
  INDEX `fk_msg_forwarded` (`forwarded_from_id`),
  INDEX `fk_msg_reply` (`reply_to_message_id`),
  INDEX `idx_conversation_time` (`conversation_id`, `sent_at`),
  INDEX `idx_sender` (`sender_id`),
  CONSTRAINT `fk_msg_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `chat_conversations` (`conversation_id`) ON UPDATE NO ACTION ON DELETE NO ACTION,
  CONSTRAINT `fk_msg_forwarded` FOREIGN KEY (`forwarded_from_id`) REFERENCES `chat_messages` (`message_id`) ON UPDATE NO ACTION ON DELETE NO ACTION,
  CONSTRAINT `fk_msg_reply` FOREIGN KEY (`reply_to_message_id`) REFERENCES `chat_messages` (`message_id`) ON UPDATE NO ACTION ON DELETE NO ACTION,
  CONSTRAINT `fk_msg_sender` FOREIGN KEY (`sender_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_status
--------------------------------------------------------------------------------
CREATE TABLE `chat_status` (
  `status_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `type` enum('text','image','video') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `content` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Text content or caption',
  `media_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'FK → chat_media_assets (added via ALTER TABLE)',
  `bg_color` varchar(7) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Hex background for text status e.g. #FF5733',
  `font_style` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `audience` enum('all','contacts','except','only') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'contacts' COMMENT 'except/only → see chat_status_audience_list',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime DEFAULT NULL,
  PRIMARY KEY (`status_id`),
  INDEX `fk_status_media` (`media_id`),
  INDEX `idx_user_status` (`user_id`, `expires_at`),
  CONSTRAINT `fk_status_media` FOREIGN KEY (`media_id`) REFERENCES `chat_media_assets` (`media_id`) ON UPDATE NO ACTION ON DELETE SET NULL,
  CONSTRAINT `fk_status_user` FOREIGN KEY (`user_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_status_views
--------------------------------------------------------------------------------
CREATE TABLE `chat_status_views` (
  `view_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `status_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `viewer_user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `viewed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`view_id`),
  UNIQUE KEY `ak_status_viewer` (`status_id`, `viewer_user_id`),
  INDEX `idx_viewer` (`viewer_user_id`),
  CONSTRAINT `fk_statusview_status` FOREIGN KEY (`status_id`) REFERENCES `chat_status` (`status_id`) ON UPDATE NO ACTION ON DELETE CASCADE,
  CONSTRAINT `fk_statusview_viewer` FOREIGN KEY (`viewer_user_id`) REFERENCES `chat_users` (`user_id`) ON UPDATE NO ACTION ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--------------------------------------------------------------------------------
-- TABLE: chat_users
--------------------------------------------------------------------------------
CREATE TABLE `chat_users` (
  `user_id` char(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone_number` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `country_code` varchar(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `display_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `about` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `avatar_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `status` enum('online','offline','away') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'offline',
  `last_seen_at` datetime DEFAULT NULL,
  `is_verified` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 = phone verified',
  `is_banned` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'Platform-level account ban by admin (renamed from is_blocked)',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` datetime DEFAULT NULL COMMENT 'Soft delete — account deactivated',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `ak_phone` (`phone_number`, `country_code`),
  INDEX `idx_deleted` (`deleted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

================================================================================
-- RE-ENABLE FK CHECKS
================================================================================
SET FOREIGN_KEY_CHECKS = 1;

================================================================================
-- VERIFY EXPORT
================================================================================
SELECT
  TABLE_NAME                       AS `Table`,
  TABLE_ROWS                       AS `Approx Rows`,
  TABLE_COMMENT                    AS `Comment`
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'chat'
ORDER BY TABLE_NAME;

================================================================================
-- END OF EXPORT  |  9 tables
================================================================================
