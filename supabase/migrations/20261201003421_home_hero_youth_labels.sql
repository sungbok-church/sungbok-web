ALTER TABLE "public"."home_hero"
  ADD COLUMN "youth_eyebrow" text NOT NULL DEFAULT '● 청년 예배 · YOUTH WORSHIP'::text;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "youth_title" text NOT NULL DEFAULT '청년 예배'::text;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "youth_channel_label" text DEFAULT '청년부 유튜브 채널'::text;

ALTER TABLE "public"."home_hero"
  ADD COLUMN "youth_channel_href" text DEFAULT 'https://www.youtube.com/@allliveworship'::text;

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_check1" CHECK (((youth_channel_label IS NULL) = (youth_channel_href IS NULL)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_youth_channel_href_check" CHECK (((youth_channel_href ~ '^https://\S+$'::text) AND (char_length(youth_channel_href) <= 300)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_youth_channel_label_check" CHECK (((char_length(btrim(youth_channel_label)) >= 1) AND (char_length(btrim(youth_channel_label)) <= 40)));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_youth_eyebrow_check" CHECK ((char_length(youth_eyebrow) <= 60));

ALTER TABLE "public"."home_hero"
  ADD CONSTRAINT "home_hero_youth_title_check" CHECK (((char_length(btrim(youth_title)) >= 1) AND (char_length(btrim(youth_title)) <= 40)));
