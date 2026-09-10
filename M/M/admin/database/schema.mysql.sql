-- Ming Identity Mini Program - database schema
-- Target: MySQL 8.0+
-- Charset: utf8mb4 for Chinese text, emoji, and WeChat nicknames.

CREATE DATABASE IF NOT EXISTS ming_identity
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE ming_identity;

-- ---------------------------------------------------------------------
-- Admin, roles, and permissions
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS admin_roles (
  id CHAR(36) PRIMARY KEY,
  role_key VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  status ENUM('enabled', 'disabled') NOT NULL DEFAULT 'enabled',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS admin_permissions (
  id CHAR(36) PRIMARY KEY,
  permission_key VARCHAR(100) NOT NULL UNIQUE,
  module VARCHAR(60) NOT NULL,
  action VARCHAR(60) NOT NULL,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_id CHAR(36) NOT NULL,
  permission_id CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_admin_role_permissions_role
    FOREIGN KEY (role_id) REFERENCES admin_roles(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_admin_role_permissions_permission
    FOREIGN KEY (permission_id) REFERENCES admin_permissions(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS admin_accounts (
  id CHAR(36) PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  display_name VARCHAR(80) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  password_salt VARCHAR(128) NOT NULL DEFAULT '',
  role_id CHAR(36) NULL,
  status ENUM('enabled', 'disabled', 'locked') NOT NULL DEFAULT 'enabled',
  last_login_at DATETIME(3) NULL,
  last_login_ip VARCHAR(96) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  KEY idx_admin_accounts_role (role_id),
  CONSTRAINT fk_admin_accounts_role
    FOREIGN KEY (role_id) REFERENCES admin_roles(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
  id CHAR(36) PRIMARY KEY,
  account_id CHAR(36) NOT NULL,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  ip VARCHAR(96) NOT NULL DEFAULT '',
  user_agent VARCHAR(500) NOT NULL DEFAULT '',
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_admin_sessions_account (account_id),
  KEY idx_admin_sessions_expires (expires_at),
  CONSTRAINT fk_admin_sessions_account
    FOREIGN KEY (account_id) REFERENCES admin_accounts(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS admin_operation_logs (
  id CHAR(36) PRIMARY KEY,
  account_id CHAR(36) NULL,
  module VARCHAR(80) NOT NULL,
  action VARCHAR(80) NOT NULL,
  target_type VARCHAR(80) NOT NULL DEFAULT '',
  target_id VARCHAR(120) NOT NULL DEFAULT '',
  before_json JSON NULL,
  after_json JSON NULL,
  ip VARCHAR(96) NOT NULL DEFAULT '',
  user_agent VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_admin_logs_account_time (account_id, created_at),
  KEY idx_admin_logs_module_time (module, created_at),
  CONSTRAINT fk_admin_operation_logs_account
    FOREIGN KEY (account_id) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Static/uploaded assets
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS assets (
  id CHAR(36) PRIMARY KEY,
  asset_key VARCHAR(160) NULL UNIQUE,
  module VARCHAR(60) NOT NULL DEFAULT '',
  source ENUM('static', 'upload', 'generated', 'remote') NOT NULL DEFAULT 'upload',
  original_name VARCHAR(255) NOT NULL DEFAULT '',
  file_name VARCHAR(255) NOT NULL DEFAULT '',
  mime_type VARCHAR(100) NOT NULL DEFAULT '',
  extension VARCHAR(20) NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  width INT NULL,
  height INT NULL,
  storage_path VARCHAR(500) NOT NULL DEFAULT '',
  public_url VARCHAR(800) NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL DEFAULT '',
  uploaded_by CHAR(36) NULL,
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_assets_module_time (module, created_at),
  KEY idx_assets_uploaded_by (uploaded_by),
  CONSTRAINT fk_assets_uploaded_by
    FOREIGN KEY (uploaded_by) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Mini-program users and devices
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  platform VARCHAR(40) NOT NULL DEFAULT 'wechat',
  openid VARCHAR(128) NULL,
  unionid VARCHAR(128) NULL,
  nickname VARCHAR(80) NOT NULL DEFAULT '',
  avatar_url VARCHAR(800) NOT NULL DEFAULT '',
  phone VARCHAR(30) NOT NULL DEFAULT '',
  signature VARCHAR(500) NOT NULL DEFAULT '',
  encrypted_phone VARCHAR(255) NOT NULL DEFAULT '',
  gender ENUM('unknown', 'male', 'female') NOT NULL DEFAULT 'unknown',
  status ENUM('normal', 'disabled', 'blocked', 'deleted') NOT NULL DEFAULT 'normal',
  source VARCHAR(80) NOT NULL DEFAULT '',
  remark VARCHAR(500) NOT NULL DEFAULT '',
  profile_json JSON NULL,
  registered_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_active_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  UNIQUE KEY uk_users_platform_openid (platform, openid),
  KEY idx_users_platform_last_active (platform, last_active_at),
  KEY idx_users_unionid (unionid),
  KEY idx_users_phone (phone),
  KEY idx_users_last_active (last_active_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS user_devices (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL UNIQUE,
  platform VARCHAR(40) NOT NULL DEFAULT '',
  app_version VARCHAR(40) NOT NULL DEFAULT '',
  system_info_json JSON NULL,
  first_seen_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_user_devices_user (user_id),
  CONSTRAINT fk_user_devices_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS user_popup_states (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  popup_type VARCHAR(60) NOT NULL,
  target_id CHAR(36) NULL,
  status ENUM('pending', 'shown', 'dismissed', 'claimed', 'expired') NOT NULL DEFAULT 'pending',
  shown_at DATETIME(3) NULL,
  dismissed_until DATETIME(3) NULL,
  claimed_at DATETIME(3) NULL,
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_user_popup (client_id, popup_type, target_id),
  KEY idx_user_popup_user (user_id),
  CONSTRAINT fk_user_popup_states_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Identity quiz and identity result configuration
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS identity_types (
  code VARCHAR(32) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  short_name VARCHAR(80) NOT NULL DEFAULT '',
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  thumbnail_url VARCHAR(800) NOT NULL DEFAULT '',
  reveal_image_url VARCHAR(800) NOT NULL DEFAULT '',
  card_image_url VARCHAR(800) NOT NULL DEFAULT '',
  poster_image_url VARCHAR(800) NOT NULL DEFAULT '',
  scene_image_url VARCHAR(800) NOT NULL DEFAULT '',
  character_image_url VARCHAR(800) NOT NULL DEFAULT '',
  collection_group VARCHAR(80) NOT NULL DEFAULT '',
  collection_rarity ENUM('common', 'rare', 'legendary') NOT NULL DEFAULT 'common',
  card_theme VARCHAR(40) NOT NULL DEFAULT '',
  outfit_types_json JSON NULL,
  keywords_json JSON NULL,
  theme_json JSON NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS identity_tags (
  id CHAR(36) PRIMARY KEY,
  identity_code VARCHAR(32) NOT NULL,
  label VARCHAR(80) NOT NULL DEFAULT '',
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_identity_tags_identity (identity_code, sort_order),
  CONSTRAINT fk_identity_tags_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS identity_result_profiles (
  id CHAR(36) PRIMARY KEY,
  identity_code VARCHAR(32) NOT NULL,
  version_no INT NOT NULL DEFAULT 1,
  title VARCHAR(100) NOT NULL,
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  scene_label VARCHAR(120) NOT NULL DEFAULT '',
  hero_image_url VARCHAR(800) NOT NULL DEFAULT '',
  character_image_url VARCHAR(800) NOT NULL DEFAULT '',
  share_portrait_url VARCHAR(800) NOT NULL DEFAULT '',
  interpretation_json JSON NULL,
  poster_json JSON NULL,
  reveal_json JSON NULL,
  extra_json JSON NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_identity_profile_version (identity_code, version_no),
  KEY idx_identity_profiles_status (status),
  CONSTRAINT fk_identity_result_profiles_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_versions (
  id CHAR(36) PRIMARY KEY,
  version_no INT NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  published_at DATETIME(3) NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_quiz_versions_status (status, published_at),
  CONSTRAINT fk_quiz_versions_created_by
    FOREIGN KEY (created_by) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_questions (
  id CHAR(36) PRIMARY KEY,
  quiz_version_id CHAR(36) NOT NULL,
  question_key VARCHAR(32) NOT NULL,
  title VARCHAR(500) NOT NULL,
  title_lines_json JSON NULL,
  prologue_text VARCHAR(500) NOT NULL DEFAULT '',
  guide_text VARCHAR(800) NOT NULL DEFAULT '',
  tip_title VARCHAR(80) NOT NULL DEFAULT '',
  tip_text VARCHAR(500) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_quiz_question_key (quiz_version_id, question_key),
  KEY idx_quiz_questions_order (quiz_version_id, sort_order),
  CONSTRAINT fk_quiz_questions_version
    FOREIGN KEY (quiz_version_id) REFERENCES quiz_versions(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_options (
  id CHAR(36) PRIMARY KEY,
  question_id CHAR(36) NOT NULL,
  option_label VARCHAR(8) NOT NULL,
  option_text VARCHAR(300) NOT NULL,
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  identity_code VARCHAR(32) NOT NULL,
  score_weight DECIMAL(8, 2) NOT NULL DEFAULT 1.00,
  score_tags_json JSON NULL,
  identity_scores_json JSON NULL,
  sort_order INT NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_quiz_option_label (question_id, option_label),
  KEY idx_quiz_options_identity (identity_code),
  CONSTRAINT fk_quiz_options_question
    FOREIGN KEY (question_id) REFERENCES quiz_questions(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_quiz_options_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_option_identity_scores (
  id CHAR(36) PRIMARY KEY,
  option_id CHAR(36) NOT NULL,
  identity_code VARCHAR(32) NOT NULL,
  score_weight DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_quiz_option_identity_score (option_id, identity_code),
  KEY idx_quiz_option_scores_identity (identity_code),
  CONSTRAINT fk_quiz_option_scores_option
    FOREIGN KEY (option_id) REFERENCES quiz_options(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_quiz_option_scores_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_runs (
  id CHAR(36) PRIMARY KEY,
  run_id VARCHAR(128) NOT NULL UNIQUE,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  quiz_version_id CHAR(36) NULL,
  status ENUM('started', 'completed', 'abandoned', 'deleted') NOT NULL DEFAULT 'started',
  started_at DATETIME(3) NULL,
  completed_at DATETIME(3) NULL,
  duration_seconds INT NOT NULL DEFAULT 0,
  answer_count INT NOT NULL DEFAULT 0,
  score DECIMAL(8, 2) NOT NULL DEFAULT 0,
  result_identity_code VARCHAR(32) NULL,
  match_percent INT NOT NULL DEFAULT 0,
  source VARCHAR(80) NOT NULL DEFAULT '',
  raw_result_json JSON NULL,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  KEY idx_quiz_runs_user_time (user_id, created_at),
  KEY idx_quiz_runs_client_time (client_id, created_at),
  KEY idx_quiz_runs_identity (result_identity_code),
  KEY idx_quiz_runs_status (status, created_at),
  CONSTRAINT fk_quiz_runs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_quiz_runs_version
    FOREIGN KEY (quiz_version_id) REFERENCES quiz_versions(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_quiz_runs_identity
    FOREIGN KEY (result_identity_code) REFERENCES identity_types(code)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS quiz_answers (
  id CHAR(36) PRIMARY KEY,
  quiz_run_id CHAR(36) NOT NULL,
  question_id CHAR(36) NULL,
  option_id CHAR(36) NULL,
  question_key VARCHAR(32) NOT NULL DEFAULT '',
  question_text VARCHAR(500) NOT NULL DEFAULT '',
  option_label VARCHAR(8) NOT NULL DEFAULT '',
  answer_text VARCHAR(300) NOT NULL DEFAULT '',
  identity_code VARCHAR(32) NULL,
  score_weight DECIMAL(8, 2) NOT NULL DEFAULT 1.00,
  answered_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_quiz_answers_run (quiz_run_id),
  KEY idx_quiz_answers_identity (identity_code),
  CONSTRAINT fk_quiz_answers_run
    FOREIGN KEY (quiz_run_id) REFERENCES quiz_runs(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_quiz_answers_question
    FOREIGN KEY (question_id) REFERENCES quiz_questions(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_quiz_answers_option
    FOREIGN KEY (option_id) REFERENCES quiz_options(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_quiz_answers_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS identity_card_instances (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  quiz_run_id CHAR(36) NULL,
  identity_code VARCHAR(32) NOT NULL,
  card_title VARCHAR(100) NOT NULL,
  card_subtitle VARCHAR(255) NOT NULL DEFAULT '',
  hero_image_url VARCHAR(800) NOT NULL DEFAULT '',
  poster_image_url VARCHAR(800) NOT NULL DEFAULT '',
  share_qrcode_url VARCHAR(800) NOT NULL DEFAULT '',
  generated_payload_json JSON NULL,
  visibility ENUM('private', 'shared') NOT NULL DEFAULT 'private',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_identity_cards_user_time (user_id, created_at),
  KEY idx_identity_cards_client_time (client_id, created_at),
  KEY idx_identity_cards_run (quiz_run_id),
  CONSTRAINT fk_identity_cards_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_identity_cards_run
    FOREIGN KEY (quiz_run_id) REFERENCES quiz_runs(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_identity_cards_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Atlas, outfits, favorites, and browse history
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS atlas_categories (
  id CHAR(36) PRIMARY KEY,
  category_key VARCHAR(80) NOT NULL UNIQUE,
  parent_id CHAR(36) NULL,
  level TINYINT NOT NULL DEFAULT 1,
  filter_type ENUM('primary', 'secondary', 'tag') NOT NULL DEFAULT 'primary',
  name VARCHAR(80) NOT NULL,
  icon_url VARCHAR(800) NOT NULL DEFAULT '',
  description VARCHAR(255) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_atlas_categories_parent_order (parent_id, sort_order),
  KEY idx_atlas_categories_level_order (level, sort_order),
  CONSTRAINT fk_atlas_categories_parent
    FOREIGN KEY (parent_id) REFERENCES atlas_categories(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS atlas_items (
  id CHAR(36) PRIMARY KEY,
  item_key VARCHAR(120) NOT NULL UNIQUE,
  category_id CHAR(36) NULL,
  primary_category_id CHAR(36) NULL,
  secondary_category_id CHAR(36) NULL,
  name VARCHAR(120) NOT NULL,
  dynasty VARCHAR(80) NOT NULL DEFAULT '明制',
  cover_url VARCHAR(800) NOT NULL DEFAULT '',
  summary VARCHAR(500) NOT NULL DEFAULT '',
  content_json JSON NULL,
  category_path_json JSON NULL,
  tags_json JSON NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_atlas_items_category_order (category_id, sort_order),
  KEY idx_atlas_items_primary_order (primary_category_id, sort_order),
  KEY idx_atlas_items_secondary_order (secondary_category_id, sort_order),
  KEY idx_atlas_items_status (status),
  CONSTRAINT fk_atlas_items_category
    FOREIGN KEY (category_id) REFERENCES atlas_categories(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_atlas_items_primary_category
    FOREIGN KEY (primary_category_id) REFERENCES atlas_categories(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_atlas_items_secondary_category
    FOREIGN KEY (secondary_category_id) REFERENCES atlas_categories(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS atlas_item_sections (
  id CHAR(36) PRIMARY KEY,
  atlas_item_id CHAR(36) NOT NULL,
  section_key VARCHAR(80) NOT NULL,
  title VARCHAR(120) NOT NULL DEFAULT '',
  subtitle VARCHAR(255) NOT NULL DEFAULT '',
  content_json JSON NULL,
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  layout_type VARCHAR(60) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_atlas_item_section (atlas_item_id, section_key),
  KEY idx_atlas_item_sections_order (atlas_item_id, sort_order),
  CONSTRAINT fk_atlas_item_sections_item
    FOREIGN KEY (atlas_item_id) REFERENCES atlas_items(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS atlas_item_assets (
  id CHAR(36) PRIMARY KEY,
  atlas_item_id CHAR(36) NOT NULL,
  asset_id CHAR(36) NULL,
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  usage_type VARCHAR(60) NOT NULL DEFAULT 'gallery',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_atlas_item_assets_item (atlas_item_id, sort_order),
  CONSTRAINT fk_atlas_item_assets_item
    FOREIGN KEY (atlas_item_id) REFERENCES atlas_items(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_atlas_item_assets_asset
    FOREIGN KEY (asset_id) REFERENCES assets(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS identity_recommended_outfits (
  id CHAR(36) PRIMARY KEY,
  identity_code VARCHAR(32) NOT NULL,
  atlas_item_id CHAR(36) NULL,
  name VARCHAR(120) NOT NULL,
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_identity_outfits_identity (identity_code, sort_order),
  CONSTRAINT fk_identity_outfits_identity
    FOREIGN KEY (identity_code) REFERENCES identity_types(code)
    ON DELETE CASCADE,
  CONSTRAINT fk_identity_outfits_atlas_item
    FOREIGN KEY (atlas_item_id) REFERENCES atlas_items(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS user_favorites (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  target_type ENUM('atlas_item', 'outfit', 'identity_card') NOT NULL,
  target_id CHAR(36) NULL,
  target_key VARCHAR(160) NOT NULL DEFAULT '',
  title VARCHAR(160) NOT NULL DEFAULT '',
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  tags_json JSON NULL,
  collected_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  UNIQUE KEY uk_user_favorite_target (client_id, target_type, target_key),
  KEY idx_user_favorites_user_time (user_id, collected_at),
  CONSTRAINT fk_user_favorites_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS browse_history (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  target_type VARCHAR(60) NOT NULL,
  target_id CHAR(36) NULL,
  target_key VARCHAR(160) NOT NULL DEFAULT '',
  title VARCHAR(160) NOT NULL DEFAULT '',
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  viewed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_browse_history_target (client_id, target_type, target_key),
  KEY idx_browse_history_user_time (user_id, viewed_at),
  KEY idx_browse_history_client_time (client_id, viewed_at),
  CONSTRAINT fk_browse_history_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Invite rewards, claims, address, and shipment
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS invite_shares (
  id CHAR(36) PRIMARY KEY,
  invite_id VARCHAR(160) NOT NULL UNIQUE,
  inviter_user_id CHAR(36) NULL,
  inviter_client_id VARCHAR(128) NOT NULL DEFAULT '',
  source_page VARCHAR(120) NOT NULL DEFAULT '',
  channel VARCHAR(60) NOT NULL DEFAULT 'wechat',
  qrcode_url VARCHAR(800) NOT NULL DEFAULT '',
  poster_url VARCHAR(800) NOT NULL DEFAULT '',
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_invite_shares_inviter_user (inviter_user_id, created_at),
  KEY idx_invite_shares_inviter_client (inviter_client_id, created_at),
  CONSTRAINT fk_invite_shares_inviter_user
    FOREIGN KEY (inviter_user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS invite_participants (
  id CHAR(36) PRIMARY KEY,
  invite_share_id CHAR(36) NULL,
  invite_id VARCHAR(160) NOT NULL DEFAULT '',
  inviter_user_id CHAR(36) NULL,
  inviter_client_id VARCHAR(128) NOT NULL DEFAULT '',
  invitee_user_id CHAR(36) NULL,
  invitee_client_id VARCHAR(128) NOT NULL DEFAULT '',
  invitee_nickname VARCHAR(80) NOT NULL DEFAULT '',
  invitee_avatar_url VARCHAR(800) NOT NULL DEFAULT '',
  opened_at DATETIME(3) NULL,
  completed_at DATETIME(3) NULL,
  quiz_run_id CHAR(36) NULL,
  status ENUM('opened', 'completed', 'rewarded', 'invalid') NOT NULL DEFAULT 'opened',
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_invite_participant (invite_id, invitee_client_id),
  KEY idx_invite_participants_share (invite_share_id),
  KEY idx_invite_participants_inviter (inviter_client_id, completed_at),
  KEY idx_invite_participants_invitee (invitee_client_id),
  CONSTRAINT fk_invite_participants_share
    FOREIGN KEY (invite_share_id) REFERENCES invite_shares(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invite_participants_inviter_user
    FOREIGN KEY (inviter_user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invite_participants_invitee_user
    FOREIGN KEY (invitee_user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invite_participants_quiz_run
    FOREIGN KEY (quiz_run_id) REFERENCES quiz_runs(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reward_campaigns (
  id CHAR(36) PRIMARY KEY,
  campaign_key VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  title VARCHAR(160) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '',
  total_quota INT NOT NULL DEFAULT 0,
  claimed_count INT NOT NULL DEFAULT 0,
  rules_json JSON NULL,
  popup_config_json JSON NULL,
  start_at DATETIME(3) NULL,
  end_at DATETIME(3) NULL,
  status ENUM('draft', 'enabled', 'disabled', 'ended') NOT NULL DEFAULT 'enabled',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_reward_campaigns_status (status, start_at, end_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reward_items (
  id CHAR(36) PRIMARY KEY,
  campaign_id CHAR(36) NOT NULL,
  item_key VARCHAR(120) NOT NULL DEFAULT '',
  name VARCHAR(160) NOT NULL,
  image_url VARCHAR(800) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '',
  stock_total INT NOT NULL DEFAULT 0,
  stock_reserved INT NOT NULL DEFAULT 0,
  stock_claimed INT NOT NULL DEFAULT 0,
  status ENUM('enabled', 'disabled', 'sold_out') NOT NULL DEFAULT 'enabled',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_reward_item_key (campaign_id, item_key),
  KEY idx_reward_items_campaign (campaign_id, sort_order),
  CONSTRAINT fk_reward_items_campaign
    FOREIGN KEY (campaign_id) REFERENCES reward_campaigns(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reward_claims (
  id CHAR(36) PRIMARY KEY,
  claim_no VARCHAR(80) NOT NULL UNIQUE,
  participant_key VARCHAR(190) NOT NULL UNIQUE,
  campaign_id CHAR(36) NOT NULL,
  reward_item_id CHAR(36) NULL,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  quiz_run_id CHAR(36) NULL,
  invite_participant_id CHAR(36) NULL,
  eligibility_source ENUM('invite_completion', 'manual', 'beta_benefit') NOT NULL DEFAULT 'invite_completion',
  reward_name VARCHAR(160) NOT NULL DEFAULT '',
  identity_name VARCHAR(120) NOT NULL DEFAULT '',
  match_percent INT NOT NULL DEFAULT 0,
  status ENUM('pending_address', 'address_submitted', 'auditing', 'approved', 'rejected', 'to_ship', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'pending_address',
  popup_status ENUM('pending', 'shown', 'claimed', 'dismissed', 'expired') NOT NULL DEFAULT 'pending',
  claimed_at DATETIME(3) NULL,
  address_submitted_at DATETIME(3) NULL,
  processed_at DATETIME(3) NULL,
  handler_admin_id CHAR(36) NULL,
  handler_text VARCHAR(80) NOT NULL DEFAULT '',
  remark VARCHAR(1000) NOT NULL DEFAULT '',
  metadata_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_reward_claims_campaign_status (campaign_id, status, created_at),
  KEY idx_reward_claims_user (user_id, created_at),
  KEY idx_reward_claims_client (client_id, created_at),
  KEY idx_reward_claims_popup (popup_status, created_at),
  CONSTRAINT fk_reward_claims_campaign
    FOREIGN KEY (campaign_id) REFERENCES reward_campaigns(id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_reward_claims_item
    FOREIGN KEY (reward_item_id) REFERENCES reward_items(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_reward_claims_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_reward_claims_quiz_run
    FOREIGN KEY (quiz_run_id) REFERENCES quiz_runs(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_reward_claims_invite_participant
    FOREIGN KEY (invite_participant_id) REFERENCES invite_participants(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_reward_claims_handler
    FOREIGN KEY (handler_admin_id) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reward_claim_addresses (
  id CHAR(36) PRIMARY KEY,
  claim_id CHAR(36) NOT NULL UNIQUE,
  receiver_name VARCHAR(80) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  province VARCHAR(80) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL DEFAULT '',
  district VARCHAR(80) NOT NULL DEFAULT '',
  region_code VARCHAR(20) NOT NULL DEFAULT '',
  detail_address VARCHAR(500) NOT NULL,
  remark VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_reward_claim_addresses_claim
    FOREIGN KEY (claim_id) REFERENCES reward_claims(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reward_shipments (
  id CHAR(36) PRIMARY KEY,
  claim_id CHAR(36) NOT NULL,
  carrier VARCHAR(80) NOT NULL DEFAULT '',
  tracking_no VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('pending', 'shipped', 'delivered', 'exception') NOT NULL DEFAULT 'pending',
  shipped_at DATETIME(3) NULL,
  delivered_at DATETIME(3) NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_reward_shipments_claim (claim_id),
  KEY idx_reward_shipments_tracking (tracking_no),
  CONSTRAINT fk_reward_shipments_claim
    FOREIGN KEY (claim_id) REFERENCES reward_claims(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS feedbacks (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  client_id VARCHAR(128) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  contact VARCHAR(120) NOT NULL DEFAULT '',
  source_page VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('pending', 'processing', 'resolved', 'ignored') NOT NULL DEFAULT 'pending',
  handler_admin_id CHAR(36) NULL,
  handler_text VARCHAR(80) NOT NULL DEFAULT '',
  processed_at DATETIME(3) NULL,
  reply_text VARCHAR(1000) NOT NULL DEFAULT '',
  client_ip VARCHAR(96) NOT NULL DEFAULT '',
  remark VARCHAR(1000) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_feedbacks_status_time (status, created_at),
  KEY idx_feedbacks_user_time (user_id, created_at),
  KEY idx_feedbacks_client_time (client_id, created_at),
  CONSTRAINT fk_feedbacks_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_feedbacks_handler
    FOREIGN KEY (handler_admin_id) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS feedback_attachments (
  id CHAR(36) PRIMARY KEY,
  feedback_id CHAR(36) NOT NULL,
  asset_id CHAR(36) NULL,
  url VARCHAR(800) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_feedback_attachments_feedback (feedback_id, sort_order),
  CONSTRAINT fk_feedback_attachments_feedback
    FOREIGN KEY (feedback_id) REFERENCES feedbacks(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_feedback_attachments_asset
    FOREIGN KEY (asset_id) REFERENCES assets(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- App configuration, legal pages, QR code cache
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS app_config_entries (
  id CHAR(36) PRIMARY KEY,
  module VARCHAR(80) NOT NULL,
  config_key VARCHAR(160) NOT NULL UNIQUE,
  value_json JSON NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('enabled', 'disabled') NOT NULL DEFAULT 'enabled',
  updated_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_app_config_module (module),
  CONSTRAINT fk_app_config_updated_by
    FOREIGN KEY (updated_by) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS app_config_versions (
  id CHAR(36) PRIMARY KEY,
  config_key VARCHAR(160) NOT NULL,
  version_no INT NOT NULL,
  snapshot_json JSON NOT NULL,
  changed_by CHAR(36) NULL,
  change_note VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_app_config_version (config_key, version_no),
  KEY idx_app_config_versions_key_time (config_key, created_at),
  CONSTRAINT fk_app_config_versions_changed_by
    FOREIGN KEY (changed_by) REFERENCES admin_accounts(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS legal_documents (
  id CHAR(36) PRIMARY KEY,
  doc_type ENUM('agreement', 'privacy', 'about') NOT NULL,
  title VARCHAR(160) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  version VARCHAR(40) NOT NULL DEFAULT '1.0.0',
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  published_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_legal_doc_version (doc_type, version),
  KEY idx_legal_documents_status (doc_type, status, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS poster_qrcode_cache (
  id CHAR(36) PRIMARY KEY,
  page VARCHAR(160) NOT NULL,
  scene VARCHAR(500) NOT NULL,
  env_version VARCHAR(40) NOT NULL DEFAULT 'release',
  width INT NOT NULL DEFAULT 430,
  qrcode_url VARCHAR(800) NOT NULL DEFAULT '',
  qrcode_path VARCHAR(800) NOT NULL DEFAULT '',
  expires_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_poster_qrcode (page, scene, env_version, width),
  KEY idx_poster_qrcode_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Analytics
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS analytics_events (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  client_id VARCHAR(128) NOT NULL,
  user_id CHAR(36) NULL,
  session_id VARCHAR(128) NOT NULL DEFAULT '',
  run_id VARCHAR(128) NOT NULL DEFAULT '',
  entity_id VARCHAR(160) NOT NULL DEFAULT '',
  invite_id VARCHAR(160) NOT NULL DEFAULT '',
  inviter_id VARCHAR(128) NOT NULL DEFAULT '',
  duration_ms INT NOT NULL DEFAULT 0,
  metadata_json JSON NULL,
  event_date DATE NOT NULL,
  occurred_at DATETIME(3) NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ip VARCHAR(96) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_analytics_name_date (name, event_date),
  KEY idx_analytics_client_time (client_id, occurred_at),
  KEY idx_analytics_user_time (user_id, occurred_at),
  KEY idx_analytics_invite (invite_id),
  KEY idx_analytics_run (run_id),
  CONSTRAINT fk_analytics_events_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS analytics_daily_metrics (
  id CHAR(36) PRIMARY KEY,
  metric_date DATE NOT NULL,
  metric_key VARCHAR(120) NOT NULL,
  metric_value DECIMAL(18, 4) NOT NULL DEFAULT 0,
  numerator DECIMAL(18, 4) NOT NULL DEFAULT 0,
  denominator DECIMAL(18, 4) NOT NULL DEFAULT 0,
  metadata_json JSON NULL,
  calculated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_daily_metric (metric_date, metric_key),
  KEY idx_daily_metrics_key_date (metric_key, metric_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
