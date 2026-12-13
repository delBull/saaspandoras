-- Reversión exacta del retiro de duplicados del 2026-12-12.
-- Restaura status, approved, approved_by, approved_at y updated_at originales
-- de cada fila tocada. No toca ninguna otra fila: sólo actúa donde
-- status = 'skipped' (el estado que dejó el retiro).
--
-- Uso:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/content/revertir-duplicados-2026-12-12.sql

\set ON_ERROR_STOP on
begin;

-- content_publications: 34 filas
update content_publications p set
  status = v.status,
  approved = v.approved,
  approved_by = v.approved_by,
  approved_at = v.approved_at,
  updated_at = v.updated_at
from (values
  ('18c9dc9d-71ed-40ec-b9da-e7a225600cb1'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.097715+00'::timestamptz),
  ('4a063c4b-deb0-490d-b6eb-3804736c2499'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.106623+00'::timestamptz),
  ('af08a124-45ef-4bf2-87e7-736e0c0dbd91'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.115749+00'::timestamptz),
  ('1c24eafb-f6ed-418d-8712-5bacc2bc2c5f'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.165912+00'::timestamptz),
  ('320f70b0-3f35-489c-bf4f-82245c31518f'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.199961+00'::timestamptz),
  ('ac695138-0a7f-4458-9922-b0e3a036e58a'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.209003+00'::timestamptz),
  ('e0e0ca64-dc1d-412c-9344-b96d982fe28f'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.227245+00'::timestamptz),
  ('76fb2a56-487f-4625-9b53-42ce2eca1e97'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.091819+00'::timestamptz),
  ('59b95c7e-e4c1-43b9-b5ca-ca7dc636f487'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.12162+00'::timestamptz),
  ('fc6399c7-3bcd-45be-915c-d4b355cc6142'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('5f76ae91-bc9b-4208-8c16-118e8cdb3916'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('55b6f1b9-0fb3-4844-aa86-b54fc3309c52'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('a69d304a-18fb-4e8c-9898-6771d223efea'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('21e1ff6c-66f0-49da-8087-cfba982c9d2e'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('a606b529-894d-4696-af55-6e637c85020e'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.100754+00'::timestamptz),
  ('755131b0-f557-4320-888c-38aa6107b510'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.103646+00'::timestamptz),
  ('c6845963-f60d-4ef1-8a39-c74dc8b82634'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.1096+00'::timestamptz),
  ('3164a070-8fb0-4e53-ad36-ccd4aa9619d9'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.112783+00'::timestamptz),
  ('3e08b78b-57e3-441b-a35b-de3cf3936fd2'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.118619+00'::timestamptz),
  ('2f157b7b-e743-4fd4-bc6e-6dd3e506f262'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.124735+00'::timestamptz),
  ('bd568723-6cbb-48cf-ab03-850efae92461'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.127715+00'::timestamptz),
  ('4878605b-fce8-4626-be68-7b50b75aba74'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.130567+00'::timestamptz),
  ('d249a0b3-b1d8-4264-829f-f70ae786b376'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.136556+00'::timestamptz),
  ('c1195583-7893-4fe7-bc6c-0c7e4b9bf9e0'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.139422+00'::timestamptz),
  ('075b0165-fdf9-4a42-a2f0-0bb643823657'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:22:14.148336+00'::timestamptz),
  ('bc83b01d-ca66-48fe-baec-ebb156604791'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('443705d9-cf91-40ef-8b86-90ca28ccadd1'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('03dddbca-0468-44b5-9edf-4114d1d38e54'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('b3d58075-c530-447f-9df5-fa24e251815c'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('909d4ffc-1281-4dd7-9ef5-8fb6901bd3fe'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('c7b07784-c436-4448-9b88-21707f036886'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('951ac231-7d14-438f-8521-395fb3552912'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('34144bbd-2518-441c-8d64-1d620399f513'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('3743fdc6-eacd-4942-855b-1eee39490440'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz)
) as v(id, status, approved, approved_by, approved_at, updated_at)
where p.id = v.id
  and p.status = 'skipped';
-- x_posts: 41 filas
update x_posts p set
  status = v.status,
  approved = v.approved,
  approved_by = v.approved_by,
  approved_at = v.approved_at,
  updated_at = v.updated_at
from (values
  ('ee7d99a6-b383-4035-b348-dc3447a24e18'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.942633+00'::timestamptz),
  ('4b8a0296-888e-4982-a257-e97787ea86d1'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.945524+00'::timestamptz),
  ('56360e17-0383-44a8-ace6-bb48fdd8c8f7'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.948504+00'::timestamptz),
  ('60e21809-97f1-429f-8866-703cf4444071'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.951579+00'::timestamptz),
  ('bdf733af-3b26-4491-a69b-506b16b47e64'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.954536+00'::timestamptz),
  ('2fe1a3c5-a99b-417c-87d6-b61260830fc7'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.957441+00'::timestamptz),
  ('935b82a7-1c39-468b-8503-a69ac444557c'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.960439+00'::timestamptz),
  ('c2625b40-0315-4f58-9ec2-2e2c2a20162f'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.963222+00'::timestamptz),
  ('03d0f4e9-e4df-4f9a-ae96-f6374b625711'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.966048+00'::timestamptz),
  ('e27c7a94-a147-4950-ac56-cd5a59c4345a'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.968977+00'::timestamptz),
  ('293479c7-8c8c-4039-943f-735f753db71f'::uuid, 'pending', true::boolean, null, null, '2026-12-07 01:52:58.971964+00'::timestamptz),
  ('f1fa334b-fdeb-4bfc-bf01-567aa208380c'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('a957537e-98a1-4e5d-b36c-0b76a0b539fe'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('a240ebf0-53c0-4904-a3f8-e8fff46b88b9'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('22d342ce-7e82-4364-8758-eb7616e82ee0'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('26c03ee6-b4b7-496f-bbcc-32a0c7078b29'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('85883aaa-9974-4ca6-8637-8d8f15c8f233'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('5f69d47e-194e-4854-80ee-9702b5611b79'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('fc3de172-4dc8-4bf9-bdbf-7767782cefb5'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('c4ebe6db-2b58-43ea-8999-a8ffa3ce84c9'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('a786b5e9-0d6f-4a54-8acd-939424b596c1'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('0482595b-942e-486c-911b-92beac87b84a'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('67e7bd1f-8a54-4793-ad95-b9138b89a02d'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('5a9edfc8-6c72-4a5f-88c6-85b7fd99fc79'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('e2c447b1-56e2-44b6-9476-d63787728b1a'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('cb48aaf0-b83d-4717-83bc-13634496a8c7'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('5e96ffd9-50a9-4e68-9465-af91ee941363'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('557f25c3-194f-47dc-a2c2-332d92570e8f'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('7ab06c17-49f1-448c-8f1a-837e8eb3db67'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('3894a6a8-b01a-46c2-bd40-65604788c39b'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('ac999b7d-ae51-4266-b361-84d3058320fd'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('43e6483a-7a9f-4fdc-b62b-abbb89def019'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('0aa79997-15ac-4980-a296-866508510427'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('2be1d004-5174-49c8-bd84-812a63983672'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('761eaa6c-0d7b-4d6e-9876-adade6ac6a3f'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('8ac9a5e4-3143-4e1c-b5b4-35fff2f9c142'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('6786f2c8-7b3d-4708-9b6f-5ba4abb146e7'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('482ed6c8-267b-4e86-9cf9-249766aae9b1'::uuid, 'pending', true::boolean, 'marco (aprobación 9 dic)', '2026-12-10 02:17:25.423868+00'::timestamptz, '2026-12-10 02:17:25.423868+00'::timestamptz),
  ('89dce03f-b2db-45ce-a4e3-b274df3706da'::uuid, 'pending', true::boolean, 'marco (autorización en sesión)', '2026-12-08 23:28:12.52011+00'::timestamptz, '2026-12-08 23:28:12.52011+00'::timestamptz),
  ('247aee56-148d-4caa-91d0-b19c198c804c'::uuid, 'pending', true::boolean, 'marco (autorización en sesión)', '2026-12-08 23:28:12.52011+00'::timestamptz, '2026-12-08 23:28:12.52011+00'::timestamptz),
  ('a179465b-0810-4138-8764-e5b299352a62'::uuid, 'pending', true::boolean, 'marco (autorización en sesión)', '2026-12-08 23:28:12.52011+00'::timestamptz, '2026-12-08 23:28:12.52011+00'::timestamptz)
) as v(id, status, approved, approved_by, approved_at, updated_at)
where p.id = v.id
  and p.status = 'skipped';
commit;
