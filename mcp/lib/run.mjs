// Another program, run without a shell: with a time limit, stopped when the caller gives up, its last words kept.
import { spawn } from 'node:child_process';
export const run = (cmd, args, { cwd, env, secs = 300, signal, onLine, input } = {}) => new Promise((done, fail) => {
  const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32' }); let out = '', over = null, left = '';
  const stop = (why) => { over = why; try { process.platform === 'win32' ? p.kill() : process.kill(-p.pid, 'SIGKILL'); } catch { p.kill('SIGKILL'); } }, t = setTimeout(() => stop(`took longer than ${secs} seconds`), secs * 1000), quit = () => stop('was called off'); signal?.addEventListener('abort', quit, { once: true });
  const take = (b) => { const s = String(b); out = (out + s).slice(-200000); if (onLine) { left += s; const L = left.split('\n'); left = L.pop(); for (const l of L) onLine(l); } }; p.stdout.on('data', take); p.stderr.on('data', take);
  if (input != null) { p.stdin.on('error', () => {}); p.stdin.end(input); }
  p.on('error', (e) => { clearTimeout(t); fail(new Error(e.code === 'ENOENT' ? `${cmd} is not installed` : e.message)); });
  p.on('close', (code) => { clearTimeout(t); signal?.removeEventListener('abort', quit); if (over) return fail(Object.assign(new Error(`${cmd.split(/[\\/]/).pop()} ${over}`), { out })); done({ code, out }); });
});
