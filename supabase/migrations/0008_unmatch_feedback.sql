-- 0008: let match_feedback record unmatches (docs/16-chat-and-dates.md).
-- 0007 shipped the unmatch button, but match_feedback only allowed the stages
-- 'rejection' and 'post_date' and the "Not for me" reasons, so every unmatch failed.

alter table match_feedback drop constraint match_feedback_stage_check;
alter table match_feedback add constraint match_feedback_stage_check
  check (stage in ('rejection', 'post_date', 'unmatch'));

alter table match_feedback drop constraint match_feedback_reason_code_check;
alter table match_feedback add constraint match_feedback_reason_code_check
  check (reason_code in (
    'no_click', 'too_different', 'not_my_type', 'schedule', 'other',          -- "Not for me" (0006)
    'no_spark', 'met_someone', 'not_ready', 'uncomfortable'                   -- unmatch (lib/chat.ts)
  ));
