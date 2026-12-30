import { copy } from "avril:fs";
import { readDir, run } from "avril:std";
import { outDir } from "./out-dir.ts";

/** copy a directory of assets into the built site, bundling its typescript modules to javascript */
export const buildAssets = async (directory: string) => {
  const modules: string[] = [];
  for await (const { name, isDirectory } of readDir(`src/${directory}`)) {
    const path = `${directory}/${name}`;
    if (isDirectory) await buildAssets(path);
    else if (name.endsWith(".ts")) modules.push(`src/${path}`);
    else await copy(`src/${path}`, `${outDir}/${path}`);
  }

  if (modules.length > 0) {
    await run("avril", [
      "bundle",
      ...modules,
      "--outdir",
      `${outDir}/${directory}`,
    ]);
  }
};
