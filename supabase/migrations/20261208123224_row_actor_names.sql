SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.row_actor_names (
  p_table text,
  p_key   text DEFAULT NULL::text
)
  RETURNS TABLE (
    id   uuid,
    name text
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  menu text;
  key_col text;
  cols text := 'created_by, updated_by';
  ids uuid[];
begin
  menu := case p_table
    when 'bulletins'       then 'bulletin'
    when 'albums'          then 'album'
    when 'resources'       then 'resources'
    when 'home_hero'       then 'home-hero'
    when 'groups'          then 'groups'
    when 'profiles'        then 'users'
    when 'newcomers'       then 'newcomers'
    when 'departments'     then 'departments'
    when 'pastors'         then 'pastors'
    when 'site_brand'      then 'brand'
    when 'home_page'       then 'home'
    when 'newcomer_guide'  then 'newcomer-guide'
    when 'church_location' then 'location'
    when 'staff_page'      then 'staff'
    when 'training_page'   then 'training'
  end;
  key_col := case
    when p_table in ('site_brand', 'home_page', 'newcomer_guide', 'church_location', 'staff_page', 'training_page') then null
    when p_table = 'departments' then 'slug'
    when p_table = 'pastors' then 'role'
    else 'id'
  end;
  -- 대소문자 모두(주소에 대문자 id 가 와도 화면은 그 글을 그린다 — 이름만 빠지지 않게)
  if key_col = 'id' and (p_key is null
      or p_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    return;
  end if;
  -- 주일광고 · 성복의 뜰은 그 글의 feed 로 메뉴를 고른다
  if p_table = 'news_videos' and key_col = 'id' then
    select private.news_menu(v.feed) into menu from public.news_videos v where v.id = p_key::uuid;
  end if;
  if menu is null
     or not private.has_permission(menu, 'READ')
     or not exists (select 1 from public.my_permissions() mp where mp.action = 'HISTORY') then
    return;
  end if;
  -- 새가족은 등록한 사람이 없다(방문자가 넣는다) — 처리한 사람
  if p_table = 'newcomers' then
    cols := 'handled_by, updated_by';
  end if;
  execute format(
    'select array[%s]::uuid[] from public.%I %s limit 1',
    cols, p_table,
    case
      when key_col is null then ''
      -- 글 id 는 uuid 로 비교한다(기본 키 인덱스 — 글자로 바꿔 비교하면 표 전체를 훑는다). 모양은 위에서 봤다
      when key_col = 'id' then 'where id = $1::uuid'
      else format('where %I::text = $1', key_col)
    end
  ) into ids using p_key;
  return query select p.id, p.name from public.profiles p where p.id = any (ids);
end
$function$;

REVOKE ALL ON FUNCTION "public"."row_actor_names"(text, text) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION "public"."row_actor_names"(text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."row_actor_names"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."row_actor_names"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."row_actor_names"(text, text) TO "service_role";
