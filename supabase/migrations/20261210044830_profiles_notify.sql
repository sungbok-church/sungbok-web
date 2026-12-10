SET local check_function_bodies = off;

DROP FUNCTION "public"."newcomer_notify_emails"();

DROP FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[]);

ALTER TABLE "public"."profiles"
  ADD COLUMN "notify_email" text;

CREATE TYPE "public"."notification_kind" AS ENUM (
  'NEWCOMER'
);

ALTER TABLE "public"."profiles"
  ADD COLUMN "notify_kinds" public.notification_kind[] NOT NULL DEFAULT '{}'::public.notification_kind[];

CREATE OR REPLACE FUNCTION public.notify_emails (
  p_kind public.notification_kind
)
  RETURNS SETOF text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select distinct coalesce(p.notify_email, p.email)
    from public.profiles p
   where p.is_active
     and p_kind = any (p.notify_kinds)
     and coalesce(p.notify_email, p.email) <> ''
     and private.user_has_permission(
           p.id,
           case p_kind when 'NEWCOMER' then 'newcomers' end,
           'READ')
$function$;

REVOKE ALL ON FUNCTION "public"."notify_emails"(public.notification_kind) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.save_user (
  p_id             uuid,
  p_updated_at     timestamp with time zone,
  p_name           text,
  p_department     public.department_slug,
  p_is_active      boolean,
  p_group_ids      uuid[],
  p_seen_group_ids uuid[],
  p_notify_email   text,
  p_notify_kinds   public.notification_kind[]
)
  RETURNS timestamp WITH time zone
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  saved timestamptz;
begin
  -- 같은 사람을 동시에 저장하면 차례로(앞 저장이 끝난 뒤 판을 다시 본다)
  perform 1 from public.profiles where id = p_id for update;
  if (select coalesce(array_agg(ug.group_id order by ug.group_id), '{}')
        from public.user_groups ug where ug.user_id = p_id)
     is distinct from
     (select coalesce(array_agg(distinct g order by g), '{}') from unnest(p_seen_group_ids) g) then
    return null;
  end if;
  update public.profiles
     set name = p_name, department = p_department, is_active = p_is_active,
         notify_email = p_notify_email,
         notify_kinds = array(select distinct k from unnest(coalesce(p_notify_kinds, '{}')) k order by k)
   where id = p_id and updated_at = p_updated_at
  returning updated_at into saved;
  if saved is null then
    return null;
  end if;
  -- «전체 관리» 소속은 목록에 없어도 지우지 않는다(화면에서 바꾸지 않는다 — 넣으려 하면 guard_user_groups 가 막는다)
  delete from public.user_groups ug
   where ug.user_id = p_id and ug.group_id <> all (coalesce(p_group_ids, '{}'))
     and not exists (select 1 from public.groups g where g.id = ug.group_id and g.is_system);
  insert into public.user_groups (user_id, group_id)
  select distinct p_id, g
    from unnest(coalesce(p_group_ids, '{}')) g
   where not exists (select 1 from public.user_groups ug where ug.user_id = p_id and ug.group_id = g);
  return saved;
end
$function$;

REVOKE ALL
  ON FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[])
  FROM PUBLIC, "anon";

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_notify_email_check" CHECK (((notify_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text) AND (char_length(notify_email) <= 100)));

REVOKE ALL ON FUNCTION "public"."notify_emails"(public.notification_kind) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_emails"(public.notification_kind) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_emails"(public.notification_kind) TO "service_role";

GRANT EXECUTE
  ON FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[])
  TO "authenticated";

REVOKE ALL ON FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[]) FROM "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[])
  TO "postgres";

GRANT EXECUTE
  ON FUNCTION "public"."save_user"(uuid, timestamp WITH time zone, text, public.department_slug, boolean, uuid[], uuid[], text, public.notification_kind[])
  TO "service_role";
