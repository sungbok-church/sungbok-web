SET local check_function_bodies = off;

DROP FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb);

CREATE TABLE "public"."worship_services" (
  "department" public.department_slug,
  "sort"       integer                NOT NULL,
  "id"         uuid                   NOT NULL DEFAULT private.uuid_v7(),
  CONSTRAINT "worship_services_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."worship_services"
  ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."worship_day" AS ENUM (
  'SUNDAY',
  'DAWN',
  'WEDNESDAY',
  'FRIDAY'
);

ALTER TABLE "public"."worship_services"
  ADD COLUMN "day" public.worship_day NOT NULL;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "name" text NOT NULL;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "starts_at" time WITHOUT time zone NOT NULL;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "place" text NOT NULL;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "note" text;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."worship_services"
  ADD COLUMN "created_by" uuid;

ALTER TABLE "public"."worship_services"
  ADD COLUMN "updated_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."worship_services"
  ADD COLUMN "updated_by" uuid;

CREATE OR REPLACE FUNCTION private.can_edit_worship (
  p_department public.department_slug
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select (private.has_permission('worship', 'UPDATE')
          or (p_department is not null and private.has_permission('departments', 'UPDATE')))
     and (public.my_department_limit() is null or public.my_department_limit() = p_department)
$function$;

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

CREATE OR REPLACE FUNCTION private.replace_worship (
  p_department public.department_slug,
  p_rows       jsonb
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  delete from public.worship_services w
   where w.department is not distinct from p_department
     and w.id not in (
       select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p_rows, '[]')) e where e ->> 'id' is not null
     );
  update public.worship_services w
     set sort = x.ord, day = (x.e ->> 'day')::public.worship_day, name = btrim(x.e ->> 'name'),
         starts_at = (x.e ->> 'starts_at')::time, place = btrim(x.e ->> 'place'), note = nullif(btrim(x.e ->> 'note'), '')
    from jsonb_array_elements(coalesce(p_rows, '[]')) with ordinality as x (e, ord)
   where w.department is not distinct from p_department and w.id = (x.e ->> 'id')::uuid
     and (w.sort, w.day, w.name, w.starts_at, w.place, w.note) is distinct from
         (x.ord::integer, (x.e ->> 'day')::public.worship_day, btrim(x.e ->> 'name'), (x.e ->> 'starts_at')::time,
          btrim(x.e ->> 'place'), nullif(btrim(x.e ->> 'note'), ''));
  insert into public.worship_services (department, sort, day, name, starts_at, place, note)
  select p_department, x.ord, (x.e ->> 'day')::public.worship_day, btrim(x.e ->> 'name'), (x.e ->> 'starts_at')::time,
         btrim(x.e ->> 'place'), nullif(btrim(x.e ->> 'note'), '')
    from jsonb_array_elements(coalesce(p_rows, '[]')) with ordinality as x (e, ord)
   where x.e ->> 'id' is null;
end
$function$;

CREATE OR REPLACE FUNCTION private.worship_changed (
  p_department public.department_slug,
  p_seen       jsonb
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  changed boolean;
begin
  perform pg_advisory_xact_lock(hashtext('worship_services:' || coalesce(p_department::text, '')));
  with cur as (
    select w.id, w.updated_at from public.worship_services w where w.department is not distinct from p_department
  ), seen as (
    select (e ->> 'id')::uuid as id, (e ->> 'updated_at')::timestamptz as updated_at
      from jsonb_array_elements(coalesce(p_seen, '[]')) e
  )
  select exists (select * from cur except select * from seen)
      or exists (select * from seen except select * from cur)
    into changed;
  return changed;
end
$function$;

CREATE OR REPLACE FUNCTION public.save_department (
  p_slug           public.department_slug,
  p_updated_at     timestamp with time zone,
  p_ages           text,
  p_tagline        text,
  p_intro          text,
  p_extra          text,
  p_photos_list_id uuid,
  p_staff          jsonb,
  p_worship        jsonb                    DEFAULT NULL::jsonb,
  p_worship_seen   jsonb                    DEFAULT NULL::jsonb
)
  RETURNS timestamp WITH time zone
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  dept uuid;
  saved timestamptz;
begin
  -- 예배 시간표 줄도 함께(p_worship 가 null 이면 그대로). 화면을 연 뒤 «예배 시간표» 화면에서 바뀌었으면 아무것도 바꾸지 않는다
  if p_worship is not null and private.worship_changed(p_slug, p_worship_seen) then
    return null;
  end if;
  update public.departments
     set ages = p_ages, tagline = p_tagline, intro = p_intro, extra = nullif(btrim(p_extra), ''),
         photos_list_id = p_photos_list_id
   where slug = p_slug and updated_at = p_updated_at
  returning id, updated_at into dept, saved;
  if saved is null then
    return null;
  end if;
  delete from public.department_staff s
   where s.department_id = dept
     and s.id not in (
       select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p_staff, '[]')) e where e ->> 'id' is not null
     );
  update public.department_staff s
     set sort = x.ord, name = x.e ->> 'name', role_id = (x.e ->> 'role_id')::uuid,
         greeting = nullif(btrim(x.e ->> 'greeting'), ''), photo_list_id = (x.e ->> 'photo_list_id')::uuid
    from jsonb_array_elements(coalesce(p_staff, '[]')) with ordinality as x (e, ord)
   where s.department_id = dept and s.id = (x.e ->> 'id')::uuid;
  insert into public.department_staff (department_id, sort, name, role_id, greeting, photo_list_id)
  select dept, x.ord, x.e ->> 'name', (x.e ->> 'role_id')::uuid, nullif(btrim(x.e ->> 'greeting'), ''),
         (x.e ->> 'photo_list_id')::uuid
    from jsonb_array_elements(coalesce(p_staff, '[]')) with ordinality as x (e, ord)
   where x.e ->> 'id' is null;
  if p_worship is not null then
    perform private.replace_worship(p_slug, p_worship);
  end if;
  return saved;
