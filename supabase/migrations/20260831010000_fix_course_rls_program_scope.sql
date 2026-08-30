-- S2-008 fix — RLS course/module/lesson/lesson_block trước đây chỉ check
-- status='published', không scope theo program_membership. Xác nhận sống:
-- learner chỉ thuộc program toan-1 vẫn đọc được toàn bộ course toan-12.
--
-- Chỉ cần sửa policy trên `course` — Postgres áp dụng RLS cho MỌI truy cập
-- vào 1 bảng, kể cả qua subquery exists() trong policy của bảng khác. module
-- đã exists(select from course...), lesson (sau fix S2-014) đã join lên
-- module->course, lesson_block đã join lên lesson — nên khi course bị lọc
-- theo program, cái lọc lan tự động qua toàn bộ chuỗi join có sẵn, không cần
-- sửa 3 policy còn lại. Sẽ verify sống hành vi cascade này sau khi apply.

drop policy "any authenticated reads published course" on course;

create policy "any authenticated reads published course" on course
  for select using (
    auth.role() = 'authenticated'
    and status = 'published'
    and exists (
      select 1 from program_membership pm
      where pm.learning_program_id = course.learning_program_id
        and pm.learner_id = auth.uid()
        and pm.is_active
    )
  );
