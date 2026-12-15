-- Approved by the owner on 2026-12-15: optional public presentation metadata.
-- Adds nullable presentation fields; does not change existing product values,
-- order creation, prices, RLS, grants, operator RPCs or table QR/session logic.
-- Existing admin RPC continues editing name/category/price/active.
-- Editing the new presentation fields in that UI requires a separate reviewed change.
begin;
alter table public.products
  add column if not exists description text,
  add column if not exists preparation_note text,
  add column if not exists image_path text;
-- Only the two explicitly authorized new products receive metadata.
update public.products set
  description = 'Café espresso, água tônica e gelo.',
  preparation_note = 'O espresso é extraído quente e colocado lentamente sobre a água tônica bem gelada e o gelo, formando uma apresentação em camadas.',
  image_path = '/assets/menu/espresso-tonica.png'
where name = 'Espresso Tônica';
update public.products set
  description = 'Vodka Absolut, manga, limão, leite condensado e gelo.',
  preparation_note = null,
  image_path = '/assets/menu/berlin-mango.png'
where name = 'Berlin Mango';
commit;
