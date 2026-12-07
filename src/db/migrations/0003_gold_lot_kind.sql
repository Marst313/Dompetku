ALTER TABLE `gold_lots` ADD `kind` text DEFAULT 'trade' NOT NULL;--> statement-breakpoint
ALTER TABLE `gold_lots` ADD `reviewed` integer DEFAULT false NOT NULL;