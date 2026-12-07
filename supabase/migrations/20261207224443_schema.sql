SET local check_function_bodies = off;

DROP VIEW "private"."orphan_file_lists";

DROP VIEW "private"."file_list_owners";

CREATE TABLE "public"."church_location" (
  "singleton"      boolean                  NOT NULL DEFAULT true,
  "address"        text                     NOT NULL DEFAULT '서울특별시 동대문구 장안벚꽃로 139'::text,
  "address_detail" text                     DEFAULT '성복교회 예루살렘성전'::text,
  "phone"          text                     NOT NULL DEFAULT '02-2245-5840'::text,
  "phone_hours"    text                     DEFAULT '평일 09:00 – 18:00
주일 종일 응대'::text,
  "email"          text                     DEFAULT 'sungbok1979@naver.com'::text,
  "parking"        text                     DEFAULT '교회 주차장
예배 시간 무료 이용'::text,
  "transit"        text                     DEFAULT '지하철 5호선 장한평역 도보 7분
버스 장안초교 정류장 하차'::text,
  "created_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"     uuid,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"     uuid,
  CONSTRAINT "church_location_address_check" CHECK (((char_length(btrim(address)) >= 1) AND (char_length(btrim(address)) <= 100))),
  CONSTRAINT "church_location_address_detail_check" CHECK (((char_length(btrim(address_detail)) >= 1) AND (char_length(btrim(address_detail)) <= 60))),
  CONSTRAINT "church_location_email_check" CHECK (((email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text) AND (char_length(email) <= 100))),
  CONSTRAINT "church_location_parking_check" CHECK (((char_length(btrim(parking)) >= 1) AND (char_length(btrim(parking)) <= 200))),
  CONSTRAINT "church_location_phone_check" CHECK ((phone ~ '^[0-9+()\- ]{3,20}$'::text)),
  CONSTRAINT "church_location_phone_hours_check" CHECK (((char_length(btrim(phone_hours)) >= 1) AND (char_length(btrim(phone_hours)) <= 100))),
  CONSTRAINT "church_location_singleton_check" CHECK (singleton),
  CONSTRAINT "church_location_singleton_key" UNIQUE (singleton),
  CONSTRAINT "church_location_transit_check" CHECK (((char_length(btrim(transit)) >= 1) AND (char_length(btrim(transit)) <= 200))),
  "id"             uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "church_location_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."church_location"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."pastors" (
  "role"          text                     NOT NULL,
  "name"          text                     NOT NULL,
  "photo_list_id" uuid,
  "sign_list_id"  uuid,
  "salutation"    text                     NOT NULL,
  "headline"      text                     NOT NULL,
  "greeting"      text                     NOT NULL,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "created_by"    uuid,
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by"    uuid,
  CONSTRAINT "pastors_greeting_check" CHECK (((char_length(btrim(greeting)) >= 1) AND (char_length(btrim(greeting)) <= 3000))),
  CONSTRAINT "pastors_headline_check" CHECK (((char_length(btrim(headline)) >= 1) AND (char_length(btrim(headline)) <= 120))),
  CONSTRAINT "pastors_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 20))),
  CONSTRAINT "pastors_photo_list_id_key" UNIQUE (photo_list_id),
  CONSTRAINT "pastors_role_check" CHECK ((role = ANY (ARRAY['LEAD'::text, 'EMERITUS'::text]))),
  CONSTRAINT "pastors_role_key" UNIQUE (ROLE),
  CONSTRAINT "pastors_salutation_check" CHECK (((char_length(btrim(salutation)) >= 1) AND (char_length(btrim(salutation)) <= 20))),
  CONSTRAINT "pastors_sign_list_id_key" UNIQUE (sign_list_id),
  "id"            uuid                     NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "pastors_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."pastors"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.can_read_history (
  p_table        text,
  p_row_id       uuid,
  p_parent_table text,
  p_parent_id    uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  t text := case when p_table = 'files' then p_parent_table else p_table end;
  menu text;
  feed public.news_feed;
begin
  if t = 'file_lists' then
    select m.key into menu
      from public.file_lists l join public.menus m on m.id = l.menu_id and m.area = 'ADMIN'
     where l.id = p_parent_id;
    return coalesce(private.has_permission(menu, 'HISTORY'), false);
  end if;

  -- 주일광고 · 성복의 뜰은 그 글의 feed 로 메뉴를 고른다. 완전 삭제돼 글이 없으면 둘 다 있어야 본다.
  if t = 'news_videos' then
    select v.feed into feed from public.news_videos v where v.id = p_row_id;
    if feed is null then
      return private.has_permission('announcements', 'HISTORY') and private.has_permission('garden', 'HISTORY');
    end if;
    return private.has_permission(private.news_menu(feed), 'HISTORY');
  end if;

  menu := case t
    when 'bulletins'         then 'bulletin'
    when 'albums'            then 'album'
    when 'resources'         then 'resources'
    when 'resource_videos'   then 'resources'
    when 'home_hero'         then 'home-hero'
    when 'site_brand'        then 'brand'
    when 'home_page'         then 'home'
    when 'newcomer_guide'    then 'newcomer-guide'
    when 'church_location'   then 'location'
    when 'pastors'           then 'pastors'
    when 'departments'       then 'departments'
    when 'department_staff'  then 'departments'
    when 'worship_services'  then 'worship'
    when 'newcomers'         then 'newcomers'
    when 'profiles'          then 'users'
    when 'user_groups'       then 'users'
    when 'groups'            then 'groups'
    when 'group_permissions' then 'groups'
    when 'menus'             then 'menus'
    when 'categories'        then 'categories'
    when 'codes'             then 'codes'
  end;
  return menu is not null and private.has_permission(menu, 'HISTORY');
end
$function$;

ALTER TABLE "public"."pastors"
  ADD CONSTRAINT "pastors_photo_list_id_fkey" FOREIGN KEY (photo_list_id) REFERENCES public.file_lists(id);

ALTER TABLE "public"."pastors"
  ADD CONSTRAINT "pastors_sign_list_id_fkey" FOREIGN KEY (sign_list_id) REFERENCES public.file_lists(id);

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.church_location
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.church_location
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.pastors
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER guard_lists
  BEFORE INSERT OR UPDATE ON public.pastors
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_list_menu('pastors', 'photo_list_id', 'sign_list_id');

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.pastors
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "church_location_select" ON "public"."church_location"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "church_location_update" ON "public"."church_location"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('location'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('location'::text, 'UPDATE'::public.permission_action) AS has_permission));

