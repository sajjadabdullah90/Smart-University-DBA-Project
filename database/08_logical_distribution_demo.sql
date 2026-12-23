-- Logical distributed-database demonstration for the Smart University system.
-- Run ONCE as UNIVERSITY_APP after 07_advanced_database_features.sql.
-- All nodes are logical locations inside the same Oracle XEPDB1 instance.
-- This is a lab simulation, not physical multi-server distribution or database links.

SET SERVEROUTPUT ON;

PROMPT 1. Registering logical campus database nodes...
CREATE TABLE logical_database_nodes (
  node_code VARCHAR2(20) PRIMARY KEY,
  node_name VARCHAR2(100) NOT NULL,
  region_name VARCHAR2(80) NOT NULL,
  connection_alias VARCHAR2(100) NOT NULL,
  node_status VARCHAR2(12) DEFAULT 'ACTIVE' NOT NULL,
  CONSTRAINT chk_logical_node_status CHECK (node_status IN ('ACTIVE','INACTIVE'))
);

INSERT INTO logical_database_nodes(node_code,node_name,region_name,connection_alias,node_status)
VALUES ('NODE_KHI','Karachi Campus Node','Karachi','LOCAL_XEPDB1','ACTIVE');
INSERT INTO logical_database_nodes(node_code,node_name,region_name,connection_alias,node_status)
VALUES ('NODE_LHR','Lahore Campus Node','Lahore','LOCAL_XEPDB1','ACTIVE');
INSERT INTO logical_database_nodes(node_code,node_name,region_name,connection_alias,node_status)
VALUES ('NODE_ISB','Islamabad Campus Node','Islamabad','LOCAL_XEPDB1','ACTIVE');

PROMPT 2. Allocating departments to logical nodes...
CREATE TABLE department_node_allocation (
  department_id NUMBER PRIMARY KEY,
  node_code VARCHAR2(20) NOT NULL,
  allocated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_alloc_department FOREIGN KEY (department_id) REFERENCES departments(department_id),
  CONSTRAINT fk_alloc_node FOREIGN KEY (node_code) REFERENCES logical_database_nodes(node_code)
);

INSERT INTO department_node_allocation(department_id,node_code)
SELECT department_id,
       CASE MOD(allocation_order - 1, 3)
         WHEN 0 THEN 'NODE_KHI'
         WHEN 1 THEN 'NODE_LHR'
         ELSE 'NODE_ISB'
       END
  FROM (
    SELECT department_id,
           ROW_NUMBER() OVER (ORDER BY department_id) AS allocation_order
      FROM departments
  );

PROMPT 3. Creating horizontal and vertical fragmentation views...
CREATE OR REPLACE VIEW vw_student_horizontal_fragments AS
SELECT s.student_id, s.roll_no, s.first_name, s.last_name, s.email,
       s.phone, s.gender, s.admission_date, s.department_id, s.status,
       a.node_code
  FROM students s
  JOIN department_node_allocation a ON a.department_id = s.department_id;

CREATE OR REPLACE VIEW vw_fragment_node_khi AS
SELECT * FROM vw_student_horizontal_fragments WHERE node_code = 'NODE_KHI';
CREATE OR REPLACE VIEW vw_fragment_node_lhr AS
SELECT * FROM vw_student_horizontal_fragments WHERE node_code = 'NODE_LHR';
CREATE OR REPLACE VIEW vw_fragment_node_isb AS
SELECT * FROM vw_student_horizontal_fragments WHERE node_code = 'NODE_ISB';

CREATE OR REPLACE VIEW vw_student_identity_fragment AS
SELECT student_id, roll_no, first_name, last_name, department_id
  FROM students;

CREATE OR REPLACE VIEW vw_student_contact_fragment AS
SELECT student_id, email, phone, gender
  FROM students;

PROMPT 4. Creating a refreshable student replica...
CREATE TABLE student_replica AS
SELECT student_id, roll_no, first_name, last_name, email, phone, gender,
       admission_date, department_id, status,
       CAST(SYSTIMESTAMP AS TIMESTAMP) AS last_synced_at
  FROM students
 WHERE 1 = 0;
ALTER TABLE student_replica ADD CONSTRAINT pk_student_replica PRIMARY KEY (student_id);

CREATE OR REPLACE PROCEDURE pr_refresh_student_replica
IS
BEGIN
  MERGE INTO student_replica target
  USING (
    SELECT student_id, roll_no, first_name, last_name, email, phone, gender,
           admission_date, department_id, status
      FROM students
  ) source
  ON (target.student_id = source.student_id)
  WHEN MATCHED THEN UPDATE SET
    target.roll_no = source.roll_no,
    target.first_name = source.first_name,
    target.last_name = source.last_name,
    target.email = source.email,
    target.phone = source.phone,
    target.gender = source.gender,
    target.admission_date = source.admission_date,
    target.department_id = source.department_id,
    target.status = source.status,
    target.last_synced_at = SYSTIMESTAMP
  WHEN NOT MATCHED THEN INSERT (
    student_id, roll_no, first_name, last_name, email, phone, gender,
    admission_date, department_id, status, last_synced_at
  ) VALUES (
    source.student_id, source.roll_no, source.first_name, source.last_name,
    source.email, source.phone, source.gender, source.admission_date,
    source.department_id, source.status, SYSTIMESTAMP
  );

  DELETE FROM student_replica replica
   WHERE NOT EXISTS (
     SELECT 1 FROM students source
      WHERE source.student_id = replica.student_id
   );
END;
/

BEGIN
  pr_refresh_student_replica;
END;
/
COMMIT;

PROMPT Logical campus nodes, horizontal/vertical views and student replica are ready.
PROMPT Horizontal fragment summary: SELECT node_code, COUNT(*) FROM vw_student_horizontal_fragments GROUP BY node_code;
PROMPT Vertical reconstruction example: join identity/contact fragments on STUDENT_ID.
PROMPT Refresh replica after source changes: EXEC PR_REFRESH_STUDENT_REPLICA; then COMMIT;
