CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`opening_balance` integer DEFAULT 0 NOT NULL,
	`icon` text,
	`color` text,
	`is_archived` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assets_name_unique` ON `assets` (lower("name"));--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`emoji` text DEFAULT '📦' NOT NULL,
	`kind` text NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_root_name_unique` ON `categories` (`kind`,lower("name")) WHERE "categories"."parent_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `categories_child_name_unique` ON `categories` (`parent_id`,lower("name")) WHERE "categories"."parent_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `categories_parent_idx` ON `categories` (`parent_id`);--> statement-breakpoint
CREATE TABLE `gold_holdings` (
	`asset_id` text PRIMARY KEY NOT NULL,
	`provider` text DEFAULT 'pegadaian_digital' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `gold_lots` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`side` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`amount` integer NOT NULL,
	`milligrams` integer NOT NULL,
	`price_per_gram` integer NOT NULL,
	`transaction_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gold_lots_positive_check" CHECK("gold_lots"."amount" > 0 AND "gold_lots"."milligrams" > 0)
);
--> statement-breakpoint
CREATE INDEX `gold_lots_asset_idx` ON `gold_lots` (`asset_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `gold_prices` (
	`price_date` text PRIMARY KEY NOT NULL,
	`buy_price_per_gram` integer,
	`buyback_price_per_gram` integer NOT NULL,
	`source` text NOT NULL,
	`fetched_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `import_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`file_name` text NOT NULL,
	`total_rows` integer DEFAULT 0 NOT NULL,
	`valid_rows` integer DEFAULT 0 NOT NULL,
	`failed_rows` integer DEFAULT 0 NOT NULL,
	`duplicate_rows` integer DEFAULT 0 NOT NULL,
	`committed_at` integer,
	`undone_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `quick_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`type` text NOT NULL,
	`asset_id` text NOT NULL,
	`to_asset_id` text,
	`category_id` text,
	`subcategory_id` text,
	`note` text DEFAULT '' NOT NULL,
	`default_amount` integer DEFAULT 0 NOT NULL,
	`use_count` integer DEFAULT 0 NOT NULL,
	`last_used_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subcategory_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `quick_templates_rank_idx` ON `quick_templates` (`use_count`,`last_used_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`asset_id` text NOT NULL,
	`to_asset_id` text,
	`category_id` text,
	`subcategory_id` text,
	`amount` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`flagged` integer DEFAULT false NOT NULL,
	`occurred_at` integer NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`import_batch_id` text,
	`dedupe_hash` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subcategory_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_amount_check" CHECK(("transactions"."type" = 'adjustment' AND "transactions"."amount" <> 0) OR "transactions"."amount" > 0),
	CONSTRAINT "transactions_transfer_check" CHECK("transactions"."type" <> 'transfer' OR ("transactions"."to_asset_id" IS NOT NULL AND "transactions"."to_asset_id" <> "transactions"."asset_id")),
	CONSTRAINT "transactions_category_check" CHECK("transactions"."type" NOT IN ('expense', 'income') OR "transactions"."category_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `transactions_occurred_idx` ON `transactions` ("occurred_at" DESC);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_asset_idx` ON `transactions` (`asset_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_dedupe_idx` ON `transactions` (`dedupe_hash`);--> statement-breakpoint
CREATE INDEX `transactions_batch_idx` ON `transactions` (`import_batch_id`);