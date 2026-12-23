require("dotenv").config();
const bcrypt = require("bcryptjs");
const { getConnection } = require("./db");

(async () => {
  let conn;
  try {
    const username = process.env.ACCOUNT_USERNAME;
    const password = process.env.ACCOUNT_PASSWORD;
    const role = String(process.env.ACCOUNT_ROLE || "").toUpperCase();
    const recordKey = process.env.ACCOUNT_RECORD_KEY;
    if (!username || !password || !["FACULTY", "STUDENT"].includes(role) || !recordKey) {
      throw new Error("Set ACCOUNT_USERNAME, ACCOUNT_PASSWORD, ACCOUNT_ROLE (FACULTY or STUDENT), and ACCOUNT_RECORD_KEY in backend/.env.");
    }
    if (password.length < 12) throw new Error("Use an account password of at least 12 characters.");
    conn = await getConnection();
    const lookup = role === "FACULTY"
      ? await conn.execute("SELECT faculty_id AS record_id FROM faculty WHERE employee_no = :recordKey", { recordKey })
      : await conn.execute("SELECT student_id AS record_id FROM students WHERE roll_no = :recordKey", { recordKey });
    if (!lookup.rows.length) throw new Error("No matching " + role.toLowerCase() + " record was found.");
    const hash = await bcrypt.hash(password, 12);
    const idColumn = role === "FACULTY" ? "faculty_id" : "student_id";
    const otherColumn = role === "FACULTY" ? "student_id" : "faculty_id";
    await conn.execute(
      `MERGE INTO app_users u
       USING (SELECT :username username FROM dual) s ON (u.username = s.username)
       WHEN MATCHED THEN UPDATE SET u.password_hash = :hash, u.role_name = :role,
         u.${idColumn} = :recordId, u.${otherColumn} = NULL, u.is_active = 'Y'
       WHEN NOT MATCHED THEN INSERT (username, password_hash, role_name, ${idColumn}, is_active)
         VALUES (:username, :hash, :role, :recordId, 'Y')`,
      { username, hash, role, recordId: lookup.rows[0].RECORD_ID },
      { autoCommit: true }
    );
    console.log(role + " account provisioned for " + recordKey + ".");
  } catch (error) {
    console.error("Account provisioning failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (conn) await conn.close();
  }
})();

