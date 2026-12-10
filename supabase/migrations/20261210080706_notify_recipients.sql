SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.notification_menu (
  p_kind public.notification_kind
)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  select case p_kind when 'NEWCOMER' then 'newcomers' end
$function$;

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
     and private.user_has_permission(p.id, private.notification_menu(p_kind), 'READ')
$function$;

CREATE OR REPLACE FUNCTION public.notify_recipients (
  p_kind public.notification_kind
)
  RETURNS TABLE (
    id           uuid,
    name         text,
    email        text,
    notify_email text,
    receives     boolean,
    editable     boolean
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  if not private.has_permission('users', 'READ') then
    raise exception '사용자 조회 권한이 없습니다' using errcode = '42501';
  end if;
  return query
    select p.id, p.name, p.email, p.notify_email,
           coalesce(p.notify_email, p.email) <> ''
             and private.user_has_permission(p.id, private.notification_menu(p_kind), 'READ'),
           private.has_permission('users', 'UPDATE')
             and (p.id = (select auth.uid()) or public.can_manage_user(p.id))
      from public.profiles p
     where p.is_active and p_kind = any (p.notify_kinds)
     -- 받는 사람 먼저, 켰지만 권한이 없어 받지 않는 사람은 아래로
     order by 5 desc, p.name, p.email;
end
$function$;

REVOKE ALL ON FUNCTION "public"."notify_recipients"(public.notification_kind) FROM PUBLIC, "anon";

REVOKE ALL ON FUNCTION "private"."notification_menu"(public.notification_kind) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."notify_recipients"(public.notification_kind) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."notify_recipients"(public.notification_kind) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_recipients"(public.notification_kind) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."notify_recipients"(public.notification_kind) TO "service_role";
