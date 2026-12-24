-- ENGAZ receiving accounts and customer transfer notifications.
-- REVIEW ONLY: do not apply to the live Supabase project without owner approval.
-- Account numbers are visible only to authenticated customers (active accounts)
-- and authenticated admin/deputy-admin users (all accounts).

begin;

create table if not exists public.engaz_payment_accounts (
  id uuid primary key default gen_random_uuid(),
  bank_name text not null check (length(trim(bank_name)) between 2 and 120),
  account_holder text not null check (length(trim(account_holder)) between 2 and 160),
  account_number text not null check (length(trim(account_number)) between 4 and 64),
  branch_name text,
  currency text not null default 'SDG' check (currency = 'SDG'),
  is_active boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists engaz_payment_accounts_active_idx
  on public.engaz_payment_accounts (is_active, created_at desc);

alter table public.engaz_payment_accounts enable row level security;
revoke all on public.engaz_payment_accounts from anon, authenticated;
grant select on public.engaz_payment_accounts to authenticated;

drop policy if exists engaz_payment_accounts_read_authorized on public.engaz_payment_accounts;
create policy engaz_payment_accounts_read_authorized
on public.engaz_payment_accounts for select to authenticated
using (
  (select public.current_user_role()) in ('admin', 'deputy_admin')
  or (
    (select public.current_user_role()) = 'customer'
    and is_active = true
  )
);

create or replace function public.engaz_add_payment_account(
  p_bank_name text,
  p_account_holder text,
  p_account_number text,
  p_branch_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;
  if p_bank_name is null or length(trim(p_bank_name)) not between 2 and 120
     or p_account_holder is null or length(trim(p_account_holder)) not between 2 and 160
     or p_account_number is null or length(trim(p_account_number)) not between 4 and 64 then
    raise exception 'Invalid payment account details';
  end if;

  insert into public.engaz_payment_accounts
    (bank_name, account_holder, account_number, branch_name, created_by)
  values
    (trim(p_bank_name), trim(p_account_holder), trim(p_account_number),
     nullif(trim(coalesce(p_branch_name, '')), ''), auth.uid())
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.engaz_set_payment_account_active(
  p_account_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;
  update public.engaz_payment_accounts
     set is_active = p_is_active, updated_at = now()
   where id = p_account_id;
  if not found then raise exception 'Payment account not found'; end if;
end;
$$;

revoke all on function public.engaz_add_payment_account(text, text, text, text) from public, anon;
revoke all on function public.engaz_set_payment_account_active(uuid, boolean) from public, anon;
grant execute on function public.engaz_add_payment_account(text, text, text, text) to authenticated;
grant execute on function public.engaz_set_payment_account_active(uuid, boolean) to authenticated;

create table if not exists public.engaz_payment_submissions (
  id uuid primary key default gen_random_uuid(),
  payment_account_id uuid not null references public.engaz_payment_accounts(id) on delete restrict,
  customer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  sender_name text not null check (length(trim(sender_name)) between 2 and 160),
  amount numeric(12,2) not null check (amount > 0),
  transfer_reference text not null check (length(trim(transfer_reference)) between 3 and 120),
  customer_note text,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint engaz_payment_review_fields check (
    (status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (status in ('verified', 'rejected') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index if not exists engaz_payment_submissions_customer_idx
  on public.engaz_payment_submissions (customer_id, created_at desc);
create index if not exists engaz_payment_submissions_status_idx
  on public.engaz_payment_submissions (status, created_at asc);

alter table public.engaz_payment_submissions enable row level security;
revoke all on public.engaz_payment_submissions from anon, authenticated;
grant select on public.engaz_payment_submissions to authenticated;
grant insert (payment_account_id, sender_name, amount, transfer_reference, customer_note)
  on public.engaz_payment_submissions to authenticated;

drop policy if exists engaz_payment_submissions_read_own_or_admin on public.engaz_payment_submissions;
create policy engaz_payment_submissions_read_own_or_admin
on public.engaz_payment_submissions for select to authenticated
using (
  customer_id = auth.uid()
  or (select public.current_user_role()) in ('admin', 'deputy_admin')
);

drop policy if exists engaz_payment_submissions_insert_customer on public.engaz_payment_submissions;
create policy engaz_payment_submissions_insert_customer
on public.engaz_payment_submissions for insert to authenticated
with check (
  auth.uid() is not null
  and customer_id = auth.uid()
  and (select public.current_user_role()) = 'customer'
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and exists (
    select 1 from public.engaz_payment_accounts a
    where a.id = payment_account_id and a.is_active = true
  )
);

create or replace function public.engaz_review_payment_submission(
  p_submission_id uuid,
  p_decision text,
  p_admin_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or (select public.current_user_role()) not in ('admin', 'deputy_admin') then
    raise exception 'Not authorized';
  end if;
  if p_decision not in ('verified', 'rejected') then
    raise exception 'Invalid payment decision';
  end if;
  update public.engaz_payment_submissions
     set status = p_decision,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
         updated_at = now()
   where id = p_submission_id and status = 'pending';
  if not found then
    raise exception 'Payment submission not found or already reviewed';
  end if;
end;
$$;

revoke all on function public.engaz_review_payment_submission(uuid, text, text) from public, anon;
grant execute on function public.engaz_review_payment_submission(uuid, text, text) to authenticated;

commit;
