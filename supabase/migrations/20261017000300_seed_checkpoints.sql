-- The four NFC checkpoints, in order. The final destination is not a checkpoint.
-- tag_token_hash stays null until real tag tokens are generated and hashed (Milestone 3/6).
insert into public.checkpoints (name, sequence_order) values
  ('Baker Einstein Statue', 1),
  ('Recreation Center',     2),
  ('UU Mustang Statue',     3),
  ('Cal Poly Sign',         4)
on conflict (sequence_order) do nothing;
