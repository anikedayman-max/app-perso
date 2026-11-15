-- Module "Sport" : ajoute le programme « split par muscle » (un muscle par séance).
alter table public.training_profile drop constraint training_profile_split_check;
alter table public.training_profile
  add constraint training_profile_split_check
  check (split in ('auto', 'full', 'upper_lower', 'ppl', 'split_muscle'));
