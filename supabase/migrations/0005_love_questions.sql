-- Brewmance 0005: the coffee plant and love coins (docs/14-connection-points.md)
-- The ideas come from the team. Both stay inactive until scripts/load_questions.mjs fills in their cards.

alter table question_bank drop constraint question_kind;
alter table question_bank add constraint question_kind
  check (kind in ('pick_many', 'pick_one', 'free_text', 'briefcase', 'tabs', 'battery', 'flags', 'phone', 'plant', 'coins'));

insert into question_bank (id, kind, prompt, options, min_picks, max_picks, sort_order, active, is_placeholder) values
('coins', 'coins', 'You have 100 love coins. What''s worth them?', '[]'::jsonb, 10, 10, 4, false, true),
('plant', 'plant', 'What''s the longest you''ve kept a love growing?', '[]'::jsonb, null, null, 7, false, true);

update question_bank set sort_order = 5 where id = 'flags';
update question_bank set sort_order = 6 where id = 'phone';
update question_bank set sort_order = 8 where id = 'social_battery';
