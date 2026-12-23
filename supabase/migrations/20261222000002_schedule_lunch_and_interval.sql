-- =====================================================================
-- clients-minisites: Migration 000002
-- Adiciona validação estrita para configuração de agenda do Admin:
--   - days: array de dias da semana (0=Dom .. 6=Sáb)
--   - start / end: horário HH:MM
--   - slot_min: separação entre horários (15, 30, 45 ou 60 min)
--   - lunch_enabled: ativa/desativa pausa de almoço
--   - lunch_start / lunch_end: horário de início e fim do almoço (HH:MM)
-- =====================================================================

-- Garante que todos os tenants existentes tenham as chaves de almoço e slot_min válido
update public.minisite_tenants
set working_hours_json = jsonb_build_object(
  'start', coalesce(working_hours_json ->> 'start', '09:00'),
  'end', coalesce(working_hours_json ->> 'end', '20:00'),
  'days', coalesce(working_hours_json -> 'days', '[1,2,3,4,5,6]'::jsonb),
  'slot_min', case
    when coalesce((working_hours_json ->> 'slot_min')::int, 30) in (15, 30, 45, 60)
      then (working_hours_json ->> 'slot_min')::int
    else 30
  end,
  'lunch_enabled', coalesce((working_hours_json ->> 'lunch_enabled')::boolean, true),
  'lunch_start', coalesce(working_hours_json ->> 'lunch_start', '12:00'),
  'lunch_end', coalesce(working_hours_json ->> 'lunch_end', '13:30')
)
where true;

alter table public.minisite_tenants
  alter column working_hours_json
  set default '{"start":"09:00","end":"20:00","days":[1,2,3,4,5,6],"slot_min":30,"lunch_enabled":true,"lunch_start":"12:00","lunch_end":"13:30"}'::jsonb;

alter table public.minisite_tenants
  drop constraint if exists chk_minisite_working_hours_slot_min;

alter table public.minisite_tenants
  add constraint chk_minisite_working_hours_slot_min check (
    jsonb_typeof(working_hours_json) = 'object'
    and coalesce((working_hours_json ->> 'slot_min')::int, 30) in (15, 30, 45, 60)
    and coalesce(working_hours_json ->> 'start', '09:00') ~ '^([01]\d|2[0-3]):[0-5]\d$'
    and coalesce(working_hours_json ->> 'end', '20:00') ~ '^([01]\d|2[0-3]):[0-5]\d$'
    and coalesce(working_hours_json ->> 'lunch_start', '12:00') ~ '^([01]\d|2[0-3]):[0-5]\d$'
    and coalesce(working_hours_json ->> 'lunch_end', '13:30') ~ '^([01]\d|2[0-3]):[0-5]\d$'
    and jsonb_typeof(coalesce(working_hours_json -> 'days', '[1,2,3,4,5,6]'::jsonb)) = 'array'
  );
