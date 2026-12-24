CREATE TABLE `testimonials` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`source_key` varchar(96),
	`reviewer_name` varchar(140) NOT NULL,
	`reviewer_role` varchar(140) NOT NULL DEFAULT '',
	`company_name` varchar(160) NOT NULL DEFAULT '',
	`review_text` text NOT NULL,
	`category` enum('Brand Film','Product Commercial','Paid Social','Creative Direction','Brand Identity','General') NOT NULL DEFAULT 'General',
	`rating` tinyint unsigned NOT NULL DEFAULT 5,
	`profile_media_id` bigint unsigned,
	`marquee_row` enum('auto','row_1','row_2','row_3') NOT NULL DEFAULT 'auto',
	`display_order` int unsigned NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	`is_featured` boolean NOT NULL DEFAULT false,
	`is_placeholder` boolean NOT NULL DEFAULT false,
	`is_verified` boolean NOT NULL DEFAULT false,
	`created_by` bigint unsigned,
	`updated_by` bigint unsigned,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `testimonials_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_testimonials_source_key` UNIQUE(`source_key`)
);
--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_profile_media_id_media_assets_id_fk` FOREIGN KEY (`profile_media_id`) REFERENCES `media_assets`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_created_by_admin_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `admin_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `testimonials` ADD CONSTRAINT `testimonials_updated_by_admin_users_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `admin_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_testimonials_is_active` ON `testimonials` (`is_active`);--> statement-breakpoint
CREATE INDEX `idx_testimonials_category` ON `testimonials` (`category`);--> statement-breakpoint
CREATE INDEX `idx_testimonials_display_order` ON `testimonials` (`display_order`);--> statement-breakpoint
CREATE INDEX `idx_testimonials_marquee_row` ON `testimonials` (`marquee_row`);--> statement-breakpoint
CREATE INDEX `idx_testimonials_profile_media_id` ON `testimonials` (`profile_media_id`);