CREATE POLICY "pastors_select" ON "public"."pastors"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "pastors_update" ON "public"."pastors"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_permission('pastors'::text, 'UPDATE'::public.permission_action) AS has_permission))
  WITH CHECK (( SELECT private.has_permission('pastors'::text, 'UPDATE'::public.permission_action) AS has_permission));

REVOKE ALL ON TABLE "public"."church_location" FROM "anon";

GRANT SELECT ON TABLE "public"."church_location" TO "anon";

REVOKE ALL ON TABLE "public"."church_location" FROM "authenticated";

REVOKE ALL ("address_detail") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("address_detail") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("address") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("address") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("email") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("email") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("parking") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("parking") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("phone_hours") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("phone_hours") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("phone") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("phone") ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ("transit") ON TABLE "public"."church_location" FROM "authenticated";

GRANT UPDATE ("transit") ON TABLE "public"."church_location" TO "authenticated";

GRANT SELECT ON TABLE "public"."church_location" TO "authenticated";

REVOKE ALL ON TABLE "public"."church_location" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."church_location" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."church_location" TO "service_role";

REVOKE ALL ON TABLE "public"."pastors" FROM "anon";

GRANT SELECT ON TABLE "public"."pastors" TO "anon";

REVOKE ALL ON TABLE "public"."pastors" FROM "authenticated";

REVOKE ALL ("greeting") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("greeting") ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ("headline") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("headline") ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ("name") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("name") ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ("photo_list_id") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("photo_list_id") ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ("salutation") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("salutation") ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ("sign_list_id") ON TABLE "public"."pastors" FROM "authenticated";

GRANT UPDATE ("sign_list_id") ON TABLE "public"."pastors" TO "authenticated";

GRANT SELECT ON TABLE "public"."pastors" TO "authenticated";

REVOKE ALL ON TABLE "public"."pastors" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pastors" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."pastors" TO "service_role";

