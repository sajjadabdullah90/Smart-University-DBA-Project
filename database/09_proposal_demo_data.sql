-- Proposal-aligned, repeatable demo-data population for Oracle 21c XE / XEPDB1.
-- Run as UNIVERSITY_APP after 02_schema.sql and 04_sample_data.sql.
-- Safe to re-run: natural keys are matched with MERGE; existing records are retained.
-- All people and records below are fictional academic demonstration data.

SET SERVEROUTPUT ON;
WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK;

DECLARE
  v_department_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_department_count
    FROM departments
   WHERE department_name IN
     ('Computer Science', 'Business Administration', 'Electrical Engineering');
  IF v_department_count <> 3 THEN
    RAISE_APPLICATION_ERROR(-20010,
      'Expected the three demo departments. Run the base schema and sample-data scripts first.');
  END IF;
END;
/

PROMPT 1. Adding 30 fictional students across the three departments...
MERGE INTO students target
USING (
  SELECT generated.roll_no, generated.first_name, generated.last_name,
         generated.email, generated.gender, generated.admission_date,
         dep.department_id
    FROM (
      SELECT
        CASE
          WHEN n <= 10 THEN 'CS-2026-' || TO_CHAR(n + 2, 'FM000')
          WHEN n <= 20 THEN 'BA-2026-' || TO_CHAR(n - 8, 'FM000')
          ELSE 'EE-2026-' || TO_CHAR(n - 18, 'FM000')
        END roll_no,
        CASE MOD(n - 1, 10)
          WHEN 0 THEN 'Areeba' WHEN 1 THEN 'Zain' WHEN 2 THEN 'Fatima'
          WHEN 3 THEN 'Daniyal' WHEN 4 THEN 'Laiba' WHEN 5 THEN 'Ahmed'
          WHEN 6 THEN 'Muneeb' WHEN 7 THEN 'Noor' WHEN 8 THEN 'Hassan'
          ELSE 'Iqra'
        END first_name,
        CASE MOD(n - 1, 10)
          WHEN 0 THEN 'Malik' WHEN 1 THEN 'Sheikh' WHEN 2 THEN 'Siddiqui'
          WHEN 3 THEN 'Raza' WHEN 4 THEN 'Qureshi' WHEN 5 THEN 'Khan'
          WHEN 6 THEN 'Ahmed' WHEN 7 THEN 'Farooq' WHEN 8 THEN 'Butt'
          ELSE 'Hussain'
        END last_name,
        CASE
          WHEN n <= 10 THEN 'CS-2026-' || TO_CHAR(n + 2, 'FM000')
          WHEN n <= 20 THEN 'BA-2026-' || TO_CHAR(n - 8, 'FM000')
          ELSE 'EE-2026-' || TO_CHAR(n - 18, 'FM000')
        END || '@students.university.local' email,
        CASE WHEN MOD(n, 2) = 0 THEN 'Female' ELSE 'Male' END gender,
        CASE
          WHEN n <= 10 THEN 'Computer Science'
          WHEN n <= 20 THEN 'Business Administration'
          ELSE 'Electrical Engineering'
        END department_name,
        DATE '2026-08-15' + MOD(n * 3, 75) admission_date
      FROM (SELECT LEVEL n FROM dual CONNECT BY LEVEL <= 30)
    ) generated
    JOIN departments dep ON dep.department_name = generated.department_name
) source
ON (target.roll_no = source.roll_no)
WHEN NOT MATCHED THEN INSERT
  (roll_no, first_name, last_name, email, gender, admission_date, department_id, status)
VALUES
  (source.roll_no, source.first_name, source.last_name, source.email,
   source.gender, source.admission_date, source.department_id, 'ACTIVE');

PROMPT 2. Adding one additional faculty member per department...
MERGE INTO faculty target
USING (
  SELECT people.employee_no, people.first_name, people.last_name,
         people.email, people.designation, dep.department_id
    FROM (
      SELECT 'F-1004' employee_no, 'Maryam' first_name, 'Aslam' last_name,
             'maryam.aslam@university.local' email, 'Assistant Professor' designation,
             'Computer Science' department_name FROM dual
      UNION ALL
      SELECT 'F-1005', 'Omar', 'Farooq', 'omar.farooq@university.local',
             'Lecturer', 'Business Administration' FROM dual
      UNION ALL
      SELECT 'F-1006', 'Hina', 'Rashid', 'hina.rashid@university.local',
             'Assistant Professor', 'Electrical Engineering' FROM dual
    ) people
    JOIN departments dep ON dep.department_name = people.department_name
) source
ON (target.employee_no = source.employee_no)
WHEN NOT MATCHED THEN INSERT
  (employee_no, first_name, last_name, email, designation, department_id)
VALUES
  (source.employee_no, source.first_name, source.last_name,
   source.email, source.designation, source.department_id);

