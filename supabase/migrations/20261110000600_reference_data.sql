-- Reference data needed in EVERY environment (including production), so it lives
-- in a migration, not in seed.sql. Test users/cooks/dishes go in seed.sql.

insert into public.platform_settings (id) values (true) on conflict (id) do nothing;

-- Tashkent's 12 districts (tumanlar). Centers are approximate; used for
-- grouping and default map positions, never for exact distances.
insert into public.districts (slug, name_uz, name_ru, name_en, center_lat, center_lng) values
  ('bektemir',      'Bektemir',        'Бектемир',      'Bektemir',       41.2090, 69.3340),
  ('chilonzor',     'Chilonzor',       'Чиланзар',      'Chilanzar',      41.2750, 69.2040),
  ('mirobod',       'Mirobod',         'Мирабад',       'Mirabad',        41.2870, 69.2820),
  ('mirzo-ulugbek', 'Mirzo Ulug‘bek',  'Мирзо-Улугбек', 'Mirzo Ulugbek',  41.3360, 69.3350),
  ('olmazor',       'Olmazor',         'Алмазар',       'Almazar',        41.3540, 69.2120),
  ('sergeli',       'Sergeli',         'Сергели',       'Sergeli',        41.2270, 69.2180),
  ('shayxontohur',  'Shayxontohur',    'Шайхантахур',   'Shaykhantakhur', 41.3230, 69.2350),
  ('uchtepa',       'Uchtepa',         'Учтепа',        'Uchtepa',        41.2920, 69.1660),
  ('yakkasaroy',    'Yakkasaroy',      'Яккасарай',     'Yakkasaray',     41.2830, 69.2530),
  ('yangihayot',    'Yangihayot',      'Янгихаёт',      'Yangihayot',     41.1950, 69.2000),
  ('yashnobod',     'Yashnobod',       'Яшнабад',       'Yashnabad',      41.2900, 69.3300),
  ('yunusobod',     'Yunusobod',       'Юнусабад',      'Yunusabad',      41.3650, 69.2850)
on conflict (slug) do nothing;

-- Dish categories. MXIK (tax) codes are filled in phase 6 with an accountant.
insert into public.categories (slug, name_uz, name_ru, name_en, sort_order) values
  ('plov',      'Osh (palov)',        'Плов',              'Plov',                 10),
  ('manti',     'Manti',              'Манты',             'Manti',                20),
  ('somsa',     'Somsa',              'Самса',             'Somsa',                30),
  ('lagman',    'Lag‘mon',            'Лагман',            'Lagman',               40),
  ('chuchvara', 'Chuchvara',          'Чучвара',           'Chuchvara',            50),
  ('shorva',    'Sho‘rva va suyuq taomlar', 'Шурпа и супы', 'Shurpa & soups',      60),
  ('kabob',     'Kabob va go‘shtli taomlar', 'Шашлык и мясные блюда', 'Kebab & meat dishes', 70),
  ('salad',     'Salatlar',           'Салаты',            'Salads',               80),
  ('bakery',    'Non va pishiriqlar', 'Хлеб и выпечка',    'Bread & pastries',     90),
  ('dessert',   'Shirinliklar',       'Десерты',           'Desserts',            100),
  ('other',     'Boshqa',             'Другое',            'Other',               999)
on conflict (slug) do nothing;

-- Launch service area: a rough rectangle around Tashkent city.
-- The admin panel (phase 7) lets you replace it with an accurate polygon.
insert into public.service_areas (name, area)
select 'Toshkent shahri',
       extensions.st_geogfromtext('SRID=4326;MULTIPOLYGON(((69.12 41.17, 69.42 41.17, 69.42 41.42, 69.12 41.42, 69.12 41.17)))')
where not exists (select 1 from public.service_areas);
