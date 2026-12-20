CREATE TABLE `ai_event_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`subscription_id` text NOT NULL,
	`event_id` text NOT NULL,
	`body` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`next_at` integer NOT NULL,
	`status` text NOT NULL,
	`http_status` integer
);
--> statement-breakpoint
CREATE TABLE `ai_event_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`principal` text NOT NULL,
	`owner_email` text NOT NULL,
	`name` text NOT NULL,
	`callback` text NOT NULL,
	`secret` text NOT NULL,
	`old_secret` text,
	`rotated_until` integer,
	`expires` integer,
	`verified_at` integer NOT NULL
);
