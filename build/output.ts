import { mkdirs, writeTextFile } from "avril:fs";
import { dirname, join } from "avril:path";
import { readDir, remove } from "avril:std";
import type { VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import * as html from "prettier/plugins/html";
import { format } from "prettier/standalone";
import { outDir } from "./out-dir.ts";

export const pagePath = (url: string) =>
  join(outDir, url.endsWith("/") ? `${url}index.html` : url);

export const writePage = async (url: string, page: VNode) => {
  const path = pagePath(url);
  await mkdirs(dirname(path));
  await writeTextFile(
    path,
    await format(`<!doctype html>\n${renderToString(page)}`, {
      parser: "html",
      plugins: [html],
      printWidth: 160,
    }),
  );
  return path;
};

/** removes build outputs from the previous build that this build did not produce */
export const removeStaleOutputs = async (expected: Set<string>) => {
  const keepDirs = new Set<string>();
  for (const path of expected)
    for (let dir = dirname(path); dir !== outDir; dir = dirname(dir))
      keepDirs.add(dir);

  const sweep = async (directory: string) => {
    for await (const { name, isDirectory } of readDir(directory)) {
      const path = `${directory}/${name}`;
      if (path === `${outDir}/.git`) continue;
      if (!isDirectory) {
        if (!expected.has(path)) await remove(path);
      } else if (keepDirs.has(path)) {
        await sweep(path);
      } else {
        await remove(path, { recursive: true });
      }
    }
  };

  await sweep(outDir);
};
