CREATE TABLE `referral` (
	`user_id` text PRIMARY KEY NOT NULL,
	`referrer_id` text NOT NULL,
	`first_run_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`referrer_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `referral_referrer_idx` ON `referral` (`referrer_id`,`created_at`);