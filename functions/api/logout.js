import { json, clearCookie } from '../_lib/auth.js';
export async function onRequestPost() { const r = json({ success: true }); r.headers.append('Set-Cookie', clearCookie()); return r; }
