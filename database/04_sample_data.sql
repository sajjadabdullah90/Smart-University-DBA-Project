-- Run once as UNIVERSITY_APP. Do not rerun if sample data already exists.
INSERT INTO departments(department_name, office_location) VALUES ('Computer Science','Block A');
INSERT INTO departments(department_name, office_location) VALUES ('Business Administration','Block B');
INSERT INTO departments(department_name, office_location) VALUES ('Electrical Engineering','Block C');

INSERT INTO faculty(employee_no, first_name, last_name, email, designation, department_id)
VALUES ('F-1001','Ayesha','Khan','ayesha.khan@university.local','Lecturer',1);
INSERT INTO faculty(employee_no, first_name, last_name, email, designation, department_id)
VALUES ('F-1002','Usman','Ali','usman.ali@university.local','Assistant Professor',2);
INSERT INTO faculty(employee_no, first_name, last_name, email, designation, department_id)
VALUES ('F-1003','Sara','Ahmed','sara.ahmed@university.local','Lecturer',3);

INSERT INTO students(roll_no, first_name, last_name, email, phone, gender, department_id)
VALUES ('CS-2026-001','Hamza','Khalid','hamza.k@university.local','03001234567','Male',1);
INSERT INTO students(roll_no, first_name, last_name, email, phone, gender, department_id)
VALUES ('CS-2026-002','Maham','Raza','maham.r@university.local','03011234567','Female',1);
INSERT INTO students(roll_no, first_name, last_name, email, phone, gender, department_id)
VALUES ('BA-2026-001','Bilal','Ahmed','bilal.a@university.local','03021234567','Male',2);
INSERT INTO students(roll_no, first_name, last_name, email, phone, gender, department_id)
VALUES ('EE-2026-001','Hira','Noor','hira.n@university.local','03031234567','Female',3);

INSERT INTO courses(course_code, course_name, credit_hours, department_id, faculty_id)
VALUES ('CS101','Database Systems',3,1,1);
INSERT INTO courses(course_code, course_name, credit_hours, department_id, faculty_id)
VALUES ('BA101','Principles of Management',3,2,2);
INSERT INTO courses(course_code, course_name, credit_hours, department_id, faculty_id)
VALUES ('EE101','Basic Electronics',3,3,3);

INSERT INTO attendance(student_id, course_id, attendance_date, attendance_status)
VALUES (1,1,DATE '2026-12-01','PRESENT');
INSERT INTO attendance(student_id, course_id, attendance_date, attendance_status)
VALUES (2,1,DATE '2026-12-01','ABSENT');
INSERT INTO attendance(student_id, course_id, attendance_date, attendance_status)
VALUES (1,1,DATE '2026-12-02','PRESENT');
INSERT INTO attendance(student_id, course_id, attendance_date, attendance_status)
VALUES (3,2,DATE '2026-12-01','PRESENT');

INSERT INTO exams(course_id, exam_title, exam_date, total_marks)
VALUES (1,'Midterm Examination',DATE '2026-12-10',100);
INSERT INTO exams(course_id, exam_title, exam_date, total_marks)
VALUES (2,'Midterm Examination',DATE '2026-12-11',100);

INSERT INTO results(exam_id, student_id, obtained_marks, grade) VALUES (1,1,85,'A');
INSERT INTO results(exam_id, student_id, obtained_marks, grade) VALUES (1,2,72,'B');
INSERT INTO results(exam_id, student_id, obtained_marks, grade) VALUES (2,3,78,'B');

COMMIT;
PROMPT Sample university records inserted.
