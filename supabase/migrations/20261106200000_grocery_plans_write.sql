-- Les menus peuvent désormais être composés côté front (planificateur local,
-- sans LLM : packages/shared/src/grocery-planner.ts). Le propriétaire peut
-- donc écrire ses propres menus ; l'agent hebdomadaire passe toujours par le
-- worker grocery (clé secrète).

create policy "grocery_meal_plans owner write" on public.grocery_meal_plans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant insert, update, delete on public.grocery_meal_plans to authenticated;
