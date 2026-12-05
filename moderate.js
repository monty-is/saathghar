// Operator tool: `npm run reports` lists reports; add `restore <id>`, `hide <id>` or `ban <userId>`.
import { openDb } from './db.js';
const db = openDb();
const [cmd, id] = process.argv.slice(2);
if (cmd === 'hide' || cmd === 'restore') db.prepare('UPDATE listings SET hidden=? WHERE id=?').run(cmd === 'hide' ? 1 : 0, Number(id));
else if (cmd === 'ban') db.prepare('DELETE FROM users WHERE id=?').run(Number(id));
console.table(db.prepare('SELECT * FROM reports ORDER BY created DESC').all());
