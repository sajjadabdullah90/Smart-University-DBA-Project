require("dotenv").config();
const bcrypt = require("bcryptjs");
const { getConnection } = require("./db");

(async () => {
  let conn;
  try {
    conn = await getConnection();
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) throw new Error("ADMIN_PASSWORD is required");
    const hash = await bcrypt.hash(adminPassword, 10);
    await conn.execute(
      `MERGE INTO app_users u
       USING (SELECT :username username FROM dual) s
       ON (u.username = s.username)
       WHEN MATCHED THEN UPDATE SET u.password_hash = :hash, u.role_name = 'ADMIN', u.is_active = 'Y'
       WHEN NOT MATCHED THEN INSERT (username, password_hash, role_name, is_active)
       VALUES (:username, :hash, 'ADMIN', 'Y')`,
      { username: "admin", hash },
      { autoCommit: true },
    );
    console.log("Demo admin ready: username=admin");
  } catch (e) {
    console.error("Could not seed admin:", e.message);
    process.exitCode = 1;
  } finally {
    if (conn) await conn.close();
  }
})();