PROMPT 3. Adding six courses and assigning faculty...
MERGE INTO courses target
USING (
  SELECT offerings.course_code, offerings.course_name, offerings.credit_hours,
         dep.department_id, fac.faculty_id
    FROM (
      SELECT 'CS102' course_code, 'Data Structures and Algorithms' course_name,
             4 credit_hours, 'Computer Science' department_name, 'F-1004' employee_no FROM dual
      UNION ALL SELECT 'CS103', 'Web Application Development', 3, 'Computer Science', 'F-1001' FROM dual
      UNION ALL SELECT 'BA102', 'Organizational Behaviour', 3, 'Business Administration', 'F-1005' FROM dual
      UNION ALL SELECT 'BA103', 'Business Communication', 3, 'Business Administration', 'F-1002' FROM dual
      UNION ALL SELECT 'EE102', 'Digital Logic Design', 4, 'Electrical Engineering', 'F-1006' FROM dual
      UNION ALL SELECT 'EE103', 'Circuit Analysis', 3, 'Electrical Engineering', 'F-1003' FROM dual
    ) offerings
    JOIN departments dep ON dep.department_name = offerings.department_name
    JOIN faculty fac ON fac.employee_no = offerings.employee_no
) source
ON (target.course_code = source.course_code)
WHEN NOT MATCHED THEN INSERT
  (course_code, course_name, credit_hours, department_id, faculty_id)
VALUES
  (source.course_code, source.course_name, source.credit_hours,
   source.department_id, source.faculty_id);

PROMPT 4. Creating midterm and final examinations for every course...
MERGE INTO exams target
USING (
  SELECT c.course_id, e.exam_title,
         DATE '2026-12-15' + e.day_offset exam_date, 100 total_marks
    FROM courses c
    CROSS JOIN (
      SELECT 'Midterm Examination' exam_title, 0 day_offset FROM dual
      UNION ALL SELECT 'Final Examination', 14 FROM dual
    ) e
) source
ON (target.course_id = source.course_id AND target.exam_title = source.exam_title)
WHEN NOT MATCHED THEN INSERT
  (course_id, exam_title, exam_date, total_marks)
VALUES
  (source.course_id, source.exam_title, source.exam_date, source.total_marks);

PROMPT 5. Generating ten days of attendance for every student in their department courses...
MERGE INTO attendance target
USING (
  SELECT s.student_id, c.course_id,
         DATE '2026-12-18' + (d.day_no - 1) attendance_date,
         CASE
           WHEN MOD(s.student_id + c.course_id + d.day_no, 11) = 0 THEN 'ABSENT'
           WHEN MOD(s.student_id + c.course_id + d.day_no, 7) = 0 THEN 'LATE'
           ELSE 'PRESENT'
         END attendance_status
    FROM students s
    JOIN courses c ON c.department_id = s.department_id
    CROSS JOIN (SELECT LEVEL day_no FROM dual CONNECT BY LEVEL <= 10) d
) source
ON (
  target.student_id = source.student_id
  AND target.course_id = source.course_id
  AND target.attendance_date >= source.attendance_date
  AND target.attendance_date < source.attendance_date + 1
)
WHEN NOT MATCHED THEN INSERT
  (student_id, course_id, attendance_date, attendance_status)
VALUES
  (source.student_id, source.course_id, source.attendance_date, source.attendance_status);

PROMPT 6. Generating examination results for each student's department courses...
MERGE INTO results target
USING (
  SELECT e.exam_id, s.student_id,
         55 + MOD(s.student_id * 13 + e.exam_id * 7, 46) obtained_marks
    FROM exams e
    JOIN courses c ON c.course_id = e.course_id
    JOIN students s ON s.department_id = c.department_id
) source
ON (target.exam_id = source.exam_id AND target.student_id = source.student_id)
WHEN NOT MATCHED THEN INSERT
  (exam_id, student_id, obtained_marks, grade)
VALUES (
  source.exam_id, source.student_id, source.obtained_marks,
  CASE
    WHEN source.obtained_marks >= 85 THEN 'A'
    WHEN source.obtained_marks >= 75 THEN 'B'
    WHEN source.obtained_marks >= 65 THEN 'C'
    ELSE 'D'
  END
);

COMMIT;

PROMPT Proposal demo data population completed.
PROMPT Overall table counts:
SELECT 'DEPARTMENTS' entity, COUNT(*) total FROM departments
UNION ALL SELECT 'STUDENTS', COUNT(*) FROM students
UNION ALL SELECT 'FACULTY', COUNT(*) FROM faculty
UNION ALL SELECT 'COURSES', COUNT(*) FROM courses
UNION ALL SELECT 'ATTENDANCE', COUNT(*) FROM attendance
UNION ALL SELECT 'EXAMS', COUNT(*) FROM exams
UNION ALL SELECT 'RESULTS', COUNT(*) FROM results
ORDER BY 1;

PROMPT Department-wise student distribution:
SELECT d.department_name, COUNT(s.student_id) total_students
  FROM departments d
  LEFT JOIN students s ON s.department_id = d.department_id
 GROUP BY d.department_name
 ORDER BY d.department_name;

PROMPT Course-wise attendance coverage:
SELECT c.course_code, c.course_name, COUNT(a.attendance_id) attendance_records
  FROM courses c
  LEFT JOIN attendance a ON a.course_id = c.course_id
 GROUP BY c.course_code, c.course_name
 ORDER BY c.course_code;

PROMPT If the DBA materialized view is installed, refresh it after seeding:
PROMPT EXEC DBMS_MVIEW.REFRESH('MV_DEPARTMENT_ENROLLMENT', 'C');
