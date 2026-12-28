-- Allow administrators to amend an existing commission agreement only before its first payment.
-- Payment insertion locks the same agreement row, preventing a race with this update.
begin;

create or replace function public.engaz_update_commission_agreement(
  p_agreement_id uuid,
  p_provider_name text,
  p_calculation_type text,
  p_service_value numeric,
  p_rate numeric,
  p_amount numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_id uuid;
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;

  if p_provider_name is null or length(btrim(p_provider_name)) = 0
     or p_calculation_type not in ('نسبة مئوية', 'مبلغ ثابت', 'رسوم خدمة')
     or p_amount is null or p_amount <= 0
     or p_service_value is null or p_service_value < 0
     or p_rate is null or p_rate < 0 or p_rate > 100 then
    raise exception 'Invalid commission agreement details';
  end if;

  if p_calculation_type = 'نسبة مئوية' then
    if p_service_value <= 0 or p_rate <= 0
       or p_amount <> round(p_service_value * p_rate / 100, 0) then
      raise exception 'Invalid percentage commission calculation';
    end if;
  elsif p_service_value <> 0 or p_rate <> 0 then
    raise exception 'Fixed commission agreements cannot include percentage fields';
  end if;

  select id into v_existing_id
  from public.service_commission_agreements
  where id = p_agreement_id
  for update;

  if v_existing_id is null then
    raise exception 'Commission agreement not found';
  end if;

  if exists (
    select 1 from public.service_commission_payments
    where agreement_id = p_agreement_id
  ) then
    raise exception 'لا يمكن تعديل اتفاق العمولة بعد تسجيل أول دفعة.';
  end if;

  update public.service_commission_agreements
     set provider_name = btrim(p_provider_name),
         calculation_type = p_calculation_type,
         service_value = case when p_calculation_type = 'نسبة مئوية' then p_service_value else 0 end,
         rate = case when p_calculation_type = 'نسبة مئوية' then p_rate else 0 end,
         amount = p_amount
   where id = p_agreement_id;
end;
$$;

revoke all on function public.engaz_update_commission_agreement(uuid, text, text, numeric, numeric, numeric) from public, anon;
grant execute on function public.engaz_update_commission_agreement(uuid, text, text, numeric, numeric, numeric) to authenticated;

commit;
