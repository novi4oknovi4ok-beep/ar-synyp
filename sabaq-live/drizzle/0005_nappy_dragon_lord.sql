CREATE TABLE `score_adjustments` (
	`id` text PRIMARY KEY NOT NULL,
	`operation_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`run_id` text NOT NULL,
	`user_id` text NOT NULL,
	`teacher_id` text NOT NULL,
	`delta` integer NOT NULL,
	`adjustment` integer NOT NULL,
	`score_before` integer NOT NULL,
	`score_after` integer NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `score_operation_unique` ON `score_adjustments` (`run_id`,`operation_id`);--> statement-breakpoint
CREATE INDEX `score_run_user` ON `score_adjustments` (`run_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `score_run_created` ON `score_adjustments` (`run_id`,`created`);