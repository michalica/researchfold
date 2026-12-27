CREATE TABLE `mcp_oauth` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`metadata` text,
	`expires` integer NOT NULL,
	`version` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mcp_oauth_expiry` ON `mcp_oauth` (`expires`);