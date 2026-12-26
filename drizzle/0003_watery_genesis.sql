CREATE TABLE `drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`entry` text NOT NULL,
	`mode` text NOT NULL,
	`reply` text NOT NULL,
	`inputs` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `drafts_by_person` ON `drafts` (`author_id`,`created`);--> statement-breakpoint
ALTER TABLE `findings` ADD `effort` text DEFAULT 'deep' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `report` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `inputs` text DEFAULT '[]' NOT NULL;