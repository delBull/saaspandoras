-- PBOX: tope diario de ganancia (EARN) por wallet, separado del tope de reclamo.
-- No borra ni reescribe datos existentes; sólo inserta el parámetro si no existe.
insert into platform_settings (key, value, description, updated_at)
values (
  'pbox_daily_earn_cap_per_wallet',
  '1000',
  'Tope diario de PBOX ganado (EARN) por wallet; 0 = ilimitado',
  now()
)
on conflict (key) do nothing;
