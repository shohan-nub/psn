CREATE TABLE `admin_users` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`email` varchar(191) NOT NULL,
	`name` varchar(120) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`role` varchar(32) NOT NULL DEFAULT 'admin',
	`is_active` boolean NOT NULL DEFAULT true,
	`last_login_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_admin_users_email` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `admin_sessions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`token_hash` char(64) NOT NULL,
	`ip_address` varchar(64),
	`user_agent` varchar(512),
	`expires_at` datetime NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `admin_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_admin_sessions_token_hash` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `media_assets` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`public_id` char(36) NOT NULL,
	`kind` enum('image','video') NOT NULL,
	`status` enum('uploaded','processing','ready','failed') NOT NULL DEFAULT 'uploaded',
	`original_filename` varchar(255) NOT NULL,
	`mime_type` varchar(120) NOT NULL,
	`extension` varchar(16) NOT NULL,
	`byte_size` bigint unsigned NOT NULL,
	`processed_byte_size` bigint unsigned,
	`width` int unsigned,
	`height` int unsigned,
	`original_duration_sec` double,
	`processed_duration_sec` double,
	`video_codec` varchar(64),
	`original_rel_path` varchar(512) NOT NULL,
	`processed_rel_path` varchar(512),
	`poster_rel_path` varchar(512),
	`error_message` text,
	`uploaded_by` bigint unsigned,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `media_assets_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_media_assets_public_id` UNIQUE(`public_id`)
);
--> statement-breakpoint
CREATE TABLE `media_slots` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`section_key` varchar(64) NOT NULL,
	`slot_key` varchar(96) NOT NULL,
	`section_label` varchar(120) NOT NULL,
	`slot_label` varchar(140) NOT NULL,
	`description` varchar(255),
	`accepted_kind` enum('image','video','any') NOT NULL DEFAULT 'any',
	`section_order` int unsigned NOT NULL DEFAULT 0,
	`slot_order` int unsigned NOT NULL DEFAULT 0,
	`asset_id` bigint unsigned,
	`updated_by` bigint unsigned,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `media_slots_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_media_slots_section_slot` UNIQUE(`section_key`,`slot_key`)
);
--> statement-breakpoint
CREATE TABLE `media_processing_jobs` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`asset_id` bigint unsigned NOT NULL,
	`job_type` varchar(48) NOT NULL DEFAULT 'video_transcode',
	`status` enum('uploaded','processing','ready','failed') NOT NULL DEFAULT 'uploaded',
	`progress` tinyint unsigned NOT NULL DEFAULT 0,
	`max_clip_seconds` int unsigned NOT NULL DEFAULT 10,
	`attempts` int unsigned NOT NULL DEFAULT 0,
	`max_attempts` int unsigned NOT NULL DEFAULT 3,
	`worker_id` varchar(96),
	`started_at` datetime,
	`completed_at` datetime,
	`error_message` text,
	`metadata_json` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `media_processing_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `admin_settings` (
	`setting_key` varchar(64) NOT NULL,
	`setting_value` varchar(255) NOT NULL,
	`updated_by` bigint unsigned,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `admin_settings_setting_key` PRIMARY KEY(`setting_key`)
);
--> statement-breakpoint
ALTER TABLE `admin_sessions` ADD CONSTRAINT `admin_sessions_user_id_admin_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `admin_users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_uploaded_by_admin_users_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `admin_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_slots` ADD CONSTRAINT `media_slots_asset_id_media_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `media_assets`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_slots` ADD CONSTRAINT `media_slots_updated_by_admin_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `admin_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_processing_jobs` ADD CONSTRAINT `media_processing_jobs_asset_id_media_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `media_assets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `admin_settings` ADD CONSTRAINT `admin_settings_updated_by_admin_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `admin_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_admin_sessions_user_id` ON `admin_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_admin_sessions_expires_at` ON `admin_sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_media_assets_kind` ON `media_assets` (`kind`);--> statement-breakpoint
CREATE INDEX `idx_media_assets_status` ON `media_assets` (`status`);--> statement-breakpoint
CREATE INDEX `idx_media_assets_created_at` ON `media_assets` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_media_assets_filename` ON `media_assets` (`original_filename`);--> statement-breakpoint
CREATE INDEX `idx_media_slots_section_key` ON `media_slots` (`section_key`);--> statement-breakpoint
CREATE INDEX `idx_media_slots_asset_id` ON `media_slots` (`asset_id`);--> statement-breakpoint
CREATE INDEX `idx_media_jobs_status` ON `media_processing_jobs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_media_jobs_asset_id` ON `media_processing_jobs` (`asset_id`);--> statement-breakpoint
CREATE INDEX `idx_media_jobs_created_at` ON `media_processing_jobs` (`created_at`);