-- The owner's daily supplements and usual breakfast/quark bowls, as public foods with their usual portion,
-- so one tap logs them and their fibre counts in the day's total (diary trigger reads fiber_100g).
-- Values per 100 g. ESN: retailer label copies (REWE, dm, Shop Apotheke), flavour-dependent ±5 %.
-- Supplement tablets: ~0 kcal, micronutrients deliberately not tracked.
-- Nut butters: average values (no Ciqual entry). Bowls: computed from Ciqual 2025 + the values below.

create temporary table habitual (name text, brand text, kcal numeric, carbs numeric, protein numeric, fat numeric,
  fiber numeric, portion text, grams numeric) on commit drop;

insert into habitual values
  -- 1 shaker = 30 g protein at 77 g/100 g
  ('Whey protéine (Designer Whey)',            'ESN',  378, 5.0, 77.0, 5.6, 0,   '1 shaker (30 g de protéines)', 39),
  ('Collagène peptides',                       'ESN',  353, 6.6, 75.0, 0,   0,   '1 dosette',                      5),
  ('Créatine monohydrate Creapure',            'ESN',  0,   0,   0,    0,   0,   '1 dosette',                      5),
  ('Multivitamines, comprimé',                 'ESN',  0,   0,   0,    0,   0,   '1 comprimé',                     1),
  ('Magnésium bisglycinate, comprimé',         'ESN',  0,   0,   0,    0,   0,   '2 comprimés',                    2),
  ('Zinc bisglycinate, comprimé',              'ESN',  0,   0,   0,    0,   0,   '1 comprimé',                     1),
  ('Purée d''amande complète (Mandelmus braun)', null, 620, 8.0, 22.0, 55.0, 10.0, '1 cuillère',                   15),
  ('Purée de noisette (Haselnussmus)',          null,  650, 7.0, 15.0, 61.0, 9.0,  '1 cuillère',                   15),
  ('Magerquark nature',                        'Coop', 56,  3.1, 11.0, 0,   0,   '1 pot',                        250),
  -- 70 g oat flakes + 15 g chia + 200 ml semi-skimmed milk + 15 g almond butter = 300 g, 14.5 g fibre
  ('Pudding avoine-chia au lait (mon petit-déj)', null, 171.6, 17.6, 6.7, 7.2, 4.8, '1 bol',                     300),
  -- 250 g Magerquark + 60 g frozen berries = 310 g
  ('Magerquark aux myrtilles (mon bol)',       null,  56.3, 4.5, 9.0, 0.1, 0.5,  '1 bol',                        310),
  ('Magerquark aux framboises (mon bol)',      null,  54.4, 3.6, 9.1, 0.2, 0.8,  '1 bol',                        310);

with f as (
  insert into foods (owner_id, source, name, brand, kcal_100g, carbs_100g, protein_100g, fat_100g, fiber_100g)
  select null, 'custom', name, brand, kcal, carbs, protein, fat, fiber from habitual
  returning id, name
)
insert into servings (food_id, label, grams)
select f.id, h.portion, h.grams from f join habitual h using (name);
