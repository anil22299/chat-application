// =============================================================================
// fetch_chat_tables.js
// Connects to MySQL, fetches all tables from the 'chat' schema,
// and writes a ready-to-run SQL dump file: chat_schema_export.sql
//
// Usage:  node fetch_chat_tables.js
// Prereq: npm install mysql2
// Output: chat_schema_export.sql  (same directory)
// =============================================================================

import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_CONFIG = {
  host     : "localhost",
  port     : 3306,
  user     : "root",
  password : "Apple#123",
  database : "chat",
};

const OUTPUT_FILE = path.join(__dirname, "chat_schema_export.sql");

// ── helpers ──────────────────────────────────────────────────────────────────

function pad(n, w = 2) { return String(n).padStart(w, "0"); }
function line(char = "-", len = 80) { return char.repeat(len); }

function sqlHeader() {
  const now = new Date();
  const ts  = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} `
            + `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return [
    line("="),
    `-- CHAT SCHEMA — Full SQL Export`,
    `-- Generated : ${ts}`,
    `-- Host      : ${DB_CONFIG.host}:${DB_CONFIG.port}`,
    `-- Database  : ${DB_CONFIG.database}`,
    line("="),
    "",
    "SET FOREIGN_KEY_CHECKS = 0;",
    "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';",
    "SET NAMES utf8mb4;",
    "",
    `CREATE DATABASE IF NOT EXISTS \`chat\``,
    "  CHARACTER SET utf8mb4",
    "  COLLATE utf8mb4_unicode_ci;",
    "",
    "USE `chat`;",
    "",
  ].join("\n");
}

function buildDropBlock(tableNames) {
  const lines = [
    line("-"),
    "-- DROP ALL TABLES (safe re-run)",
    line("-"),
    "",
  ];
  [...tableNames].reverse().forEach(t => {
    lines.push(`DROP TABLE IF EXISTS \`${t}\`;`);
  });
  lines.push("", "");
  return lines.join("\n");
}

function buildCreateTable(tableName, columns, indexes, foreignKeys, comment) {
  const lines = [];

  lines.push(line("-"));
  lines.push(`-- TABLE: ${tableName}`);
  if (comment) lines.push(`-- ${comment}`);
  lines.push(line("-"));
  lines.push(`CREATE TABLE \`${tableName}\` (`);

  // columns
  const colDefs = columns.map((c) => {
    let def = `  \`${c.COLUMN_NAME}\` ${c.COLUMN_TYPE}`;
    if (c.CHARACTER_SET_NAME)          def += ` CHARACTER SET ${c.CHARACTER_SET_NAME}`;
    if (c.COLLATION_NAME && c.COLLATION_NAME !== "utf8mb4_unicode_ci")
                                       def += ` COLLATE ${c.COLLATION_NAME}`;
    if (c.IS_NULLABLE === "NO")        def += " NOT NULL";
    else                               def += " DEFAULT NULL";

    if (c.COLUMN_DEFAULT !== null && c.IS_NULLABLE === "NO") {
      // override the NOT NULL default clause
      const rawDef = c.COLUMN_DEFAULT;
      // already handled above for nullable; for NOT NULL we append
      // strip the NOT NULL trailing and re-add with default
      def = def.replace(" NOT NULL", "");
      if (rawDef === "CURRENT_TIMESTAMP" || rawDef.startsWith("CURRENT_TIMESTAMP")) {
        def += ` NOT NULL DEFAULT ${rawDef}`;
      } else {
        def += ` NOT NULL DEFAULT '${rawDef}'`;
      }
    }

    if (c.EXTRA === "auto_increment")      def += " AUTO_INCREMENT";
    if (c.EXTRA && c.EXTRA.includes("on update CURRENT_TIMESTAMP"))
                                           def += " ON UPDATE CURRENT_TIMESTAMP";
    if (c.COLUMN_COMMENT)                  def += ` COMMENT '${c.COLUMN_COMMENT.replace(/'/g, "\\'")}'`;
    return def;
  });

  // constraints / indexes
  const constraintDefs = [];

  // primary key
  const pkCols = columns.filter(c => c.COLUMN_KEY === "PRI").map(c => `\`${c.COLUMN_NAME}\``);
  if (pkCols.length) constraintDefs.push(`  PRIMARY KEY (${pkCols.join(", ")})`);

  // unique keys & regular indexes (group by index name)
  const indexMap = {};
  indexes.forEach(idx => {
    if (idx.INDEX_NAME === "PRIMARY") return;
    if (!indexMap[idx.INDEX_NAME]) indexMap[idx.INDEX_NAME] = { unique: idx.NON_UNIQUE === 0, cols: [] };
    indexMap[idx.INDEX_NAME].cols.push(`\`${idx.COLUMN_NAME}\``);
  });
  Object.entries(indexMap).forEach(([name, meta]) => {
    const keyword = meta.unique ? "UNIQUE KEY" : "INDEX";
    constraintDefs.push(`  ${keyword} \`${name}\` (${meta.cols.join(", ")})`);
  });

  // foreign keys
  foreignKeys.forEach(fk => {
    let fkLine = `  CONSTRAINT \`${fk.CONSTRAINT_NAME}\` FOREIGN KEY (\`${fk.COLUMN_NAME}\`)`;
    fkLine    += ` REFERENCES \`${fk.REFERENCED_TABLE_NAME}\` (\`${fk.REFERENCED_COLUMN_NAME}\`)`;
    if (fk.UPDATE_RULE && fk.UPDATE_RULE !== "RESTRICT") fkLine += ` ON UPDATE ${fk.UPDATE_RULE}`;
    if (fk.DELETE_RULE && fk.DELETE_RULE !== "RESTRICT") fkLine += ` ON DELETE ${fk.DELETE_RULE}`;
    constraintDefs.push(fkLine);
  });

  const allDefs = [...colDefs, ...constraintDefs];
  allDefs.forEach((d, i) => {
    lines.push(d + (i < allDefs.length - 1 ? "," : ""));
  });

  let footer = `) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  if (comment) footer += `\n  COMMENT='${comment.replace(/'/g, "\\'")}';`;
  else         footer += ";";
  lines.push(footer);
  lines.push("");
  lines.push("");

  return lines.join("\n");
}

