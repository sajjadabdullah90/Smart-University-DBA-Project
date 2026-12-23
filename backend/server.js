require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getConnection } = require("./db");
const { requireAuth, requireAdmin } = require("./auth");

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

// Convert native HTML date-picker values (YYYY-MM-DD) to Oracle DATE binds.
// Passing the ISO string directly lets Oracle apply NLS_DATE_FORMAT, which can
// differ between machines/sessions and cause ORA-01861.
const DATE_FIELDS = new Set(["admission_date", "attendance_date", "exam_date"]);
function normalizeDateBind(field, value) {
  if (!DATE_FIELDS.has(field) || value === null || value === undefined || value === "") return value;
  if (value instanceof Date) return value;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Invalid date for ${field}. Choose a date from the calendar.`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Invalid calendar date for ${field}.`);
  }
  return date;
}

const resources = {
  students: {
    table: "students",
    columns: ["student_id","roll_no","first_name","last_name","email","phone","gender","admission_date","department_id","status"],
    select: `SELECT s.student_id, s.roll_no, s.first_name, s.last_name, s.email, s.phone, s.gender, s.admission_date, s.department_id, s.status, d.department_name, n.region_name AS campus_location, n.node_code FROM students s LEFT JOIN departments d ON d.department_id = s.department_id LEFT JOIN department_node_allocation a ON a.department_id = d.department_id LEFT JOIN logical_database_nodes n ON n.node_code = a.node_code ORDER BY s.student_id`,
    required: ["roll_no","first_name","last_name","email","department_id"],
    order: "student_id"
  },
  faculty: {
    table: "faculty",
    columns: ["faculty_id","employee_no","first_name","last_name","email","phone","designation","department_id"],
    select: `SELECT f.faculty_id, f.employee_no, f.first_name, f.last_name, f.email, f.phone, f.designation, f.department_id, d.department_name, n.region_name AS campus_location, n.node_code FROM faculty f LEFT JOIN departments d ON d.department_id = f.department_id LEFT JOIN department_node_allocation a ON a.department_id = d.department_id LEFT JOIN logical_database_nodes n ON n.node_code = a.node_code ORDER BY f.faculty_id`,
    required: ["employee_no","first_name","last_name","email","department_id"],
    order: "faculty_id"
  },
  departments: {
    table: "departments",
    columns: ["department_id","department_name","office_location"],
    select: `SELECT d.department_id, d.department_name, d.office_location, n.region_name AS campus_location, n.node_code FROM departments d LEFT JOIN department_node_allocation a ON a.department_id = d.department_id LEFT JOIN logical_database_nodes n ON n.node_code = a.node_code ORDER BY d.department_id`,
    required: ["department_name"],
    order: "department_id"
  },
  courses: {
    table: "courses",
    columns: ["course_id","course_code","course_name","credit_hours","department_id","faculty_id"],
    select: `SELECT c.course_id, c.course_code, c.course_name, c.credit_hours, c.department_id, c.faculty_id, d.department_name, n.region_name AS campus_location, n.node_code FROM courses c LEFT JOIN departments d ON d.department_id = c.department_id LEFT JOIN department_node_allocation a ON a.department_id = d.department_id LEFT JOIN logical_database_nodes n ON n.node_code = a.node_code ORDER BY c.course_id`,
    required: ["course_code","course_name","department_id"],
    order: "course_id"
  },
  attendance: {
    table: "attendance",
    columns: ["attendance_id","student_id","course_id","attendance_date","attendance_status"],
    required: ["student_id","course_id","attendance_status"],
    order: "attendance_id"
  },
  exams: {
    table: "exams",
    columns: ["exam_id","course_id","exam_title","exam_date","total_marks"],
    required: ["course_id","exam_title","exam_date"],
    order: "exam_id"
  },
  results: {
    table: "results",
    columns: ["result_id","exam_id","student_id","obtained_marks","grade"],
    required: ["exam_id","student_id","obtained_marks"],
    order: "result_id"
  }
};

