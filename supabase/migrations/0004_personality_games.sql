-- Brewmance 0004: two personality games (docs/14-connection-points.md)
-- The formats come from the team. The cards, notifications and points are placeholders.

alter table question_bank drop constraint question_kind;
alter table question_bank add constraint question_kind
  check (kind in ('pick_many', 'pick_one', 'free_text', 'briefcase', 'tabs', 'battery', 'flags', 'phone'));

insert into question_bank (id, kind, prompt, options, min_picks, max_picks, sort_order, is_placeholder) values
('flags', 'flags', 'Red flag or green flag?',
 '[{"id":"early","label":"They turn up twenty minutes early"},
   {"id":"menu","label":"They read the whole menu online before you meet"},
   {"id":"cats","label":"They stop to greet every stray cat"},
   {"id":"orders","label":"They order for both of you without asking"},
   {"id":"mum","label":"They tell their mum everything"},
   {"id":"short_reply","label":"They answer your long message with \"k\""},
   {"id":"schedule","label":"They plan the day down to the minute"},
   {"id":"debate","label":"They love a good argument, just for fun"}]'::jsonb,
 null, null, 4, true),
-- "points" says which side of E/I, S/N, T/F or J/P each action adds to. A quick answer counts for more.
('phone', 'phone', 'It''s 9pm and your phone won''t stop. What do you do?',
 '[{"id":"party","from":"Zara","text":"Rooftop at mine in 20 minutes. Everyone''s coming!","points":{"open":"E","snooze":"I","dismiss":"I"},
    "replies":[{"id":"going","label":"On my way!","point":"E"},{"id":"next_time","label":"Next time!","point":"I"}]},
   {"id":"upset","from":"Your best friend","text":"Really bad day. Are you up?","points":{"open":"F","snooze":"T","dismiss":"T"},
    "replies":[{"id":"here","label":"I''m here for you","point":"F"},{"id":"solve","label":"What happened? Let''s fix it","point":"T"}]},
   {"id":"boss","from":"Your boss","text":"Change of plan: we present tomorrow, not Friday.","points":{"open":"J","snooze":"P","dismiss":"P"},
    "replies":[{"id":"fine","label":"Sure, I''ll wing it","point":"P"},{"id":"plan","label":"Send me the new plan","point":"J"}]},
   {"id":"article","from":"Reading app","text":"Why do we dream? A 12-minute read","points":{"open":"N","snooze":"N","dismiss":"S"}},
   {"id":"group","from":"School friends group","text":"47 new messages","points":{"open":"E","snooze":"I","dismiss":"I"}},
   {"id":"outfit","from":"Your cousin","text":"Wearing this to the wedding. Be honest!","points":{"open":"F","snooze":"T","dismiss":"T"},
    "replies":[{"id":"lovely","label":"You look lovely","point":"F"},{"id":"honest","label":"The blue one was better","point":"T"}]},
   {"id":"recipe","from":"Recipe app","text":"Karahi in 20 minutes, step by step","points":{"open":"S","snooze":"N","dismiss":"N"}},
   {"id":"sunday","from":"Calendar","text":"Your Sunday is empty","points":{"open":"J","snooze":"P","dismiss":"P"},
    "replies":[{"id":"fill","label":"Plan something","point":"J"},{"id":"free","label":"Keep it free","point":"P"}]}]'::jsonb,
 null, null, 5, true);

update question_bank set sort_order = 6 where id = 'social_battery';

notify pgrst, 'reload schema';
