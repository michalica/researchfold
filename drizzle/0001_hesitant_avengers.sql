ALTER TABLE `findings` ADD `basis` text DEFAULT 'Literature review' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `assisted` integer DEFAULT 0 NOT NULL;