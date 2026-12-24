ALTER TABLE `media_assets` ADD `source_origin_key` varchar(191);--> statement-breakpoint
ALTER TABLE `media_slots` ADD `default_asset_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `media_slots` ADD `default_static_path` varchar(512);--> statement-breakpoint
ALTER TABLE `media_assets` ADD CONSTRAINT `uq_media_assets_source_origin_key` UNIQUE(`source_origin_key`);--> statement-breakpoint
ALTER TABLE `media_slots` ADD CONSTRAINT `media_slots_default_asset_id_media_assets_id_fk` FOREIGN KEY (`default_asset_id`) REFERENCES `media_assets`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_media_slots_default_asset_id` ON `media_slots` (`default_asset_id`);