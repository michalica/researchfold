CREATE TABLE `spaces` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`owner_id` text,
	`created` integer NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `spaces_by_owner` ON `spaces` (`owner_id`,`created`);
--> statement-breakpoint
INSERT INTO spaces(id,title,description,created)
VALUES ('ms','Multiple sclerosis','Explore imaging, hand function, tissue repair and progression.',0);
--> statement-breakpoint
-- Preserve existing URLs and archived spaces without copying withdrawn text.
INSERT INTO spaces(id,title,owner_id,created,archived)
SELECT space,CASE WHEN status='published' THEN topic ELSE '' END,author_id,created,
 CASE WHEN status='published' THEN 0 ELSE 1 END
FROM findings WHERE space<>'ms' AND id=space AND kind='Open question';
