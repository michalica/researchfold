CREATE TABLE `login_links` (
	`digest` text PRIMARY KEY NOT NULL,
	`browser` text NOT NULL,
	`uid` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_links_expiry` ON `login_links` (`expires`);--> statement-breakpoint
CREATE TABLE `login_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`bucket` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_requests_time` ON `login_requests` (`created`);--> statement-breakpoint
CREATE INDEX `login_requests_bucket` ON `login_requests` (`bucket`,`created`);--> statement-breakpoint
CREATE TABLE `login_sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `login_sessions_expiry` ON `login_sessions` (`expires`);