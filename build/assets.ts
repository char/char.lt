import { copy, makeTempDir, mkdirs } from "avril:fs";
import { readDir, remove, run } from "avril:std";
import { outDir } from "./out-dir.ts";

const bundleModules = async (
  directory: string,
  modules: string[],
  expected: Set<string>,
) => {
  const destination = `${outDir}/${directory}`;
  const temporary = await makeTempDir({ prefix: "char-lt-bundle-" });
  try {
    await run("avril", ["bundle", ...modules, "--outdir", temporary]);
    await mkdirs(destination);
    for await (const { name, isFile } of readDir(temporary)) {
      if (!isFile) continue;
      const path = `${destination}/${name}`;
      await copy(`${temporary}/${name}`, path);
      expected.add(path);
    }
  } finally {
    await remove(temporary, { recursive: true });
  }
};

/** copy a directory of assets into the built site, bundling its typescript modules to javascript */
export const buildAssets = async (
  directory: string,
  expected = new Set<string>(),
) => {
  const modules: string[] = [];
  for await (const { name, isDirectory } of readDir(`src/${directory}`)) {
    const path = `${directory}/${name}`;
    if (isDirectory) await buildAssets(path, expected);
    else if (name.endsWith(".ts")) modules.push(`src/${path}`);
    else {
      await copy(`src/${path}`, `${outDir}/${path}`);
      expected.add(`${outDir}/${path}`);
    }
  }

  if (modules.length > 0) await bundleModules(directory, modules, expected);
  return expected;
};

export const copyTree = async (
  source: string,
  destination: string,
  expected: Set<string>,
) => {
  for await (const { name, isDirectory } of readDir(source)) {
    const from = `${source}/${name}`;
    const to = `${destination}/${name}`;
    if (isDirectory) await copyTree(from, to, expected);
    else {
      await copy(from, to);
      expected.add(to);
    }
  }
};
