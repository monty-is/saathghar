import { openDb } from './db.js';
import { createApp } from './app.js';
const port = Number(process.env.PORT) || 3001;
// Local runs stay on this machine; production or an explicit HOST can listen more widely.
const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
createApp(openDb()).listen(port, host, () => console.log(`SaathGhar server on http://localhost:${port}`));
