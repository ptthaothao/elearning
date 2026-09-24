-- S3-003 — XÁC NHẬN SỐNG: schema gốc (system-design.md mục 2.4, copy nguyên
-- văn) không có ràng buộc nào đảm bảo question_type='single_choice' có ĐÚNG 1
-- option is_correct=true. Test sống: insert 1 question single_choice với 2
-- option is_correct=true — thành công, không lỗi. Hệ quả thật: learner dùng
-- UI single_choice (radio, chỉ chọn được 1) sẽ KHÔNG BAO GIỜ chọn đủ tập
-- correct_option_ids (cần cả 2), nên câu hỏi vĩnh viễn không thể trả lời đúng
-- — lỗi content-authoring âm thầm, không phải lỗi bảo mật, nhưng cần chặn ở
-- DB vì Phase 1 không có admin UI validate (seed script/SQL trực tiếp là
-- đường ghi duy nhất).
--
-- Cùng lỗi cũng áp cho multi_choice ở dạng khác: 0 option is_correct=true —
-- apply_question_attempt() so sánh selected_option_ids với v_correct_ids
-- rỗng, nên câu hỏi cũng vĩnh viễn không ai trả lời đúng được. Trigger dưới
-- đây chặn luôn trường hợp này (multi_choice cần >=1 option đúng, single_choice
-- cần đúng 1).
--
-- Constraint trigger (DEFERRABLE INITIALLY DEFERRED, check ở cuối transaction)
-- thay vì CHECK constraint thường — CHECK không thể aggregate qua nhiều row.
-- Defer tới cuối transaction để không vỡ khi upsertQuestion() (seed script)
-- xoá hết option cũ rồi insert lại theo batch — trạng thái tạm thời (0 option)
-- giữa 2 lệnh trong cùng transaction không bị bắt lỗi oan.
create or replace function check_single_choice_one_correct_option()
returns trigger
language plpgsql
as $$
declare
  v_question_type text;
  v_correct_count int;
  v_question_id uuid;
begin
  v_question_id := coalesce(new.question_id, old.question_id);

  select question_type into v_question_type from question where id = v_question_id;
  if v_question_type not in ('single_choice', 'multi_choice') then
    return null;
  end if;

  select count(*) into v_correct_count
    from question_option
   where question_id = v_question_id and is_correct = true;

  if v_question_type = 'single_choice' and v_correct_count <> 1 then
    raise exception 'single_choice question % phải có đúng 1 option is_correct=true, hiện có %', v_question_id, v_correct_count
      using errcode = 'P0004';
  end if;

  if v_question_type = 'multi_choice' and v_correct_count < 1 then
    raise exception 'multi_choice question % phải có ít nhất 1 option is_correct=true, hiện có %', v_question_id, v_correct_count
      using errcode = 'P0004';
  end if;

  return null;
end;
$$;

create constraint trigger trg_single_choice_one_correct_option
  after insert or update or delete on question_option
  deferrable initially deferred
  for each row
  execute function check_single_choice_one_correct_option();
