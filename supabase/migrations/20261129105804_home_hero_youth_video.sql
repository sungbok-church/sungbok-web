ALTER TABLE "public"."home_hero"
  ADD COLUMN "youth_video_id" text NOT NULL DEFAULT 'HYruCseVKZo'::text;

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_youth_video_id_check" CHECK ((youth_video_id ~ '^[A-Za-z0-9_-]{11}$'::text));
