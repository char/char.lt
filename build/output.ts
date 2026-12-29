import { mkdirs, writeTextFile } from "avril:fs";
import { dirname, join } from "avril:path";
import type { VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import * as html from "prettier/plugins/html";
import { format } from "prettier/standalone";

export const writePage = async (url: string, page: VNode) => {
  const path = join("public", url.endsWith("/") ? `${url}index.html` : url);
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
