import { copy, exists, mkdirs, readTextFile, writeTextFile } from "avril:fs";
import { readDir, remove, run } from "avril:std";

const repository = "https://git.t4t.associates/char/glisten";
const revision = "11552abbbb3c5ed969a866d85ac46c5448ee1584";

const checkout = "vendor/glisten-src";
const destination = "vendor/glisten";
const marker = `${destination}/.revision`;

if ((await exists(marker)) && (await readTextFile(marker)) === revision) {
  console.log("glisten is ready");
} else {
  const inherit = { stdout: "inherit", stderr: "inherit" } as const;

  if (!(await exists(checkout))) {
    await mkdirs("vendor");
    await run("git", ["clone", "--no-checkout", repository, checkout], inherit);
  }
  await run("git", ["-C", checkout, "fetch", "origin", revision], inherit);
  await run("git", ["-C", checkout, "checkout", "--detach", revision], inherit);

  // glisten's own dev shell provides WABT & Binaryen
  await run("nix", ["develop", ".", "-c", "avril", "task", "build"], {
    cwd: checkout,
    ...inherit,
  });

  if (await exists(destination)) await remove(destination, { recursive: true });
  await mkdirs(destination);
  for await (const { name } of readDir(`${checkout}/dist`)) {
    if (/\.(wasm|js|d\.ts|json)$/.test(name)) {
      await copy(`${checkout}/dist/${name}`, `${destination}/${name}`);
    }
  }
  await writeTextFile(marker, revision);
}
