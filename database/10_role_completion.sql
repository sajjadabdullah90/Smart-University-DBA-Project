-- Proposal completion migration: linked STUDENT accounts and enforced role mapping.
-- Run once as UNIVERSITY_APP after database/02_schema.sql.
SET SERVEROUTPUT ON;

DECLARE
  v_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO v_count FROM user_tab_columns
   WHERE table_name = 'APP_USERS' AND column_name = 'STUDENT_ID';
  IF v_count = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE app_users ADD (student_id NUMBER)';
  END IF;

  SELECT COUNT(*) INTO v_count FROM user_constraints
   WHERE table_name = 'APP_USERS' AND constraint_name = 'FK_USER_STUDENT';
  IF v_count = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE app_users ADD CONSTRAINT fk_user_student FOREIGN KEY (student_id) REFERENCES students(student_id)';
  END IF;

  SELECT COUNT(*) INTO v_count FROM user_constraints
   WHERE table_name = 'APP_USERS' AND constraint_name = 'UQ_USER_STUDENT';
  IF v_count = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE app_users ADD CONSTRAINT uq_user_student UNIQUE (student_id)';
  END IF;

  SELECT COUNT(*) INTO v_count FROM user_constraints
   WHERE table_name = 'APP_USERS' AND constraint_name = 'CHK_USER_ROLE';
  IF v_count > 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE app_users DROP CONSTRAINT chk_user_role';
  END IF;
  EXECUTE IMMEDIATE q'[ALTER TABLE app_users ADD CONSTRAINT chk_user_role CHECK (role_name IN ('ADMIN','FACULTY','STUDENT'))]';

  DBMS_OUTPUT.PUT_LINE('APP_USERS supports ADMIN, FACULTY and STUDENT with linked records.');
END;
/
COMMIT;

-- Create accounts with: npm run seed:user (set ACCOUNT_USERNAME,
-- ACCOUNT_PASSWORD, ACCOUNT_ROLE and ACCOUNT_RECORD_KEY in backend/.env).
-- FACULTY record key is EMPLOYEE_NO; STUDENT record key is ROLL_NO.
