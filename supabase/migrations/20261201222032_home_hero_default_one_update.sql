SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.set_home_hero_default (
  p_id uuid
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  prev public.home_hero;
begin
  if not private.has_permission('home-hero', 'UPDATE') then
    raise exception '권한이 없습니다' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('home_hero_default'));
  if not exists (select 1 from public.home_hero where id = p_id) then
    return false;
  end if;
  select * into prev from public.home_hero where is_default and id <> p_id;
  update public.home_hero set is_default = false where is_default and id <> p_id;
  update public.home_hero
     set is_default = true, show_from = null, show_until = null,
         youth_video_id      = case when prev.id is null then youth_video_id else prev.youth_video_id end,
         youth_eyebrow       = case when prev.id is null then youth_eyebrow else prev.youth_eyebrow end,
         youth_title         = case when prev.id is null then youth_title else prev.youth_title end,
         youth_channel_label = case when prev.id is null then youth_channel_label else prev.youth_channel_label end,
         youth_channel_href  = case when prev.id is null then youth_channel_href else prev.youth_channel_href end
   where id = p_id;
  return true;
end
$function$;
