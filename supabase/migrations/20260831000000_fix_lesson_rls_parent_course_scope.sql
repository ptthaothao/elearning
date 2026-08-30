-- S2-014 fix — policy cũ trên `lesson` chỉ check status của chính lesson,
-- không join lên module/course. Xác nhận sống: 1 lesson status='published'
-- nằm trong course status='draft' vẫn đọc được trực tiếp qua GET
-- /api/lessons/:id (bypass course tree) vì getLessonById() không tự lọc,
-- dựa hoàn toàn vào RLS. Sửa policy để join lên course giống cách
-- lesson_block đã join lên lesson (dòng 63-67 migration curriculum gốc).

drop policy "any authenticated reads published lesson" on lesson;

create policy "any authenticated reads published lesson" on lesson
  for select using (
    auth.role() = 'authenticated'
    and status = 'published'
    and exists (
      select 1
      from module m
      join course c on c.id = m.course_id
      where m.id = lesson.module_id and c.status = 'published'
    )
  );