function sqlFooter(tableNames) {
  return [
    line("="),
    "-- RE-ENABLE FK CHECKS",
    line("="),
    "SET FOREIGN_KEY_CHECKS = 1;",
    "",
    line("="),
    "-- VERIFY EXPORT",
    line("="),
    "SELECT",
    "  TABLE_NAME                       AS `Table`,",
    "  TABLE_ROWS                       AS `Approx Rows`,",
    "  TABLE_COMMENT                    AS `Comment`",
    "FROM information_schema.TABLES",
    "WHERE TABLE_SCHEMA = 'chat'",
    "ORDER BY TABLE_NAME;",
    "",
    line("="),
    `-- END OF EXPORT  |  ${tableNames.length} tables`,
    line("="),
    "",
  ].join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

async function fetchAndExport() {
  let connection;

  try {
    console.log("┌─────────────────────────────────────────────┐");
    console.log("│  Chat Schema Exporter                       │");
    console.log("└─────────────────────────────────────────────┘");
    console.log(`\nConnecting to ${DB_CONFIG.host}:${DB_CONFIG.port} as ${DB_CONFIG.user}...`);

    connection = await mysql.createConnection(DB_CONFIG);
    console.log("✓ Connected\n");

    // 1. get table list
    const [tables] = await connection.execute(`
      SELECT TABLE_NAME, TABLE_ROWS, TABLE_COMMENT
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = 'chat'
      ORDER BY TABLE_NAME
    `);

    if (!tables.length) {
      console.warn("No tables found in schema 'chat'. Is the schema created?");
      process.exit(0);
    }

    console.log(`Found ${tables.length} tables:\n`);
    tables.forEach((t, i) => {
      console.log(`  ${pad(i + 1)}. ${t.TABLE_NAME}`);
    });
    console.log();

    const tableNames = tables.map(t => t.TABLE_NAME);
    let sqlOut = sqlHeader();
    sqlOut    += buildDropBlock(tableNames);

    // 2. fetch metadata + build SQL for each table
    for (const table of tables) {
      const name = table.TABLE_NAME;
      process.stdout.write(`  Processing ${name}...`);

      const [columns] = await connection.execute(`
        SELECT
          COLUMN_NAME, ORDINAL_POSITION, COLUMN_DEFAULT,
          IS_NULLABLE, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH,
          COLUMN_TYPE, COLUMN_KEY, EXTRA, COLUMN_COMMENT,
          CHARACTER_SET_NAME, COLLATION_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = 'chat' AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION
      `, [name]);

      const [indexes] = await connection.execute(`
        SELECT INDEX_NAME, COLUMN_NAME, NON_UNIQUE, SEQ_IN_INDEX
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = 'chat' AND TABLE_NAME = ?
        ORDER BY INDEX_NAME, SEQ_IN_INDEX
      `, [name]);

      const [foreignKeys] = await connection.execute(`
        SELECT
          kcu.CONSTRAINT_NAME, kcu.COLUMN_NAME,
          kcu.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME,
          rc.UPDATE_RULE, rc.DELETE_RULE
        FROM information_schema.KEY_COLUMN_USAGE kcu
        JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
          ON rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA
         AND rc.CONSTRAINT_NAME   = kcu.CONSTRAINT_NAME
        WHERE kcu.TABLE_SCHEMA = 'chat'
          AND kcu.TABLE_NAME   = ?
          AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY kcu.CONSTRAINT_NAME
      `, [name]);

      sqlOut += buildCreateTable(name, columns, indexes, foreignKeys, table.TABLE_COMMENT);
      console.log(` ✓  (${columns.length} cols, ${foreignKeys.length} FKs)`);
    }

    sqlOut += sqlFooter(tableNames);

    // 3. write SQL file
    fs.writeFileSync(OUTPUT_FILE, sqlOut, "utf8");

    console.log("\n" + line("="));
    console.log(`✓ SQL file written: ${OUTPUT_FILE}`);
    console.log(`  Size   : ${(fs.statSync(OUTPUT_FILE).size / 1024).toFixed(1)} KB`);
    console.log(`  Tables : ${tables.length}`);
    console.log(line("=") + "\n");

  } catch (err) {
    console.error("\n✗ Error:", err.message);
    if (err.code === "ER_ACCESS_DENIED_ERROR") console.error("  → Wrong username or password.");
    if (err.code === "ECONNREFUSED")           console.error("  → MySQL not running on port 3306.");
    if (err.code === "ER_BAD_DB_ERROR")        console.error("  → Database 'chat' does not exist.");
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

fetchAndExport();