end
$function$;

REVOKE ALL ON FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb, jsonb, jsonb) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.save_worship (
  p_seen       jsonb,
  p_rows       jsonb,
  p_department public.department_slug DEFAULT NULL::public.department_slug
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if private.worship_changed(p_department, p_seen) then
    return false;
  end if;
  perform private.replace_worship(p_department, p_rows);
  return true;
end
$function$;

REVOKE ALL ON FUNCTION "public"."save_worship"(jsonb, jsonb, public.department_slug) FROM PUBLIC, "anon";

ALTER TABLE "public"."worship_services"
  ADD CONSTRAINT "worship_services_name_check" CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 30)));

ALTER TABLE "public"."worship_services"
  ADD CONSTRAINT "worship_services_note_check" CHECK ((char_length(note) <= 30));

ALTER TABLE "public"."worship_services"
  ADD CONSTRAINT "worship_services_place_check" CHECK (((char_length(btrim(place)) >= 1) AND (char_length(btrim(place)) <= 50)));

CREATE INDEX worship_services_department_idx ON public.worship_services USING btree (department, sort);

CREATE TRIGGER audit
  AFTER INSERT OR DELETE OR UPDATE ON public.worship_services
  FOR EACH ROW
  EXECUTE FUNCTION private.audit_row();

CREATE TRIGGER stamp
  BEFORE INSERT OR UPDATE ON public.worship_services
  FOR EACH ROW
  EXECUTE FUNCTION private.stamp();

CREATE POLICY "worship_services_delete" ON "public"."worship_services"
  FOR DELETE
  TO "authenticated"
  USING (private.can_edit_worship(department));

CREATE POLICY "worship_services_insert" ON "public"."worship_services"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (private.can_edit_worship(department));

CREATE POLICY "worship_services_select" ON "public"."worship_services"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "worship_services_update" ON "public"."worship_services"
  FOR UPDATE
  TO "authenticated"
  USING (private.can_edit_worship(department))
  WITH CHECK (private.can_edit_worship(department));

REVOKE ALL ON FUNCTION "private"."can_edit_worship"(public.department_slug) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."can_edit_worship"(public.department_slug) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."replace_worship"(public.department_slug, jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."replace_worship"(public.department_slug, jsonb) TO "authenticated";

REVOKE ALL ON FUNCTION "private"."worship_changed"(public.department_slug, jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."worship_changed"(public.department_slug, jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb, jsonb, jsonb) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb, jsonb, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb, jsonb, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_department"(public.department_slug, timestamp WITH time zone, text, text, text, text, uuid, jsonb, jsonb, jsonb) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."save_worship"(jsonb, jsonb, public.department_slug) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_worship"(jsonb, jsonb, public.department_slug) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_worship"(jsonb, jsonb, public.department_slug) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_worship"(jsonb, jsonb, public.department_slug) TO "service_role";

REVOKE ALL ON TABLE "public"."worship_services" FROM "anon";

GRANT SELECT ON TABLE "public"."worship_services" TO "anon";

REVOKE ALL ON TABLE "public"."worship_services" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."worship_services" TO "authenticated";

REVOKE ALL ON TABLE "public"."worship_services" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."worship_services" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."worship_services" TO "service_role";
