CREATE TABLE `mcp_usage` (
	`account` text NOT NULL,
	`operation` text NOT NULL,
	`second` integer NOT NULL,
	`second_count` integer NOT NULL,
	`hour_count` integer NOT NULL,
	`day_count` integer NOT NULL,
	PRIMARY KEY(`account`, `operation`)
);
