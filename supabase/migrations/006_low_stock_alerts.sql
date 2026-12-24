-- Apply after 005. Existing tracked options use the same default as the admin.
begin;
alter table public.products add column low_stock_threshold integer not null default 3
  check (low_stock_threshold >= 0);
comment on column public.products.low_stock_threshold is
  'Alert the owner when an option has 1 to this many units left. Set 0 to disable.';
notify pgrst, 'reload schema';
commit;
