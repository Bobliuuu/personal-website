// Machine-wide semaphore so parallel captures do not starve each other (fps readings stay honest).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export async function acquire(n) {
  for (;;) { for (let i = 0; i < n; i++) { const f = path.join(os.tmpdir(), `fifty-slot-${i}`);
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const rel = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} }; process.on('exit', rel); process.on('SIGINT', () => process.exit(1)); process.on('SIGTERM', () => process.exit(1)); return rel; }
      catch { try { process.kill(+fs.readFileSync(f, 'utf8'), 0); } catch (e) { if (e.code === 'ESRCH') try { fs.unlinkSync(f); } catch {} } } }
    await new Promise(r => setTimeout(r, 300)); }
}
