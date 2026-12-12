-- EAT ONE: UPI + UTR payment step and courier tracking
-- Run this ONCE in Supabase -> SQL Editor (on the project that already has the "orders" table).
-- Safe to run again: every statement checks before changing anything. No existing order is deleted.

-- 1. Columns for the customer's UPI reference number and the items subtotal
alter table public.orders add column if not exists utr text;
alter table public.orders add column if not exists utr_submitted_at timestamptz;
alter table public.orders add column if not exists items_total numeric(10,2);

-- 2. One UTR can only pay for one order (stops the same payment being reused)
create unique index if not exists orders_utr_unique on public.orders (utr) where utr is not null;

-- 3. Only these payment statuses are allowed: pending -> utr_submitted -> paid
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_payment_status_check') then
    alter table public.orders
      add constraint orders_payment_status_check
      check (payment_status in ('pending', 'utr_submitted', 'paid'));
  end if;
end $$;

-- 4. Fast lookups for the admin "Payments to check" list
create index if not exists orders_payment_status_idx on public.orders (payment_status, created_at desc);

-- 5. Courier tracking (filled in by the admin when the parcel is dispatched)
alter table public.orders add column if not exists courier text;
alter table public.orders add column if not exists tracking_id text;
alter table public.orders add column if not exists shipped_at timestamptz;

-- mark_order_paid_and_invoice() from supabase-schema.sql is unchanged:
-- it still locks the order, gives the next EO-INV number once, and marks it paid.
