CREATE TABLE `attendance_changes` (
	`id` text PRIMARY KEY NOT NULL,
	`operation_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`run_id` text NOT NULL,
	`user_id` text NOT NULL,
	`teacher_id` text NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_operation_unique` ON `attendance_changes` (`run_id`,`operation_id`);--> statement-breakpoint
CREATE INDEX `attendance_change_run_user` ON `attendance_changes` (`run_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `attendance_change_created` ON `attendance_changes` (`created`);