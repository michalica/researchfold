ALTER TABLE `findings` ADD `required_tools` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `findings` ADD `tools_used` text DEFAULT '[]' NOT NULL;