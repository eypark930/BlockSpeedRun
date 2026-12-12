DROP INDEX `run_user_idx`;--> statement-breakpoint
CREATE INDEX `run_user_idx` ON `run` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `comment_user_idx` ON `comment` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `report_reporter_idx` ON `report` (`reporter_id`,`created_at`);