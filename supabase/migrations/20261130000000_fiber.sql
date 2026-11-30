-- Daily fibre tracking. Fibre stays NULL when unknown (food without fiber_100g, AI estimate, manual entry),
-- so the diary can say "n entries not counted" instead of silently counting 0.

alter table recipes add column fiber_total numeric(7,1);  -- null = no ingredient with known fibre
alter table diary_entries add column fiber numeric(6,1) check (fiber >= 0);

-- Recipe totals: sum() skips ingredients without fibre, and stays null when none has it.
create or replace function recompute_recipe_totals() returns trigger language plpgsql as $$
declare rid uuid := coalesce(new.recipe_id, old.recipe_id);
begin
  update recipes r set
    kcal_total    = coalesce(t.k,0), carbs_total = coalesce(t.c,0),
    protein_total = coalesce(t.p,0), fat_total   = coalesce(t.f,0), fiber_total = t.fi
  from (
    select sum(f.kcal_100g*i.grams/100) k, sum(f.carbs_100g*i.grams/100) c,
           sum(f.protein_100g*i.grams/100) p, sum(f.fat_100g*i.grams/100) f,
           sum(f.fiber_100g*i.grams/100) fi
    from recipe_ingredients i join foods f on f.id = i.food_id
    where i.recipe_id = rid
  ) t
  where r.id = rid;
  return null;
end $$;

-- A diary entry freezes its fibre from the food (per gram) or the dish (per portion), whatever path logged it.
-- Without a food or dish (AI photo estimate), the client's value is kept, scaled when the grams change.
-- Invoker on purpose: RLS still applies, so it never reads a food or dish the caller cannot see.
create or replace function diary_entry_fiber(food uuid, recipe uuid, g numeric, n numeric) returns numeric
language sql stable security invoker set search_path = public as $$
  select coalesce(
    (select round(f.fiber_100g * g / 100, 1) from foods f where f.id = food and g is not null),
    (select round(r.fiber_total * n / r.servings, 1) from recipes r where r.id = recipe and n is not null)
  )
$$;

create or replace function set_diary_fiber() returns trigger language plpgsql as $$
begin
  if new.food_id is not null or new.recipe_id is not null then
    new.fiber := diary_entry_fiber(new.food_id, new.recipe_id, new.grams, new.servings);
  elsif tg_op = 'UPDATE' and old.fiber is not null and new.fiber is not distinct from old.fiber then
    new.fiber := round(old.fiber * coalesce(new.grams / old.grams, new.servings / old.servings, 1), 1);
  end if;
  return new;
end $$;
create trigger diary_fiber before insert or update of food_id, recipe_id, grams, servings on diary_entries
  for each row execute function set_diary_fiber();

-- Backfill: dishes first (entries read their fibre_total), then existing entries.
update recipes r set fiber_total = (
  select sum(f.fiber_100g*i.grams/100) from recipe_ingredients i join foods f on f.id = i.food_id where i.recipe_id = r.id);
update diary_entries set fiber = diary_entry_fiber(food_id, recipe_id, grams, servings);
