SET local check_function_bodies = off;

DROP TRIGGER "guard" ON "public"."categories";

DROP TRIGGER "guard" ON "public"."codes";

CREATE OR REPLACE FUNCTION private.audit_mentions (
  p_tables text[],
  p_fields text[],
  p_id     uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (
    select 1
      from public.audit_log a, unnest(p_fields) f
     where a.table_name = any (p_tables)
       and a.changes ? f
       and (a.changes ->> f = p_id::text or a.changes -> f @> to_jsonb(p_id::text))
  )
$function$;

CREATE OR REPLACE FUNCTION private.guard_categories()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if tg_op = 'DELETE' then
    if (select auth.uid()) is not null and private.in_use('categories', old.id) then
      raise exception '글이 쓴 적 있는 분류는 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
    return old;
  end if;
  if (select auth.uid()) is not null
     and (new.group_key is distinct from old.group_key or new.slug is distinct from old.slug) then
    raise exception '분류의 묶음 · 영문 이름은 바꿀 수 없습니다' using errcode = '42501';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.guard_codes()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  locked boolean;
begin
  if tg_op = 'DELETE' then
    if (select auth.uid()) is not null and private.in_use('codes', old.id) then
      raise exception '쓴 적 있는 코드는 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
    return old;
  end if;
  if (select auth.uid()) is null then
    return new;
  end if;
  select g.is_locked into locked from public.code_groups g where g.key = new.group_key;
  if tg_op = 'INSERT' then
    if locked then
      raise exception '프로그램이 쓰는 코드 묶음에는 코드를 더할 수 없습니다' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.group_key is distinct from old.group_key or new.code is distinct from old.code then
    raise exception '코드 값은 바꿀 수 없습니다' using errcode = '42501';
  end if;
  if locked and new.is_active is distinct from old.is_active then
    raise exception '프로그램이 쓰는 코드는 끌 수 없습니다' using errcode = '42501';
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.guard_groups()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if tg_op = 'DELETE' then
    if old.is_system then
      raise exception '시스템 그룹은 지울 수 없습니다' using errcode = '42501';
    end if;
    -- 화면(로그인한 세션)에서는 «전체 관리» 만, 한 번도 쓰이지 않은 그룹만(private.in_use)
    if (select auth.uid()) is not null then
      if not private.is_full_admin() then
        raise exception '그룹은 «전체 관리» 만 지웁니다' using errcode = '42501';
      end if;
      if private.in_use('groups', old.id) then
        raise exception '구성원이 있었던 그룹은 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
      end if;
    end if;
    return old;
  end if;
  if (select auth.uid()) is not null then
    if not private.is_full_admin() then
      raise exception '그룹은 «전체 관리» 만 만들고 고칩니다' using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and (new.key is not null or new.is_system) then
      raise exception '그룹 key 와 시스템 여부는 변경 파일로만 정합니다' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (new.key is distinct from old.key or new.is_system is distinct from old.is_system) then
      raise exception '그룹 key 와 시스템 여부는 변경 파일로만 정합니다' using errcode = '42501';
    end if;
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.guard_profiles_delete()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if (select auth.uid()) is not null then
    if old.id = (select auth.uid()) then
      raise exception '자기 계정은 지울 수 없습니다' using errcode = '42501';
    end if;
    if not public.can_manage_user(old.id) then
      raise exception '이 계정을 지울 권한이 없습니다' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
       where ug.user_id = old.id and g.is_system
    ) then
      raise exception '«전체 관리» 구성원은 지울 수 없습니다' using errcode = '42501';
    end if;
    if private.in_use('profiles', old.id) then
      raise exception '쓴 적 있는 계정은 지울 수 없습니다 — 끄기만 됩니다' using errcode = '23503';
    end if;
  end if;
  return old;
end
$function$;

CREATE OR REPLACE FUNCTION private.guard_user_groups()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  actor uuid := (select auth.uid());
  target_user uuid;
  target_group uuid;
