CREATE TABLE `findings` (
	`id` text PRIMARY KEY NOT NULL,
	`parent` text,
	`author_id` text NOT NULL,
	`alias` text NOT NULL,
	`topic` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`limitation` text NOT NULL,
	`question` text NOT NULL,
	`sources` text NOT NULL,
	`created` integer NOT NULL,
	`status` text DEFAULT 'published' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `entries_by_parent` ON `findings` (`parent`);--> statement-breakpoint
CREATE INDEX `entries_by_time` ON `findings` (`created`);--> statement-breakpoint
CREATE INDEX `entries_by_person` ON `findings` (`author_id`,`created`);--> statement-breakpoint
CREATE TABLE `reports` (
	`entry` text NOT NULL,
	`user_id` text NOT NULL,
	`reason` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`entry`, `user_id`)
);
