import { readTextFile } from "avril:fs";
import { readDir } from "avril:std";

const encoder = new TextEncoder();
const versions = new Map<string, string>();

const loadVersions = async (href: string) => {
  for await (const entry of readDir(`src${href}`)) {
    const child = `${href}/${entry.name}`;
    if (entry.isDirectory) {
      await loadVersions(child);
    } else {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode(await readTextFile(`src${child}`)),
      );
      versions.set(child, new Uint8Array(digest, 0, 6).toHex());
    }
  }
};
await loadVersions("/css");

export const Stylesheet = ({ href }: { href: string }) => {
  const version = versions.get(href);
  if (!version) throw new Error(`no such stylesheet: ${href}`);
  return <link rel="stylesheet" href={`${href}?v=${version}`} />;
};
