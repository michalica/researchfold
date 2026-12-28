ALTER TABLE `findings` ADD `plain_result` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `plain_why` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `plain_limits` text DEFAULT '' NOT NULL;