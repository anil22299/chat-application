-- Core schema for database: chat
-- Run this against your MySQL instance (localhost:3306)

CREATE DATABASE IF NOT EXISTS chat;
USE chat;

CREATE TABLE IF NOT EXISTS chat_users (
    user_id          CHAR(36)         NOT NULL,
    phone_number     VARCHAR(20)      NOT NULL,
    country_code     VARCHAR(5)       NOT NULL,
    display_name     VARCHAR(100)     DEFAULT NULL,
    about            TEXT             DEFAULT NULL,
    avatar_url       TEXT             DEFAULT NULL,
    status           ENUM(
                         'online',
                         'offline',
                         'away'
                     )                NOT NULL DEFAULT 'offline',
    last_seen_at     DATETIME         DEFAULT NULL,
    is_verified      TINYINT(1)       NOT NULL DEFAULT 0   COMMENT '1 = phone verified',
    is_banned        TINYINT(1)       NOT NULL DEFAULT 0   COMMENT 'Platform-level account ban by admin (renamed from is_blocked)',
    created_at       DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at       DATETIME         DEFAULT NULL          COMMENT 'Soft delete — account deactivated',

    PRIMARY KEY (user_id),
    UNIQUE KEY ak_phone (phone_number, country_code),
    INDEX idx_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Core user profiles. Phone-number based identity.';

-- Conversations between users (direct, group, broadcast, channel)
CREATE TABLE IF NOT EXISTS chat_conversations (
    conversation_id    CHAR(36)    NOT NULL,
    type               ENUM(
                           'direct',
                           'group',
                           'broadcast',
                           'channel'
                       )           NOT NULL,
    created_by         CHAR(36)    NOT NULL,
    last_message_id    CHAR(36)    DEFAULT NULL COMMENT 'FK added post-creation (circular dep)',
    last_activity_at   DATETIME    DEFAULT NULL,
    disappearing_timer INT         NOT NULL DEFAULT 0 COMMENT 'Auto-delete timer in seconds; 0=off',
    created_at         DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (conversation_id),
    INDEX idx_created_by (created_by),
    INDEX idx_last_activity (last_activity_at DESC),
    CONSTRAINT fk_conv_created_by   FOREIGN KEY (created_by)
        REFERENCES chat_users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='High-level chat conversations (direct, groups, broadcasts, channels).';

-- Group-specific metadata for group conversations
CREATE TABLE IF NOT EXISTS chat_group_metadata (
    group_id               CHAR(36)      NOT NULL,
    conversation_id        CHAR(36)      NOT NULL,
    name                   VARCHAR(100)  NOT NULL,
    description            TEXT          DEFAULT NULL,
    avatar_url             TEXT          DEFAULT NULL,
    invite_link            VARCHAR(255)  DEFAULT NULL,
    invite_link_expires    DATETIME      DEFAULT NULL,
    max_participants       INT           NOT NULL DEFAULT 256,
    is_public              TINYINT(1)    NOT NULL DEFAULT 0,
    join_approval_required TINYINT(1)    NOT NULL DEFAULT 0,
    created_at             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (group_id),
    UNIQUE KEY ak_conversation (conversation_id),
    UNIQUE KEY ak_invite_link (invite_link),
    CONSTRAINT fk_grp_conversation FOREIGN KEY (conversation_id)
        REFERENCES chat_conversations (conversation_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Metadata for group conversations (names, avatars, settings).';

-- Per-user participation in conversations
CREATE TABLE IF NOT EXISTS chat_conversation_participants (
    participant_id        CHAR(36)     NOT NULL,
    conversation_id       CHAR(36)     NOT NULL,
    user_id               CHAR(36)     NOT NULL,
    role                  ENUM(
                              'member',
                              'admin',
                              'superAdmin'
                          )            NOT NULL DEFAULT 'member',
    joined_at             DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    left_at               DATETIME     DEFAULT NULL,
    last_read_message_id  CHAR(36)     DEFAULT NULL,
    last_read_at          DATETIME     DEFAULT NULL,
    unread_count          INT          NOT NULL DEFAULT 0  COMMENT 'CACHED value. Increment on new msg, reset on read.',
    is_muted              TINYINT(1)   NOT NULL DEFAULT 0,
    mute_until            DATETIME     DEFAULT NULL,
    is_archived           TINYINT(1)   NOT NULL DEFAULT 0  COMMENT 'Per-user archive (moved from conversations table)',
    is_pinned             TINYINT(1)   NOT NULL DEFAULT 0  COMMENT 'Per-user pin to top',
    pinned_at             DATETIME     DEFAULT NULL,
    notification_pref     JSON         DEFAULT NULL        COMMENT '{"sound":true,"preview":true}',
    added_by              CHAR(36)     DEFAULT NULL,

    PRIMARY KEY (participant_id),
    UNIQUE KEY ak_conv_user (conversation_id, user_id),
    INDEX idx_user_conv (user_id, left_at),
    CONSTRAINT fk_part_conversation FOREIGN KEY (conversation_id)
        REFERENCES chat_conversations (conversation_id) ON DELETE CASCADE,
    CONSTRAINT fk_part_user         FOREIGN KEY (user_id)
        REFERENCES chat_users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_part_added_by     FOREIGN KEY (added_by)
        REFERENCES chat_users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Participants per conversation (membership, roles, preferences).';

-- Owner phone book / contacts
CREATE TABLE IF NOT EXISTS chat_contacts (
    contact_id       CHAR(36)      NOT NULL,
    owner_user_id    CHAR(36)      NOT NULL  COMMENT 'User who saved this contact',
    contact_user_id  CHAR(36)      NOT NULL  COMMENT 'The contact who is a registered user',
    nickname         VARCHAR(100)  DEFAULT NULL COMMENT 'Name as saved in owner phone book',
    is_blocked       TINYINT(1)    NOT NULL DEFAULT 0 COMMENT 'Owner personally blocked this contact',
    blocked_at       DATETIME      DEFAULT NULL,
    synced_at        DATETIME      DEFAULT NULL,

    PRIMARY KEY (contact_id),
    UNIQUE KEY ak_owner_contact (owner_user_id, contact_user_id),
    INDEX idx_contact_user (contact_user_id),
    CONSTRAINT fk_contacts_owner   FOREIGN KEY (owner_user_id)
        REFERENCES chat_users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_contacts_contact FOREIGN KEY (contact_user_id)
        REFERENCES chat_users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Owner phone book synced to platform. is_blocked = personal block, not platform ban.';

-- Messages: one row per message with reply/forward metadata only. Actual content is in chat_media_assets.
CREATE TABLE IF NOT EXISTS chat_messages (
    message_id           CHAR(36)      NOT NULL,
    conversation_id      CHAR(36)      NOT NULL,
    sender_id            CHAR(36)      NOT NULL,
    type                 ENUM(
                             'text',
                             'image',
                             'video',
                             'audio',
                             'document',
                             'location',
                             'contact',
                             'sticker',
                             'poll',
                             'mixed',
                             'deleted'
                         )             NOT NULL DEFAULT 'mixed' COMMENT 'mixed = multiple parts in assets',
    content              TEXT          DEFAULT NULL COMMENT 'Deprecated; use chat_media_assets for content',
    reply_to_message_id  CHAR(36)      DEFAULT NULL,
    forwarded_from_id    CHAR(36)      DEFAULT NULL,
    is_forwarded         TINYINT(1)    NOT NULL DEFAULT 0,
    forward_count        INT           NOT NULL DEFAULT 0,
    expires_at           DATETIME      DEFAULT NULL,
    edited_at            DATETIME      DEFAULT NULL,
    client_message_id    VARCHAR(64)   DEFAULT NULL,
    sent_at              DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at           DATETIME      DEFAULT NULL,

    PRIMARY KEY (message_id),
    UNIQUE KEY ak_sender_client (sender_id, client_message_id),
    INDEX idx_conversation_time (conversation_id, sent_at DESC),
    INDEX idx_sender (sender_id),
    CONSTRAINT fk_msg_conversation  FOREIGN KEY (conversation_id)
        REFERENCES chat_conversations (conversation_id),
    CONSTRAINT fk_msg_sender        FOREIGN KEY (sender_id)
        REFERENCES chat_users (user_id),
    CONSTRAINT fk_msg_reply         FOREIGN KEY (reply_to_message_id)
        REFERENCES chat_messages (message_id),
    CONSTRAINT fk_msg_forwarded     FOREIGN KEY (forwarded_from_id)
        REFERENCES chat_messages (message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Minimal status table (for status media FK from chat_media_assets).
CREATE TABLE IF NOT EXISTS chat_status (
    status_id   CHAR(36)   NOT NULL,
    media_id    CHAR(36)   DEFAULT NULL,
    PRIMARY KEY (status_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Actual content lives here: one row per part (text, file, emoji) in order; same message_id, asset_order 0,1,2...
CREATE TABLE IF NOT EXISTS chat_media_assets (
    media_id         CHAR(36)      NOT NULL,
    uploaded_by      CHAR(36)      NOT NULL,
    message_id       CHAR(36)      DEFAULT NULL,
    status_id        CHAR(36)      DEFAULT NULL,
    asset_order      INT           NOT NULL DEFAULT 0,
    type             ENUM(
                         'text',
                         'image',
                         'video',
                         'audio',
                         'document',
                         'sticker',
                         'gif',
                         'reaction'
                     )             NOT NULL,
    content          TEXT          DEFAULT NULL COMMENT 'For type=text: the actual text',
    storage_url      TEXT          DEFAULT NULL COMMENT 'For file/emoji: URL; NULL for text-only',
    cdn_url          TEXT          DEFAULT NULL,
    thumbnail_url    TEXT          DEFAULT NULL,
    mime_type        VARCHAR(100)  DEFAULT NULL,
    file_size_bytes  BIGINT        DEFAULT NULL,
    duration_secs    INT           DEFAULT NULL,
    width            INT           DEFAULT NULL,
    height           INT           DEFAULT NULL,
    checksum         VARCHAR(64)   DEFAULT NULL,
    encryption_key   TEXT          DEFAULT NULL,
    is_expired       TINYINT(1)    NOT NULL DEFAULT 0,
    uploaded_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at       DATETIME      DEFAULT NULL,

    PRIMARY KEY (media_id),
    INDEX idx_message  (message_id),
    INDEX idx_status   (status_id),
    INDEX idx_uploader (uploaded_by),
    CONSTRAINT fk_media_uploader FOREIGN KEY (uploaded_by)
        REFERENCES chat_users (user_id),
    CONSTRAINT fk_media_message  FOREIGN KEY (message_id)
        REFERENCES chat_messages (message_id) ON DELETE SET NULL,
    CONSTRAINT fk_media_status   FOREIGN KEY (status_id)
        REFERENCES chat_status (status_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add FK from conversations to last message (run after chat_messages exists; omit if already applied).
ALTER TABLE chat_conversations
    ADD CONSTRAINT fk_conv_last_message
    FOREIGN KEY (last_message_id)
    REFERENCES chat_messages (message_id)
    ON DELETE SET NULL;
