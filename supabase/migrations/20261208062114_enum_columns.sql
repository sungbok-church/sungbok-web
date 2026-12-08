ALTER TABLE "public"."pastors"
  DROP CONSTRAINT "pastors_role_check";

ALTER TABLE "public"."site_brand"
  DROP CONSTRAINT "site_brand_favicon_from_check";

ALTER TABLE "public"."pastors"
  ALTER COLUMN "role" DROP DEFAULT;

ALTER TABLE "public"."pastors"
  ALTER COLUMN "role" TYPE public.pastor_role USING "role"::public.pastor_role;

ALTER TABLE "public"."site_brand"
  ALTER COLUMN "favicon_from" DROP DEFAULT;

ALTER TABLE "public"."site_brand"
  ALTER COLUMN "favicon_from" TYPE public.favicon_source USING "favicon_from"::public.favicon_source;

ALTER TABLE "public"."site_brand"
  ALTER COLUMN "favicon_from" SET DEFAULT 'OWN'::public.favicon_source;

ALTER TABLE "public"."site_brand"
  ALTER COLUMN "favicon_from" SET DEFAULT 'OWN'::public.favicon_source;
