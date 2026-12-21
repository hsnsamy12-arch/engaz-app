-- Persistent commission agreements and append-only payment ledger.
-- Apply only after confirming the existing service_requests schema and current_user_role().

begin;

create table if not exists public.service_commission_agreements (
  id uuid primary key default gen_random_uuid(),
  service_request_id uuid not null unique
    references public.service_requests(id) on delete restrict,
  provider_name text not null check (length(btrim(provider_name)) > 0),
  calculation_type text not null
    check (calculation_type in ('نسبة مئوية', 'مبلغ ثابت', 'رسوم خدمة')),
  service_value numeric(14,2) not null default 0 check (service_value >= 0),
  rate numeric(7,4) not null default 0 check (rate >= 0 and rate <= 100),
  amount numeric(14,2) not null check (amount > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (
    (calculation_type = 'نسبة مئوية' and service_value > 0 and rate > 0)
    or
    (calculation_type <> 'نسبة مئوية' and service_value = 0 and rate = 0)
  )
);

create table if not exists public.service_commission_payments (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null
    references public.service_commission_agreements(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  evidence text not null check (length(btrim(evidence)) > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists service_commission_payments_agreement_idx
  on public.service_commission_payments(agreement_id, created_at);

alter table public.service_commission_agreements enable row level security;
alter table public.service_commission_payments enable row level security;

grant select, insert, update on public.service_commission_agreements to authenticated;
grant select, insert on public.service_commission_payments to authenticated;
revoke delete, truncate on public.service_commission_agreements from anon, authenticated;
revoke update, delete, truncate on public.service_commission_payments from anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_commission_agreements' and policyname='commission_agreements_admin_read') then
    create policy commission_agreements_admin_read on public.service_commission_agreements
      for select to authenticated
      using (public.current_user_role() in ('admin','deputy_admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_commission_agreements' and policyname='commission_agreements_admin_insert') then
    create policy commission_agreements_admin_insert on public.service_commission_agreements
      for insert to authenticated
      with check (
        public.current_user_role() in ('admin','deputy_admin')
        and created_by = auth.uid()
      );
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_commission_agreements' and policyname='commission_agreements_admin_update') then
    create policy commission_agreements_admin_update on public.service_commission_agreements
      for update to authenticated
      using (public.current_user_role() in ('admin','deputy_admin'))
      with check (public.current_user_role() in ('admin','deputy_admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_commission_payments' and policyname='commission_payments_admin_read') then
    create policy commission_payments_admin_read on public.service_commission_payments
      for select to authenticated
      using (public.current_user_role() in ('admin','deputy_admin'));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='service_commission_payments' and policyname='commission_payments_admin_insert') then
    create policy commission_payments_admin_insert on public.service_commission_payments
      for insert to authenticated
      with check (
        public.current_user_role() in ('admin','deputy_admin')
        and created_by = auth.uid()
      );
  end if;
end
$$;

create or replace function public.guard_commission_agreement_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.service_commission_payments p
    where p.agreement_id = old.id
  ) then
    raise exception 'لا يمكن تعديل اتفاق العمولة بعد تسجيل أول دفعة.';
  end if;
  return new;
end;
$$;

drop trigger if exists service_commission_agreement_lock_after_payment
  on public.service_commission_agreements;
create trigger service_commission_agreement_lock_after_payment
before update on public.service_commission_agreements
for each row execute function public.guard_commission_agreement_update();

create or replace function public.guard_commission_payment_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  agreement_amount numeric(14,2);
  already_collected numeric(14,2);
begin
  select a.amount into agreement_amount
  from public.service_commission_agreements a
  where a.id = new.agreement_id
  for update;

  if agreement_amount is null then
    raise exception 'اتفاق العمولة غير موجود.';
  end if;

  select coalesce(sum(p.amount), 0) into already_collected
  from public.service_commission_payments p
  where p.agreement_id = new.agreement_id;

  if already_collected + new.amount > agreement_amount then
    raise exception 'إجمالي الدفعات يتجاوز قيمة اتفاق العمولة.';
  end if;

  return new;
end;
$$;

drop trigger if exists service_commission_payment_total_guard
  on public.service_commission_payments;
create trigger service_commission_payment_total_guard
before insert on public.service_commission_payments
for each row execute function public.guard_commission_payment_total();

commit;
