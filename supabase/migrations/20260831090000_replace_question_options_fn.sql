-- Bug tự phát hiện khi seed lại toan-1 (2026-08-31): upsertQuestion() xoá hết
-- question_option cũ rồi insert lại theo batch (packages/domain/src/question.ts)
-- — nhưng qua supabase-js/PostgREST, `.delete()` và `.insert()` là 2 REQUEST
-- riêng biệt = 2 TRANSACTION riêng biệt, không phải cùng 1 transaction như
-- comment ở migration 20260831080000 giả định nhầm. Deferred constraint
-- trigger (single_choice phải có đúng 1 correct option) đúng theo thiết kế
-- catch được: sau khi DELETE commit (0 option còn lại), count=0 vi phạm ngay
-- trong CHÍNH transaction của lệnh DELETE đó — Postgres rollback DELETE, sau
-- đó INSERT cộng dồn lên dữ liệu cũ (chưa hề bị xoá) khiến count=2 (1 cũ + 1
-- mới) → INSERT cũng bị rollback. Kết quả: seed thất bại giữa chừng (an toàn,
-- không mất/hỏng dữ liệu, nhưng không idempotent lại được).
--
-- Fix: gộp xoá + ghi lại vào 1 hàm Postgres duy nhất (cùng 1 transaction ngầm
-- của function call, giống pattern apply_question_attempt()) — deferred
-- trigger chỉ đánh giá đúng 1 lần ở cuối, sau khi CẢ xoá lẫn ghi đã xong.
create or replace function replace_question_options(p_question_id uuid, p_options jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from question_option where question_id = p_question_id;

  insert into question_option (question_id, content, is_correct, sort_order)
  select
    p_question_id,
    (opt->>'content')::jsonb,
    (opt->>'isCorrect')::boolean,
    (opt->>'sortOrder')::int
  from jsonb_array_elements(p_options) as opt;
end;
$$;
