-- system-design.md mục 3 (mastery) + mục 5.2 (POST /api/questions/:id/attempt)
-- Sprint 3 #4/#6/#7/#10 — 🔴 CẦN REVIEW KỸ TRƯỚC KHI MERGE.
--
-- supabase-js/PostgREST không có multi-statement client transaction, nên
-- "SELECT ... FOR UPDATE trong transaction" (mục 3.3, chống race condition)
-- chỉ có thể làm đúng bằng 1 function chạy trong 1 transaction ngầm của
-- Postgres, gọi qua client.rpc(). Việc chấm câu (không tin is_correct từ
-- client), ghi user_question_attempt, upsert mistake_bank_review, và update
-- mastery cho MỌI skill liên quan đều nằm trong CÙNG 1 function call — atomic
-- theo đúng yêu cầu NFR "mastery calculation đồng bộ trong transaction".
--
-- Atomicity cho mastery: dùng `insert ... on conflict (learner_id, skill_id)
-- do update set mastery_score = user_skill_mastery.mastery_score + ...` —
-- biểu thức SET đọc giá trị HIỆN TẠI của đúng row đang bị lock bởi upsert đó,
-- tương đương hiệu ứng SELECT ... FOR UPDATE rồi ghi, nhưng atomic trong 1
-- statement (Postgres tự lock row khi phát hiện conflict trước khi tính SET).
--
-- CẢNH BÁO DUPLICATE CÔNG THỨC: công thức EMA dưới đây PHẢI khớp chính xác
-- packages/domain/src/mastery.ts (calculateMasteryUpdate) — đó là bản TS
-- dùng để unit test (mastery.test.ts chạy không cần DB thật, theo mục 6).
-- Không tránh được duplicate vì lý do kiến trúc ở trên; đổi công thức ở 1 nơi
-- BẮT BUỘC đổi luôn ở nơi kia.
--
-- Ví dụ số dùng để verify tay (mục 3.2):
--   old_mastery=0.5, total_attempts=3
--   Q1 difficulty=medium(1.0) weight=1.0 đúng -> alpha=0.25 -> new=0.625, confidence=0.5
--   Q2 difficulty=hard(1.3) weight=0.6 sai    -> alpha=0.195 -> new=0.503, confidence=0.625
--
-- Scope: chỉ chấm được single_choice/multi_choice (so sánh tập
-- selected_option_ids với tập option is_correct=true). Không có spec/schema
-- nào cho cách chấm 'numeric' trong 2 file design gốc — raise lỗi rõ ràng
-- thay vì đoán một cách chấm số.

create or replace function apply_question_attempt(
  p_learner_id uuid,
  p_question_id uuid,
  p_selected_option_ids uuid[],
  p_time_spent_seconds int,
  p_source_type text,
  p_source_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_question_type text;
  v_difficulty text;
  v_explanation jsonb;
  v_difficulty_weight numeric;
  v_correct_ids uuid[];
  v_is_correct boolean;
  v_attempt_id uuid;
  v_updated_mastery jsonb := '[]'::jsonb;
  v_skill record;
  v_effective_weight numeric;
  v_alpha numeric;
  v_new_mastery_score numeric;
  v_new_confidence numeric;
begin
  -- SECURITY DEFINER bypass RLS — bất kỳ authenticated user nào cũng gọi được
  -- RPC này qua PostgREST với p_learner_id tuỳ ý (RLS không áp dụng cho tham
  -- số hàm). Phải tự kiểm tra p_learner_id = auth.uid(), nếu không learner A
  -- có thể ghi attempt/mastery giả mạo dưới tên learner B.
  if p_learner_id <> auth.uid() then
    raise exception 'FORBIDDEN' using errcode = 'P0003';
  end if;

  -- Cùng lý do trên — SECURITY DEFINER bỏ qua RLS program-scoping đã đặt trên
  -- `question` (migration 20260831020000), nên phải tự lặp lại check
  -- published + program_membership ở đây, không chỉ status.
  select q.question_type, q.difficulty, q.explanation
    into v_question_type, v_difficulty, v_explanation
    from question q
    join course c on c.id = q.course_id
    join program_membership pm on pm.learning_program_id = c.learning_program_id
   where q.id = p_question_id
     and q.status = 'published'
     and c.status = 'published'
     and pm.learner_id = p_learner_id
     and pm.is_active;

  if not found then
    raise exception 'QUESTION_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_question_type not in ('single_choice', 'multi_choice') then
    raise exception 'UNSUPPORTED_QUESTION_TYPE' using errcode = 'P0002';
  end if;

  v_difficulty_weight := case v_difficulty
    when 'easy' then 0.8
    when 'medium' then 1.0
    when 'hard' then 1.3
  end;

  select array_agg(id order by id) into v_correct_ids
    from question_option
   where question_id = p_question_id and is_correct = true;

  -- distinct: p_selected_option_ids có thể chứa id lặp (double-click, replay
  -- client) — so sánh set-equality phải loại trùng trước, nếu không 1 id đúng
  -- gửi lặp sẽ không khớp v_correct_ids và bị chấm sai oan.
  v_is_correct := (
    p_selected_option_ids is not null
    and array(select distinct unnest(p_selected_option_ids) order by 1) = coalesce(v_correct_ids, array[]::uuid[])
  );

  insert into user_question_attempt
    (learner_id, question_id, source_type, source_id, is_correct, time_spent_seconds)
  values
    (p_learner_id, p_question_id, p_source_type, p_source_id, v_is_correct, p_time_spent_seconds)
  returning id into v_attempt_id;

  if not v_is_correct then
    insert into mistake_bank_review (learner_id, question_id, source_attempt_id, status, added_at)
    values (p_learner_id, p_question_id, v_attempt_id, 'pending', now())
    on conflict (learner_id, question_id) do update
      set status = 'pending',
          added_at = now(),
          source_attempt_id = excluded.source_attempt_id,
          reviewed_at = null;
  end if;

  for v_skill in
    select qs.skill_id, qs.weight, s.name as skill_name
      from question_skill qs
      join skill s on s.id = qs.skill_id
     where qs.question_id = p_question_id
  loop
    v_effective_weight := v_difficulty_weight * v_skill.weight;
    v_alpha := least(greatest(0.25 * v_effective_weight, 0.05), 0.4);

    insert into user_skill_mastery
      (learner_id, skill_id, mastery_score, confidence, total_attempts, last_attempt_at, updated_at)
    values (
      p_learner_id,
      v_skill.skill_id,
      v_alpha * (case when v_is_correct then 1.0 else 0.0 end),
      least(1.0, 1 / 8.0),
      1,
      now(),
      now()
    )
    on conflict (learner_id, skill_id) do update
      set mastery_score = user_skill_mastery.mastery_score
            + v_alpha * ((case when v_is_correct then 1.0 else 0.0 end) - user_skill_mastery.mastery_score),
          total_attempts = user_skill_mastery.total_attempts + 1,
          confidence = least(1.0, (user_skill_mastery.total_attempts + 1) / 8.0),
          last_attempt_at = now(),
          updated_at = now()
    returning mastery_score, confidence into v_new_mastery_score, v_new_confidence;

    v_updated_mastery := v_updated_mastery || jsonb_build_object(
      'skill_id', v_skill.skill_id,
      'skill_name', v_skill.skill_name,
      'mastery_score', v_new_mastery_score,
      'confidence', v_new_confidence
    );
  end loop;

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option_ids', coalesce(to_jsonb(v_correct_ids), '[]'::jsonb),
    'explanation', v_explanation,
    'updated_mastery', v_updated_mastery
  );
end;
$$;
