-- Ember v8: meal plan mode. Safe to run more than once.
-- Protein for food logs (plan meals save their protein here)
alter table dl_food_logs add column if not exists protein_g numeric;
-- Meal plan on/off, "not today" days, egg and shopping reminders
alter table dl_settings add column if not exists meal_plan jsonb;