CREATE VIEW "private"."file_list_owners" AS  SELECT bulletins.pages_list_id AS list_id,
    'bulletins'::text AS owner_table,
    bulletins.id AS owner_id,
    ((bulletins.status = 'PUBLISHED'::public.content_status) AND (bulletins.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((bulletins.status = 'DRAFT'::public.content_status) AND (bulletins.deleted_at IS NULL)) THEN bulletins.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.bulletins
UNION ALL
 SELECT albums.images_list_id AS list_id,
    'albums'::text AS owner_table,
    albums.id AS owner_id,
    ((albums.status = 'PUBLISHED'::public.content_status) AND (albums.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((albums.status = 'DRAFT'::public.content_status) AND (albums.deleted_at IS NULL)) THEN albums.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.albums
UNION ALL
 SELECT resources.file_list_id AS list_id,
    'resources'::text AS owner_table,
    resources.id AS owner_id,
    ((resources.status = 'PUBLISHED'::public.content_status) AND (resources.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((resources.status = 'DRAFT'::public.content_status) AND (resources.deleted_at IS NULL)) THEN resources.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.resources
  WHERE (resources.file_list_id IS NOT NULL)
UNION ALL
 SELECT resources.pages_list_id AS list_id,
    'resources'::text AS owner_table,
    resources.id AS owner_id,
    ((resources.status = 'PUBLISHED'::public.content_status) AND (resources.deleted_at IS NULL)) AS is_public,
    NULL::public.department_slug AS department,
        CASE
            WHEN ((resources.status = 'DRAFT'::public.content_status) AND (resources.deleted_at IS NULL)) THEN resources.created_by
            ELSE NULL::uuid
        END AS own_draft_by
   FROM public.resources
UNION ALL
 SELECT home_hero.photo_list_id AS list_id,
    'home_hero'::text AS owner_table,
    home_hero.id AS owner_id,
    (home_hero.is_default OR (home_hero.show_from IS NOT NULL)) AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.home_hero
UNION ALL
 SELECT site_brand.logo_list_id AS list_id,
    'site_brand'::text AS owner_table,
    site_brand.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.site_brand
  WHERE (site_brand.logo_list_id IS NOT NULL)
UNION ALL
 SELECT site_brand.favicon_list_id AS list_id,
    'site_brand'::text AS owner_table,
    site_brand.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.site_brand
  WHERE (site_brand.favicon_list_id IS NOT NULL)
UNION ALL
 SELECT home_page.strip_list_id AS list_id,
    'home_page'::text AS owner_table,
    home_page.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.home_page
  WHERE (home_page.strip_list_id IS NOT NULL)
UNION ALL
 SELECT newcomer_guide.bg_list_id AS list_id,
    'newcomer_guide'::text AS owner_table,
    newcomer_guide.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.newcomer_guide
  WHERE (newcomer_guide.bg_list_id IS NOT NULL)
UNION ALL
 SELECT pastors.photo_list_id AS list_id,
    'pastors'::text AS owner_table,
    pastors.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.pastors
  WHERE (pastors.photo_list_id IS NOT NULL)
UNION ALL
 SELECT pastors.sign_list_id AS list_id,
    'pastors'::text AS owner_table,
    pastors.id AS owner_id,
    true AS is_public,
    NULL::public.department_slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.pastors
  WHERE (pastors.sign_list_id IS NOT NULL)
UNION ALL
 SELECT departments.photos_list_id AS list_id,
    'departments'::text AS owner_table,
    departments.id AS owner_id,
    true AS is_public,
    departments.slug AS department,
    NULL::uuid AS own_draft_by
   FROM public.departments
UNION ALL
 SELECT department_staff.photo_list_id AS list_id,
    'department_staff'::text AS owner_table,
    department_staff.id AS owner_id,
    true AS is_public,
    departments.slug AS department,
    NULL::uuid AS own_draft_by
   FROM (public.department_staff
     JOIN public.departments ON ((departments.id = department_staff.department_id)))
  WHERE (department_staff.photo_list_id IS NOT NULL);

CREATE VIEW "private"."orphan_file_lists" AS  SELECT id,
    menu_id,
    created_at
   FROM public.file_lists l
  WHERE ((created_at < (now() - '8 days'::interval)) AND (NOT (EXISTS ( SELECT 1
           FROM private.file_list_owners o
          WHERE (o.list_id = l.id)))));
