ALTER TABLE `categories` ADD `short_name` text;--> statement-breakpoint
ALTER TABLE `categories` ADD `icon` text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE `categories` ADD `color` text DEFAULT 'slate' NOT NULL;