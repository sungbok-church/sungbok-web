ALTER TABLE "public"."church_location"
  ADD COLUMN "fax" text DEFAULT '02-2246-7780'::text;

ALTER TABLE "public"."church_location"
  ADD CONSTRAINT "church_location_fax_check" CHECK ((fax ~ '^[0-9+()\- ]{3,20}$'::text));