app.get("/api/health", async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute("SELECT 'CONNECTED' AS status FROM dual");
    res.json({ api: "OK", database: r.rows[0].STATUS });
  } catch (e) {
    res.status(500).json({ api: "OK", database: "ERROR", detail: e.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ message: "Username and password required." });
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      "SELECT user_id, username, password_hash, role_name, faculty_id, student_id, is_active FROM app_users WHERE username = :username",
      { username }
    );
    const user = result.rows[0];
    if (!user || user.IS_ACTIVE !== "Y" || !(await bcrypt.compare(password, user.PASSWORD_HASH))) {
      return res.status(401).json({ message: "Invalid username or password." });
    }
    if (user.ROLE_NAME === "FACULTY" && !user.FACULTY_ID) {
      return res.status(403).json({ message: "Faculty account is not linked to a faculty record." });
    }
    if (user.ROLE_NAME === "STUDENT" && !user.STUDENT_ID) {
      return res.status(403).json({ message: "Student account is not linked to a student record." });
    }
    const token = jwt.sign({
      id: user.USER_ID, username: user.USERNAME, role: user.ROLE_NAME,
      facultyId: user.FACULTY_ID || null, studentId: user.STUDENT_ID || null
    }, process.env.JWT_SECRET, { expiresIn: "8h" });
    res.json({ token, user: { username: user.USERNAME, role: user.ROLE_NAME } });
  } catch (e) {
    res.status(500).json({ message: e.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.use("/api", requireAuth);

// Return the identity stored in the verified JWT. The frontend uses this
// endpoint to restore a session without trusting unverified local storage.
app.get("/api/auth/me", (req, res) => {
  res.json({
    user: {
      username: req.user.username,
      role: req.user.role
    }
  });
});

app.get("/api/me/summary", async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    if (req.user.role === "STUDENT" && req.user.studentId) {
      const result = await conn.execute(`SELECT s.student_id, s.roll_no, s.first_name, s.last_name,
        d.department_name,
        (SELECT COUNT(*) FROM attendance a WHERE a.student_id=s.student_id) AS attendance_sessions,
        (SELECT COUNT(*) FROM attendance a WHERE a.student_id=s.student_id AND a.attendance_status='PRESENT') AS present_sessions,
        (SELECT COUNT(*) FROM results r WHERE r.student_id=s.student_id) AS graded_exams,
        (SELECT NVL(ROUND(AVG(100*r.obtained_marks/NULLIF(e.total_marks,0)),2),0)
           FROM results r JOIN exams e ON e.exam_id=r.exam_id WHERE r.student_id=s.student_id) AS average_percentage
        FROM students s JOIN departments d ON d.department_id=s.department_id
        WHERE s.student_id=:id`, { id: Number(req.user.studentId) });
      if (!result.rows.length) return res.status(404).json({ message: "Linked student record not found." });
      return res.json({ role: "STUDENT", profile: result.rows[0] });
    }
    if (req.user.role === "FACULTY" && req.user.facultyId) {
      const result = await conn.execute(`SELECT f.faculty_id, f.employee_no, f.first_name, f.last_name,
        d.department_name, (SELECT COUNT(*) FROM courses c WHERE c.faculty_id=f.faculty_id) AS assigned_courses,
        (SELECT COUNT(*) FROM attendance a JOIN courses c ON c.course_id=a.course_id WHERE c.faculty_id=f.faculty_id) AS attendance_sessions
        FROM faculty f JOIN departments d ON d.department_id=f.department_id
        WHERE f.faculty_id=:id`, { id: Number(req.user.facultyId) });
      if (!result.rows.length) return res.status(404).json({ message: "Linked faculty record not found." });
      return res.json({ role: "FACULTY", profile: result.rows[0] });
    }
    return res.status(403).json({ message: "This personal summary is for linked faculty or student accounts." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.get("/api/dashboard", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const sql = `SELECT
      (SELECT COUNT(*) FROM students) total_students,
      (SELECT COUNT(*) FROM faculty) total_faculty,
      (SELECT COUNT(*) FROM departments) total_departments,
      (SELECT COUNT(*) FROM courses) total_courses,
      (SELECT COUNT(*) FROM audit_logs) total_audit_logs
      FROM dual`;
    const r = await conn.execute(sql);
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ message: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get("/api/reports/enrollment", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute("SELECT * FROM vw_department_enrollment ORDER BY department_name");
    res.json(r.rows);
  } catch (e) { res.status(500).json({ message: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get("/api/reports/academic", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const attendance = await conn.execute(`SELECT
      c.course_id, c.course_name,
      COUNT(a.attendance_id) AS total_sessions,
      NVL(SUM(CASE WHEN a.attendance_status = 'PRESENT' THEN 1 ELSE 0 END), 0) AS present_count,
      NVL(SUM(CASE WHEN a.attendance_status = 'ABSENT' THEN 1 ELSE 0 END), 0) AS absent_count,
      NVL(ROUND(100 * SUM(CASE WHEN a.attendance_status = 'PRESENT' THEN 1 ELSE 0 END)
        / NULLIF(COUNT(a.attendance_id), 0), 2), 0) AS attendance_rate
      FROM courses c
      LEFT JOIN attendance a ON a.course_id = c.course_id
      GROUP BY c.course_id, c.course_name
      ORDER BY c.course_name`);
    const facultyWorkload = await conn.execute(`SELECT
      f.faculty_id, f.employee_no, f.first_name, f.last_name,
      d.department_name, COUNT(c.course_id) AS assigned_courses,
      NVL(SUM(c.credit_hours), 0) AS total_credit_hours
      FROM faculty f
      LEFT JOIN departments d ON d.department_id = f.department_id
      LEFT JOIN courses c ON c.faculty_id = f.faculty_id
      GROUP BY f.faculty_id, f.employee_no, f.first_name, f.last_name, d.department_name
      ORDER BY f.last_name, f.first_name`);
    const performance = await conn.execute(`SELECT
      e.exam_id, e.exam_title, e.exam_date, c.course_name,
      COUNT(r.result_id) AS students_graded,
      NVL(ROUND(AVG(100 * r.obtained_marks / NULLIF(e.total_marks, 0)), 2), 0) AS average_percentage,
      NVL(ROUND(MAX(100 * r.obtained_marks / NULLIF(e.total_marks, 0)), 2), 0) AS highest_percentage
      FROM exams e
      JOIN courses c ON c.course_id = e.course_id
      LEFT JOIN results r ON r.exam_id = e.exam_id
      GROUP BY e.exam_id, e.exam_title, e.exam_date, c.course_name
      ORDER BY e.exam_date DESC, e.exam_title`);
    res.json({
      attendance: attendance.rows,
      facultyWorkload: facultyWorkload.rows,
      performance: performance.rows
    });
  } catch (e) {
    res.status(500).json({ message: "Unable to generate academic reports." });
  } finally {
    if (conn) await conn.close();
  }
});

app.get("/api/dba", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const counts = await conn.execute(`SELECT
      (SELECT COUNT(*) FROM user_tables) table_count,
      (SELECT COUNT(*) FROM user_indexes) index_count,
      (SELECT COUNT(*) FROM audit_logs) audit_count
      FROM dual`);
    const audit = await conn.execute(
      "SELECT audit_id, table_name, action_name, record_key, action_by, action_date, details FROM audit_logs ORDER BY audit_id DESC FETCH FIRST 10 ROWS ONLY"
    );
    const objects = await conn.execute(`SELECT object_name, status
      FROM user_objects
      WHERE object_name IN (
        'MV_DEPARTMENT_ENROLLMENT', 'STUDENT_PROFILE_OT',
        'STUDENT_PROFILE_OBJECTS', 'ATTENDANCE_PARTITION_DEMO',
        'STG_STUDENT_IMPORT', 'PR_ETL_MERGE_STUDENTS',
        'PKG_UNIVERSITY_OPS', 'TRG_FACULTY_AUDIT',
        'TRG_ATTENDANCE_AUDIT', 'TRG_EXAMS_AUDIT', 'TRG_RESULTS_AUDIT',
        'LOGICAL_DATABASE_NODES', 'DEPARTMENT_NODE_ALLOCATION',
        'STUDENT_REPLICA', 'PR_REFRESH_STUDENT_REPLICA', 'VW_STUDENT_HORIZONTAL_FRAGMENTS',
        'VW_STUDENT_IDENTITY_FRAGMENT', 'VW_STUDENT_CONTACT_FRAGMENT'
      )`);
    const installed = new Set(objects.rows
      .filter(item => item.STATUS === "VALID")
      .map(item => item.OBJECT_NAME));
    res.json({
      ...counts.rows[0],
      database: "Oracle 21c XE / XEPDB1",
      logical_nodes: installed.has("LOGICAL_DATABASE_NODES") ? 3 : 1,
      fragmentation: installed.has("VW_STUDENT_HORIZONTAL_FRAGMENTS") ? "Logical horizontal/vertical views installed" : "Not configured",
      replication: installed.has("STUDENT_REPLICA") ? "Local student replica installed" : "Not configured",
      audit: audit.rows,
      features: {
        materializedView: installed.has("MV_DEPARTMENT_ENROLLMENT"),
        objectType: installed.has("STUDENT_PROFILE_OT") && installed.has("STUDENT_PROFILE_OBJECTS"),
        partitioning: installed.has("ATTENDANCE_PARTITION_DEMO"),
        etl: installed.has("STG_STUDENT_IMPORT") && installed.has("PR_ETL_MERGE_STUDENTS"),
        plsqlPackage: installed.has("PKG_UNIVERSITY_OPS"),
        auditTriggers: ["TRG_FACULTY_AUDIT", "TRG_ATTENDANCE_AUDIT", "TRG_EXAMS_AUDIT", "TRG_RESULTS_AUDIT"]
          .every(name => installed.has(name)),
        distribution: installed.has("LOGICAL_DATABASE_NODES")
          && installed.has("DEPARTMENT_NODE_ALLOCATION")
          && installed.has("VW_STUDENT_HORIZONTAL_FRAGMENTS"),
        replication: installed.has("STUDENT_REPLICA") && installed.has("PR_REFRESH_STUDENT_REPLICA")
      }
    });
  } catch (e) { res.status(500).json({ message: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.get("/api/dba/distribution", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const nodes = await conn.execute(`SELECT n.node_code, n.node_name, n.region_name,
      n.node_status, COUNT(f.student_id) AS student_records
      FROM logical_database_nodes n
      LEFT JOIN vw_student_horizontal_fragments f ON f.node_code = n.node_code
      GROUP BY n.node_code, n.node_name, n.region_name, n.node_status
      ORDER BY n.node_code`);
    const vertical = await conn.execute(`SELECT
      (SELECT COUNT(*) FROM vw_student_identity_fragment) AS identity_records,
      (SELECT COUNT(*) FROM vw_student_contact_fragment) AS contact_records
      FROM dual`);
    const replica = await conn.execute(`SELECT COUNT(*) AS replica_records,
      MAX(last_synced_at) AS last_synced_at FROM student_replica`);
    res.json({
      configured: true,
      mode: "Logical campus simulation on one Oracle instance",
      nodes: nodes.rows,
      vertical: vertical.rows[0],
      replica: replica.rows[0]
    });
  } catch (_error) {
    res.json({
      configured: false,
      mode: "Not configured",
      message: "Run database/08_logical_distribution_demo.sql as UNIVERSITY_APP to configure the logical-node demonstration."
    });
  } finally {
    if (conn) await conn.close();
  }
});

app.post("/api/dba/actions/mview-refresh", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const check = await conn.execute("SELECT COUNT(*) AS object_count FROM user_mviews WHERE mview_name = 'MV_DEPARTMENT_ENROLLMENT'");
    if (!check.rows[0].OBJECT_COUNT) return res.status(409).json({ message: "MV_DEPARTMENT_ENROLLMENT is not installed in this schema." });
    await conn.execute("BEGIN DBMS_MVIEW.REFRESH('MV_DEPARTMENT_ENROLLMENT', 'C'); END;");
    res.json({ message: "Department enrollment materialized view refreshed." });
  } catch (e) { res.status(500).json({ message: e.message }); }
  finally { if (conn) await conn.close(); }
});

app.post("/api/dba/actions/replica-refresh", requireAdmin, async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const check = await conn.execute("SELECT COUNT(*) AS object_count FROM user_objects WHERE object_name = 'PR_REFRESH_STUDENT_REPLICA' AND object_type = 'PROCEDURE' AND status = 'VALID'");
    if (!check.rows[0].OBJECT_COUNT) return res.status(409).json({ message: "The student replica refresh procedure is not installed." });
    await conn.execute("BEGIN pr_refresh_student_replica; END;");
    await conn.commit();
    res.json({ message: "Student replica refreshed and committed." });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ message: e.message });
  } finally { if (conn) await conn.close(); }
});

app.get("/api/dba/performance", requireAdmin, async (_req, res) => {
  let conn;
  const definitions = [
    {
      id: "SU_ENROLLMENT",
      label: "Department enrollment aggregation",
      sql: "SELECT d.department_name, COUNT(s.student_id) AS total_students FROM departments d LEFT JOIN students s ON s.department_id=d.department_id GROUP BY d.department_name"
    },
    {
      id: "SU_ATTENDANCE",
      label: "Course attendance aggregation",
      sql: "SELECT c.course_name, COUNT(a.attendance_id) AS total_sessions FROM courses c LEFT JOIN attendance a ON a.course_id=c.course_id GROUP BY c.course_name"
    },
    {
      id: "SU_EXAM_RESULTS",
      label: "Examination performance aggregation",
      sql: "SELECT e.exam_title, COUNT(r.result_id) AS graded_students, AVG(r.obtained_marks) AS average_marks FROM exams e LEFT JOIN results r ON r.exam_id=e.exam_id GROUP BY e.exam_title"
    }
  ];
  try {
    conn = await getConnection();
    const plans = [];
    for (const item of definitions) {
      await conn.execute("DELETE FROM plan_table WHERE statement_id = :id", { id: item.id });
      await conn.execute(`EXPLAIN PLAN SET STATEMENT_ID = '${item.id}' FOR ${item.sql}`);
      const result = await conn.execute(
        "SELECT plan_table_output FROM TABLE(DBMS_XPLAN.DISPLAY('PLAN_TABLE', :id, 'BASIC +COST +BYTES'))",
        { id: item.id }
      );
      plans.push({ id: item.id, label: item.label, lines: result.rows.map(row => row.PLAN_TABLE_OUTPUT) });
    }
    await conn.commit();
    res.json({ plans, note: "Estimated execution plans only; the statements above were not executed by EXPLAIN PLAN." });
  } catch (error) {
    if (conn) await conn.rollback();
    res.status(409).json({
      message: "Query-plan metadata is unavailable. Run database/12_query_plan_setup.sql as UNIVERSITY_APP from SQL*Plus, then retry.",
      detail: error.message
    });
  } finally {
    if (conn) await conn.close();
  }
});

app.get("/api/dba/operations", requireAdmin, async (_req, res) => {
  let conn;
  const operations = { dataPumpJobs: [], materializedViews: [], indexes: [], warnings: [] };
  try {
    conn = await getConnection();
    try {
      const jobs = await conn.execute(`SELECT job_name, operation, job_mode, state, attached_sessions FROM user_datapump_jobs ORDER BY job_name`);
      operations.dataPumpJobs = jobs.rows;
    } catch (_error) { operations.warnings.push("Data Pump job metadata is not available to this schema."); }
    try {
      const views = await conn.execute(`SELECT mview_name, refresh_mode, refresh_method, last_refresh_type, last_refresh_date, staleness FROM user_mviews ORDER BY mview_name`);
      operations.materializedViews = views.rows;
    } catch (_error) { operations.warnings.push("Materialized-view metadata is not available."); }
    try {
      const indexes = await conn.execute(`SELECT index_name, table_name, status, uniqueness, last_analyzed FROM user_indexes ORDER BY table_name, index_name`);
      operations.indexes = indexes.rows;
    } catch (_error) { operations.warnings.push("Index metadata is not available."); }
    res.json(operations);
  } catch (_error) { res.status(500).json({ message: "Unable to connect to Oracle operations metadata." }); }
  finally { if (conn) await conn.close(); }
});

// Administrator ETL import: accepts a validated JSON batch and runs the existing
// PL/SQL merge procedure. The transaction is committed only after the merge succeeds.
app.post("/api/dba/etl/import", requireAdmin, async (req, res) => {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500) {
    return res.status(400).json({ message: "Provide between 1 and 500 student rows." });
  }
  const batchId = require("crypto").randomUUID().replaceAll("-", "").slice(0, 32);
  const normalized = [];
  try {
    for (const [index, row] of rows.entries()) {
      if (!row || !row.roll_no || !row.first_name || !row.last_name || !row.email || !row.department_id) {
        throw new Error(`Row ${index + 1}: roll_no, first_name, last_name, email and department_id are required.`);
      }
      if (!/^\S+@\S+\.\S+$/.test(String(row.email))) throw new Error(`Row ${index + 1}: invalid email.`);
      const admissionDate = row.admission_date ? normalizeDateBind("admission_date", row.admission_date) : new Date();
      normalized.push({
        load_batch_id: batchId,
        roll_no: String(row.roll_no).trim(),
        first_name: String(row.first_name).trim(),
        last_name: String(row.last_name).trim(),
        email: String(row.email).trim(),
        phone: row.phone || null,
        gender: row.gender || null,
        admission_date: admissionDate,
        department_id: Number(row.department_id),
        status: row.status || "ACTIVE"
      });
    }
    if (normalized.some(row => !Number.isInteger(row.department_id) || row.department_id < 1)) {
      throw new Error("Every department_id must be a positive integer.");
    }
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
  let conn;
  try {
    conn = await getConnection();
    await conn.executeMany(
      `INSERT INTO stg_student_import
       (load_batch_id, roll_no, first_name, last_name, email, phone, gender, admission_date, department_id, status)
       VALUES (:load_batch_id, :roll_no, :first_name, :last_name, :email, :phone, :gender, :admission_date, :department_id, :status)`,
      normalized,
      { autoCommit: false }
    );
    await conn.execute("BEGIN pr_etl_merge_students(:batchId); END;", { batchId });
    await conn.commit();
    res.status(201).json({ message: "ETL batch staged and merged successfully.", batchId, rowsProcessed: normalized.length });
  } catch (error) {
    if (conn) await conn.rollback();
    res.status(500).json({ message: "ETL batch failed; database changes were rolled back.", detail: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

// Generic CRUD endpoints. Identifiers are restricted to the fixed resource whitelist.
const facultyManagedResources = new Set(["attendance", "exams", "results"]);

async function facultyOwnsCourse(conn, courseId, facultyId) {
  const result = await conn.execute(
    "SELECT COUNT(*) AS TOTAL FROM courses WHERE course_id = :courseId AND faculty_id = :facultyId",
    { courseId: Number(courseId), facultyId: Number(facultyId) }
  );
  return Number(result.rows[0]?.TOTAL || 0) > 0;
}

async function facultyOwnsExam(conn, examId, facultyId) {
  const result = await conn.execute(
    `SELECT COUNT(*) AS TOTAL FROM exams e JOIN courses c ON c.course_id=e.course_id
     WHERE e.exam_id=:examId AND c.faculty_id=:facultyId`,
    { examId: Number(examId), facultyId: Number(facultyId) }
  );
  return Number(result.rows[0]?.TOTAL || 0) > 0;
}

async function studentBelongsToFacultyCourseDepartment(conn, studentId, courseId, facultyId) {
  const result = await conn.execute(
    `SELECT COUNT(*) AS TOTAL FROM students s JOIN courses c ON c.department_id=s.department_id
     WHERE s.student_id=:studentId AND c.course_id=:courseId AND c.faculty_id=:facultyId`,
    { studentId: Number(studentId), courseId: Number(courseId), facultyId: Number(facultyId) }
  );
  return Number(result.rows[0]?.TOTAL || 0) > 0;
}

async function validateFacultyAcademicRecord(conn, resource, data, facultyId) {
  if (resource === "attendance" || resource === "exams") {
    if (!await facultyOwnsCourse(conn, data.course_id, facultyId)) {
      return "You can only manage records for courses assigned to you.";
    }
  }
  if (resource === "attendance" &&
      !await studentBelongsToFacultyCourseDepartment(conn, data.student_id, data.course_id, facultyId)) {
    return "Select a student from the department offering your assigned course.";
  }
  if (resource === "results") {
    if (!await facultyOwnsExam(conn, data.exam_id, facultyId)) {
      return "You can only enter or update results for examinations in your assigned courses.";
    }
    const exam = await conn.execute("SELECT course_id FROM exams WHERE exam_id=:examId", { examId: Number(data.exam_id) });
    if (!exam.rows[0] || !await studentBelongsToFacultyCourseDepartment(conn, data.student_id, exam.rows[0].COURSE_ID, facultyId)) {
      return "Select a student from the department offering your assigned course.";
    }
  }
  return null;
}

app.get("/api/:resource", async (req, res) => {
  const cfg = resources[req.params.resource];
  if (!cfg) return res.status(404).json({ message: "Unknown resource." });
  const role = req.user?.role;
  const facultyId = Number(req.user?.facultyId);
  const studentId = Number(req.user?.studentId);
  if (role === "FACULTY" && !facultyId) return res.status(403).json({ message: "Faculty account is not linked to a faculty record." });
  if (role === "STUDENT" && !studentId) return res.status(403).json({ message: "Student account is not linked to a student record." });

  // Remove the complete trailing ORDER BY clause before adding a role predicate.
  // This avoids malformed SQL when a SELECT has a multi-column sort expression.
  let sql = cfg.select || `SELECT ${cfg.columns.join(",")} FROM ${cfg.table} ORDER BY ${cfg.order}`;
  const binds = {};
  const stripOrderBy = value => value.replace(/\s+ORDER\s+BY[\s\S]*$/i, "");
  if (role === "FACULTY") {
    const scopes = {
      faculty: "faculty_id = :facultyId",
      courses: "faculty_id = :facultyId",
      attendance: "course_id IN (SELECT course_id FROM courses WHERE faculty_id = :facultyId)",
      exams: "course_id IN (SELECT course_id FROM courses WHERE faculty_id = :facultyId)",
      results: "exam_id IN (SELECT e.exam_id FROM exams e JOIN courses c ON c.course_id=e.course_id WHERE c.faculty_id = :facultyId)",
      students: "s.department_id IN (SELECT DISTINCT department_id FROM courses WHERE faculty_id = :facultyId)"
    };
    const predicate = scopes[req.params.resource];
    if (!predicate) return res.status(403).json({ message: "This module is not available to faculty accounts." });
    sql = stripOrderBy(sql) + " WHERE " + predicate + " ORDER BY " + cfg.order;
    binds.facultyId = facultyId;
  } else if (role === "STUDENT") {
    const scopes = {
      students: "student_id = :studentId",
      attendance: "student_id = :studentId",
      results: "student_id = :studentId",
      exams: "course_id IN (SELECT DISTINCT course_id FROM attendance WHERE student_id = :studentId UNION SELECT DISTINCT e.course_id FROM results r JOIN exams e ON e.exam_id=r.exam_id WHERE r.student_id = :studentId)",
      courses: "course_id IN (SELECT DISTINCT course_id FROM attendance WHERE student_id = :studentId UNION SELECT DISTINCT e.course_id FROM results r JOIN exams e ON e.exam_id=r.exam_id WHERE r.student_id = :studentId)"
    };
    const predicate = scopes[req.params.resource];
    if (!predicate) return res.status(403).json({ message: "This module is not available to student accounts." });
    sql = stripOrderBy(sql) + " WHERE " + predicate + " ORDER BY " + cfg.order;
    binds.studentId = studentId;
  }
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(sql, binds);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.post("/api/:resource", async (req, res) => {
  const resource = req.params.resource;
  const cfg = resources[resource];
  if (!cfg) return res.status(404).json({ message: "Unknown resource." });
  const isAdmin = req.user?.role === "ADMIN";
  const isFacultyManager = req.user?.role === "FACULTY" && facultyManagedResources.has(resource);
  if (!isAdmin && !isFacultyManager) return res.status(403).json({ message: "You do not have permission to create this record." });
  const data = req.body || {};
  const fields = cfg.columns.filter(column => column !== cfg.columns[0] && data[column] !== undefined && data[column] !== "");
  const missing = cfg.required.filter(column => data[column] === undefined || data[column] === "");
  if (missing.length) return res.status(400).json({ message: `Required fields: ${missing.join(", ")}` });
  if (!fields.length) return res.status(400).json({ message: "No values supplied." });
  let conn;
  try {
    conn = await getConnection();
    if (isFacultyManager) {
      const ownershipError = await validateFacultyAcademicRecord(conn, resource, data, req.user.facultyId);
      if (ownershipError) return res.status(403).json({ message: ownershipError });
    }
    const binds = {};
    try {
      fields.forEach((field, index) => { binds[`v${index}`] = normalizeDateBind(field, data[field]); });
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
    const sql = `INSERT INTO ${cfg.table} (${fields.join(",")}) VALUES (${fields.map((_, index) => `:v${index}`).join(",")})`;
    await conn.execute(sql, binds, { autoCommit: true });
    res.status(201).json({ message: "Record created." });
  } catch (error) {
    res.status(400).json({ message: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.put("/api/:resource/:id", async (req, res) => {
  const resource = req.params.resource;
  const cfg = resources[resource];
  if (!cfg) return res.status(404).json({ message: "Unknown resource." });
  const isAdmin = req.user?.role === "ADMIN";
  const isFacultyManager = req.user?.role === "FACULTY" && facultyManagedResources.has(resource);
  if (!isAdmin && !isFacultyManager) return res.status(403).json({ message: "You do not have permission to update this record." });
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid record ID." });
  let conn;
  try {
    conn = await getConnection();
    const currentResult = await conn.execute(
      `SELECT ${cfg.columns.join(",")} FROM ${cfg.table} WHERE ${cfg.columns[0]}=:id`,
      { id }
    );
    const current = currentResult.rows[0];
    if (!current) return res.status(404).json({ message: "Record not found." });
    const data = { ...current, ...(req.body || {}) };
    if (isFacultyManager) {
      const ownershipError = await validateFacultyAcademicRecord(conn, resource, data, req.user.facultyId);
      if (ownershipError) return res.status(403).json({ message: ownershipError });
    }
    const fields = cfg.columns.filter(column => column !== cfg.columns[0] && req.body?.[column] !== undefined);
    if (!fields.length) return res.status(400).json({ message: "No editable values supplied." });
    const missing = cfg.required.filter(column => data[column] === undefined || data[column] === null || data[column] === "");
    if (missing.length) return res.status(400).json({ message: `Required fields: ${missing.join(", ")}` });
    const binds = { id };
    try {
      fields.forEach((field, index) => { binds[`v${index}`] = normalizeDateBind(field, data[field]); });
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }
    const assignments = fields.map((field, index) => `${field}=:v${index}`).join(", ");
    const result = await conn.execute(
      `UPDATE ${cfg.table} SET ${assignments} WHERE ${cfg.columns[0]}=:id`,
      binds,
      { autoCommit: true }
    );
    if (!result.rowsAffected) return res.status(404).json({ message: "Record not found." });
    res.json({ message: "Record updated." });
  } catch (error) {
    res.status(400).json({ message: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.delete("/api/:resource/:id", requireAdmin, async (req, res) => {
  const cfg = resources[req.params.resource];
  if (!cfg) return res.status(404).json({ message: "Unknown resource." });
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(`DELETE FROM ${cfg.table} WHERE ${cfg.columns[0]} = :id`,
      { id: Number(req.params.id) }, { autoCommit: true });
    if (!result.rowsAffected) return res.status(404).json({ message: "Record not found." });
    res.json({ message: "Record deleted." });
  } catch (error) {
    res.status(400).json({ message: error.message });
  } finally {
    if (conn) await conn.close();
  }
});

app.listen(process.env.PORT || 5000, () =>
  console.log(`API running on http://localhost:${process.env.PORT || 5000}`)
);

