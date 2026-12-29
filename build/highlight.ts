import { readFile } from "avril:fs";
import { Highlighter } from "glisten/host.js";
import catalog from "glisten/languages.json" with { type: "json" };

const languages = new Map(
  catalog.flatMap(
    ({ language, aliases }: { language: string; aliases: string[] }) =>
      [language, ...aliases].map((name) => [name, language] as const),
  ),
);

const highlighter = new Highlighter({
  async loadLanguage(name) {
    const language = languages.get(name);
    if (!language) return undefined;
    const wasm = await readFile(
      new URL(import.meta.resolve(`glisten/${language}.wasm`)),
    );
    // async wasm compilation can strand avril's event loop when it's the only pending work
    return new WebAssembly.Module(wasm);
  },
});

export const highlight = (name: string, source: string): Promise<string> => {
  const language = languages.get(name);
  if (!language) throw new Error(`glisten has no grammar for '${name}'`);
  return highlighter.highlightFull(language, source);
};
