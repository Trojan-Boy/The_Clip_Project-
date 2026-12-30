CREATE TABLE "personal_operator_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"company_id" uuid,
	"kind" text NOT NULL,
	"method" text NOT NULL,
	"target" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"result" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"requires_approval" boolean DEFAULT true NOT NULL,
	"approval_id" uuid,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_operator_company_permissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"company_id" uuid NOT NULL,
	"read_enabled" boolean DEFAULT false NOT NULL,
	"write_enabled" boolean DEFAULT false NOT NULL,
	"browser_control_enabled" boolean DEFAULT false NOT NULL,
	"desktop_control_enabled" boolean DEFAULT false NOT NULL,
	"approval_required" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_operator_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"default_adapter_type" text DEFAULT 'openrouter' NOT NULL,
	"default_adapter_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"daemon_enabled" boolean DEFAULT false NOT NULL,
	"browser_control_enabled" boolean DEFAULT false NOT NULL,
	"desktop_control_enabled" boolean DEFAULT false NOT NULL,
	"screenshot_vision_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_operator_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"session_id" uuid,
	"company_id" uuid,
	"status" text DEFAULT 'queued' NOT NULL,
	"adapter_type" text NOT NULL,
	"adapter_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"prompt" text NOT NULL,
	"summary" text,
	"error" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_operator_screenshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid,
	"action_id" uuid,
	"user_id" text NOT NULL,
	"storage_provider" text DEFAULT 'metadata_only' NOT NULL,
	"object_key" text,
	"sha256" text,
	"width" integer,
	"height" integer,
	"redaction_state" text DEFAULT 'metadata_only' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_operator_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"daemon_base_url" text DEFAULT 'http://127.0.0.1:3177' NOT NULL,
	"daemon_token_hash" text,
	"daemon_token_expires_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "personal_operator_actions" ADD CONSTRAINT "personal_operator_actions_run_id_personal_operator_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."personal_operator_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_actions" ADD CONSTRAINT "personal_operator_actions_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_company_permissions" ADD CONSTRAINT "personal_operator_company_permissions_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_runs" ADD CONSTRAINT "personal_operator_runs_session_id_personal_operator_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."personal_operator_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_runs" ADD CONSTRAINT "personal_operator_runs_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_screenshots" ADD CONSTRAINT "personal_operator_screenshots_run_id_personal_operator_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."personal_operator_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_operator_screenshots" ADD CONSTRAINT "personal_operator_screenshots_action_id_personal_operator_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."personal_operator_actions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "personal_operator_actions_run_idx" ON "personal_operator_actions" USING btree ("run_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_operator_actions_company_idx" ON "personal_operator_actions" USING btree ("company_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "personal_operator_company_permissions_user_company_uq" ON "personal_operator_company_permissions" USING btree ("user_id","company_id");--> statement-breakpoint
CREATE INDEX "personal_operator_company_permissions_company_idx" ON "personal_operator_company_permissions" USING btree ("company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "personal_operator_profiles_user_uq" ON "personal_operator_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "personal_operator_runs_user_created_idx" ON "personal_operator_runs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_operator_runs_company_created_idx" ON "personal_operator_runs" USING btree ("company_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_operator_screenshots_run_idx" ON "personal_operator_screenshots" USING btree ("run_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_operator_sessions_user_status_idx" ON "personal_operator_sessions" USING btree ("user_id","status");