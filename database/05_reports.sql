-- Run as UNIVERSITY_APP. These queries can also be run individually.

PROMPT 1. Department-wise student enrollment
SELECT d.department_name, COUNT(s.student_id) AS total_students
FROM departments d LEFT JOIN students s ON s.department_id = d.department_id
GROUP BY d.department_name
ORDER BY d.department_name;

PROMPT 2. Course-wise attendance summary
SELECT c.course_name,
       COUNT(a.attendance_id) AS total_classes,
       SUM(CASE WHEN a.attendance_status = 'PRESENT' THEN 1 ELSE 0 END) AS present_count
FROM courses c LEFT JOIN attendance a ON a.course_id = c.course_id
GROUP BY c.course_name
ORDER BY c.course_name;

PROMPT 3. Faculty workload
SELECT f.first_name || ' ' || f.last_name AS faculty_name,
       COUNT(c.course_id) AS assigned_courses
FROM faculty f LEFT JOIN courses c ON c.faculty_id = f.faculty_id
GROUP BY f.first_name, f.last_name;

PROMPT 4. Students with average marks above 70 percent
SELECT s.roll_no, s.first_name || ' ' || s.last_name AS student_name,
       ROUND(AVG(r.obtained_marks / e.total_marks * 100),2) AS average_percentage
FROM students s
JOIN results r ON r.student_id = s.student_id
JOIN exams e ON e.exam_id = r.exam_id
GROUP BY s.roll_no, s.first_name, s.last_name
HAVING AVG(r.obtained_marks / e.total_marks * 100) > 70;

PROMPT 5. View output
SELECT * FROM vw_department_enrollment ORDER BY department_id;

PROMPT 6. Function output for student 1
SELECT fn_student_average(1) AS average_percentage FROM dual;

PROMPT 7. Audit log
SELECT audit_id, table_name, action_name, record_key, action_date
FROM audit_logs ORDER BY audit_id;
