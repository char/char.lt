import { mkdirs, writeTextFile } from "avril:fs";
import { dirname, join } from "avril:path";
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
};
