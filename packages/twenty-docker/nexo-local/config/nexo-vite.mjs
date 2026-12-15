// Windows bind mounts on Docker Desktop do not deliver inotify events.
// Poll only files that Vite actually serves instead of walking the entire monorepo.
import { watchFile, unwatchFile } from 'node:fs';
import { createServer } from 'vite';

const root = process.cwd();
const watched = new Set();
const server = await createServer({
  server: { host: '0.0.0.0', port: 3002, strictPort: true, watch: null }
});
function track(file) {
  if (watched.has(file)) return;
  watched.add(file);
  watchFile(file, { interval: 2500, persistent: false }, (next, prev) => {
    if (next.mtimeMs === prev.mtimeMs && next.size === prev.size) return;
    const event = !next.nlink ? 'unlink' : !prev.nlink ? 'add' : 'change';
    server.watcher.emit(event, file);
  });
}
track(root + '/index.html');
const timer = setInterval(() => {
  for (const file of server.environments.client.moduleGraph.fileToModulesMap.keys()) {
    if (file.startsWith(root + '/src/')) track(file);
  }
}, 1000);
server.httpServer.once('close', () => {
  clearInterval(timer);
  for (const file of watched) unwatchFile(file);
});
await server.listen();
server.printUrls();
