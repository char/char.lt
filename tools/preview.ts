import { exists, readTextFile } from "avril:fs";
import { resolve, sep } from "avril:path";
import { process, serve, serveFile, stat } from "avril:std";
import { outDir } from "../build/out-dir.ts";

const root = resolve(outDir);
const port = Number(process.args[0] ?? 8080);

const isFile = async (path: string) =>
  (await exists(path)) && (await stat(path)).isFile;

const server = serve({ port }, async (request) => {
  const path = resolve(
    root,
    `.${decodeURIComponent(new URL(request.url).pathname)}`,
  );
  if (path === root || path.startsWith(root + sep)) {
    // mirrors nginx: try_files $uri $uri/index.html
    for (const file of [path, resolve(path, "index.html")]) {
      if (await isFile(file)) {
        return serveFile(request, file, {
          headers: { "Cache-Control": "no-store" },
        });
      }
    }
  }

  return new Response(await readTextFile(resolve(root, "404.html")), {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
});

console.log(`preview: http://localhost:${port}/`);
await server.finished;
