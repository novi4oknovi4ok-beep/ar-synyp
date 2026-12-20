CREATE TABLE `attendance` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text NOT NULL,
	`run_id` text NOT NULL,
	`user_id` text NOT NULL,
	`joined` integer NOT NULL,
	`seen` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_run_user` ON `attendance` (`run_id`,`user_id`);--> statement-breakpoint
ALTER TABLE `lessons` ADD `join_token` text;--> statement-breakpoint
ALTER TABLE `users` ADD `guest_lesson` text;--> statement-breakpoint
ALTER TABLE `users` ADD `guest_run` text;