begin
  -- 계정을 지우면(guard_profiles_delete 가 이미 판정했다) 그룹 소속이 함께 지워진다 — 그때는 사용자 정보가 먼저 사라져 아래 검사
  -- (내 부서 · 관리할 수 있는 사람)가 그 사람을 찾지 못한다. 외래 키 때문에 사용자 정보가 없는 소속은 함께 지워질 때뿐이다.
  if tg_op = 'DELETE' and not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;
  if tg_op = 'DELETE' then
    target_user := old.user_id;
    target_group := old.group_id;
  else
    target_user := new.user_id;
    target_group := new.group_id;
  end if;
  if actor is not null then
    -- «전체 관리» 소속은 화면(로그인한 세션)에서 아무도 — «전체 관리» 도 — 바꾸지 못한다. «전체 관리» 계정을 빼앗겨도 새 «전체 관리» 를
    -- 만들거나 다른 «전체 관리» 를 빼내지 못하게. 운영자가 대시보드 SQL 편집기(사람 없는 변경)로만 바꾼다(deploy-and-env.md).
    if exists (select 1 from public.groups g where g.id = target_group and g.is_system) then
      raise exception '«전체 관리» 소속은 화면에서 바꿀 수 없습니다' using errcode = '42501';
    end if;
    if target_user = actor then
      raise exception '자기 그룹은 바꿀 수 없습니다' using errcode = '42501';
    end if;
    if not private.is_full_admin() then
      -- 권한 올리기 방지 ②: 그룹에 넣는 것도 권한을 주는 것이다 — 내가 속한 그룹(내가 가진 권한)에만. 빼는 것도 내 그룹에서만.
      if not private.is_my_group(target_group) then
        raise exception '내가 속한 그룹에만 넣고 뺄 수 있습니다' using errcode = '42501';
      end if;
      -- 권한 올리기 방지 ③: 부서 범위가 있으면 내 부서의 사용자만(넣기 · 빼기 모두). 새 계정은 만들 때 부서가 정해진다(createUser).
      if not private.in_my_department(target_user) then
        raise exception '내 담당 부서의 사용자만 바꿀 수 있습니다' using errcode = '42501';
      end if;
      -- 권한 올리기 방지 ②: 대상이 남의 그룹에도 속하면(관리할 수 없는 사람) 내 그룹이라도 넣고 빼지 못한다 — 빼면 그 사람의
      -- 권한을 깎고, 넣으면 내가 관리하지 못하는 계정의 권한을 바꾼다. BEFORE 트리거라 이 줄은 아직 반영되지 않았다 — 바꾸기 전
      -- 소속으로 본다(넣기: 아직 없음 · 빼기: 아직 있음 — 둘 다 내 그룹이라 관리할 수 있는 사람은 그대로 관리할 수 있다).
      -- 그룹 없는 새 계정(createUser)은 관리할 수 있고, save_user 는 사용자 정보를 먼저 고친 뒤 한 줄씩 넣고 빼므로
      -- 줄마다 대상의 그룹은 여전히 모두 내 그룹이다.
      if not public.can_manage_user(target_user) then
        raise exception '내가 속하지 않은 그룹의 사용자는 «전체 관리» 만 바꿉니다' using errcode = '42501';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION private.in_use (
  p_table text,
  p_id    uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  col record;
  hit boolean;
begin
  case p_table
    -- 그룹: 시스템 그룹 · key 가 있는 그룹(reference.sql), 구성원이 있거나 있었던 그룹(사람의 이력에 남는다). 권한 표만 고친 그룹은 쓰이지 않은 것.
    when 'groups' then
      return exists (select 1 from public.groups g where g.id = p_id and (g.is_system or g.key is not null))
        or exists (select 1 from public.user_groups ug where ug.group_id = p_id)
        or exists (
          select 1 from public.audit_log a
           where a.table_name = 'user_groups' and a.changes ->> 'group_id' = p_id::text
        );
    -- 사용자: «전체 관리» 구성원(소속은 화면에서 바꾸지 못한다), 무엇이든 바꾼 적이 있으면(이력의 «누가»), 어느 표의 *_by 칸에든
    -- 있으면(값을 바꾸지 않고 저장하면 이력은 남지 않아도 updated_by 는 남는다 · 파일 묶음 · 새가족 처리). 남이 그 사람을 만들고
    -- 그룹에 넣은 것은 그 사람이 쓴 것이 아니다.
    when 'profiles' then
      if exists (
        select 1 from public.user_groups ug join public.groups g on g.id = ug.group_id
         where ug.user_id = p_id and g.is_system
      ) or exists (select 1 from public.audit_log a where a.actor_id = p_id) then
        return true;
      end if;
      for col in
        select c.relname as table_name, a.attname as column_name
          from pg_catalog.pg_attribute a
          join pg_catalog.pg_class c on c.oid = a.attrelid
          join pg_catalog.pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and not a.attisdropped
           and a.atttypid = 'uuid'::pg_catalog.regtype
           and a.attname in ('created_by', 'updated_by', 'deleted_by', 'handled_by')
      loop
        execute format('select exists (select 1 from public.%I where %I = $1)', col.table_name, col.column_name)
          into hit using p_id;
        if hit then
          return true;
        end if;
      end loop;
      return false;
    -- 분류: 만든 사람 없음(reference.sql), 글이 가리키거나(휴지통 포함 — 외래 키) 가리킨 적이 있으면
    when 'categories' then
      return exists (select 1 from public.categories c where c.id = p_id and c.created_by is null)
        or exists (select 1 from public.news_videos n where n.category_id = p_id)
        or exists (select 1 from public.albums n where n.category_id = p_id)
        or exists (select 1 from public.resources n where n.series_id = p_id)
        or private.audit_mentions(
          array['news_videos', 'albums', 'resources'], array['category_id', 'series_id'], p_id
        );
    -- 코드: 만든 사람 없음 · 잠긴 묶음(enum 과 짝), 담당자 직분이 가리키거나 가리킨 적이 있으면
    when 'codes' then
      return exists (
          select 1 from public.codes c join public.code_groups g on g.key = c.group_key
           where c.id = p_id and (c.created_by is null or g.is_locked)
        )
        or exists (select 1 from public.department_staff s where s.role_id = p_id)
        or private.audit_mentions(array['department_staff'], array['role_id'], p_id);
    else
      return true;
  end case;
end
$function$;

CREATE OR REPLACE FUNCTION public.deletable (
  p_table text,
  p_ids   uuid[]
)
  RETURNS uuid[]
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  found uuid[] := '{}';
  x uuid;
  -- 권한부터 — 없으면 무거운 판정(in_use 는 이력 · 글 표를 훑는다)을 하지 않는다. 한 번에 500개까지(한 화면의 줄)
  allowed boolean := case p_table
    when 'groups' then private.has_permission('groups', 'DELETE') and private.is_full_admin()
    when 'profiles' then private.has_permission('users', 'DELETE')
    when 'categories' then private.has_permission('categories', 'DELETE')
    when 'codes' then private.has_permission('codes', 'DELETE')
    else false
  end;
begin
  if not allowed then
    return found;
  end if;
  foreach x in array coalesce(p_ids[1:500], '{}') loop
    if (p_table <> 'profiles' or public.can_manage_user(x)) and not private.in_use(p_table, x) then
      found := found || x;
    end if;
  end loop;
  return found;
end
$function$;

REVOKE ALL ON FUNCTION "public"."deletable"(text, uuid[]) FROM PUBLIC, "anon";

CREATE TRIGGER guard
  BEFORE DELETE OR UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_categories();

CREATE TRIGGER guard
  BEFORE INSERT OR DELETE OR UPDATE ON public.codes
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_codes();

CREATE TRIGGER guard_delete
  BEFORE DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_profiles_delete();

CREATE POLICY "categories_delete" ON "public"."categories"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('categories'::text, 'DELETE'::public.permission_action) AS has_permission));

CREATE POLICY "codes_delete" ON "public"."codes"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('codes'::text, 'DELETE'::public.permission_action) AS has_permission));

CREATE POLICY "groups_delete" ON "public"."groups"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('groups'::text, 'DELETE'::public.permission_action) AS has_permission));

CREATE POLICY "profiles_delete" ON "public"."profiles"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_permission('users'::text, 'DELETE'::public.permission_action) AS has_permission));

REVOKE ALL ON FUNCTION "private"."audit_mentions"(text[], text[], uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."guard_profiles_delete"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."in_use"(text, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."in_use"(text, uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION "public"."deletable"(text, uuid[]) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."deletable"(text, uuid[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."deletable"(text, uuid[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."deletable"(text, uuid[]) TO "service_role";

REVOKE ALL ON TABLE "public"."categories" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."categories" TO "authenticated";

REVOKE ALL ON TABLE "public"."codes" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."codes" TO "authenticated";

REVOKE ALL ON TABLE "public"."groups" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."groups" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

GRANT DELETE, SELECT, UPDATE ON TABLE "public"."profiles" TO "authenticated";
