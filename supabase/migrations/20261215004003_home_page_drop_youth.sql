ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_channel_href_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_channel_label_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_eyebrow_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_title_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_video_id_check";

ALTER TABLE "public"."home_page"
  DROP CONSTRAINT "home_page_youth_when_check";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_channel_href";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_channel_label";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_eyebrow";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_title";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_video_id";

ALTER TABLE "public"."home_page"
  DROP COLUMN "youth_when";
