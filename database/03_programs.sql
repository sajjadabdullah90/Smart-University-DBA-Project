SET SERVEROUTPUT ON;

-- Function: calculate a student's average marks percentage.
CREATE OR REPLACE FUNCTION fn_student_average(p_student_id IN NUMBER)
RETURN NUMBER
IS
  v_average NUMBER;
BEGIN
  SELECT NVL(AVG(r.obtained_marks / e.total_marks * 100), 0)
    INTO v_average
    FROM results r JOIN exams e ON e.exam_id = r.exam_id
   WHERE r.student_id = p_student_id;
  RETURN ROUND(v_average, 2);
END;
/

-- Procedure: add attendance with validation.
CREATE OR REPLACE PROCEDURE pr_mark_attendance(
  p_student_id IN NUMBER,
  p_course_id IN NUMBER,
  p_status IN VARCHAR2,
  p_attendance_date IN DATE DEFAULT TRUNC(SYSDATE)
)
IS
BEGIN
  INSERT INTO attendance(student_id, course_id, attendance_status, attendance_date)
  VALUES (p_student_id, p_course_id, UPPER(p_status), TRUNC(p_attendance_date));
  COMMIT;
EXCEPTION
  WHEN DUP_VAL_ON_INDEX THEN
    RAISE_APPLICATION_ERROR(-20001, 'Attendance already exists for this student, course and date.');
  WHEN OTHERS THEN
    ROLLBACK;
    RAISE;
END;
/

-- Trigger: record changes to selected academic tables.
CREATE OR REPLACE TRIGGER trg_students_audit
AFTER INSERT OR UPDATE OR DELETE ON students
FOR EACH ROW
DECLARE
  v_action VARCHAR2(20);
  v_key VARCHAR2(100);
BEGIN
  IF INSERTING THEN
    v_action := 'INSERT'; v_key := TO_CHAR(:NEW.student_id);
  ELSIF UPDATING THEN
    v_action := 'UPDATE'; v_key := TO_CHAR(:NEW.student_id);
  ELSE
    v_action := 'DELETE'; v_key := TO_CHAR(:OLD.student_id);
  END IF;
  INSERT INTO audit_logs(table_name, action_name, record_key, action_by, details)
  VALUES ('STUDENTS', v_action, v_key, USER, 'Student record change');
END;
/

-- Simple view for department enrollment reporting.
CREATE OR REPLACE VIEW vw_department_enrollment AS
SELECT d.department_id, d.department_name, COUNT(s.student_id) AS total_students
FROM departments d
LEFT JOIN students s ON s.department_id = d.department_id
GROUP BY d.department_id, d.department_name;

PROMPT Function, procedure, trigger and view created.
