ALTER TABLE `findings` ADD `space` text DEFAULT 'ms' NOT NULL;--> statement-breakpoint
CREATE INDEX `entries_by_space` ON `findings` (`space`);