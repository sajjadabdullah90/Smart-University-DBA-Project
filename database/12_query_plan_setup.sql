-- Install Oracle's standard execution-plan table for the DBA workspace.
-- Run this file ONCE as UNIVERSITY_APP from SQL*Plus while connected to XEPDB1.
-- If PLAN_TABLE already exists in this schema, do not run this file again.
@?/rdbms/admin/utlxplan.sql
PROMPT PLAN_TABLE setup finished. Restart the backend and open the DBA workspace.
PROMPT Use Analyze query plans to inspect estimated operations, cost and bytes.
PROMPT EXPLAIN PLAN does not execute the report queries or measure actual runtime.
