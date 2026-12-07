PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_gold_lots` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`side` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`amount` integer NOT NULL,
	`milligrams` integer NOT NULL,
	`price_per_gram` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`transaction_id` text,
	`import_batch_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gold_lots_values_check" CHECK("__new_gold_lots"."amount" >= 0 AND "__new_gold_lots"."milligrams" >= 0 AND ("__new_gold_lots"."amount" > 0 OR "__new_gold_lots"."milligrams" > 0))
);
--> statement-breakpoint
INSERT INTO `__new_gold_lots`("id", "asset_id", "side", "occurred_at", "amount", "milligrams", "price_per_gram", "transaction_id", "created_at", "updated_at", "deleted_at") SELECT "id", "asset_id", "side", "occurred_at", "amount", "milligrams", "price_per_gram", "transaction_id", "created_at", "updated_at", "deleted_at" FROM `gold_lots`;--> statement-breakpoint
DROP TABLE `gold_lots`;--> statement-breakpoint
ALTER TABLE `__new_gold_lots` RENAME TO `gold_lots`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `gold_lots_asset_idx` ON `gold_lots` (`asset_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `gold_lots_batch_idx` ON `gold_lots` (`import_batch_id`);