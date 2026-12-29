import { Highlighter } from "../vendor/glisten/host.js";
import catalog from "../vendor/glisten/languages.json" with { type: "json" };

const languages = new Map<string, string>(
  catalog.flatMap(({ language, aliases }) => [language, ...aliases].map((name) => [name, language] as const)),
);

const highlighter = new Highlighter({
  async loadLanguage(name) {
    const language = languages.get(name);
    if (!language) return undefined;
    const wasm = await Deno.readFile(new URL(`../vendor/glisten/${language}.wasm`, import.meta.url));
    return WebAssembly.compile(wasm);
  },
});

const highlight = (name: string, source: string): Promise<string> => {
  const language = languages.get(name);
  if (!language) throw new Error(`glisten has no grammar for '${name}'`);
  return highlighter.highlightFull(language, source);
};

export default function glisten() {
  return (site: Lume.Site) => {
    site.process([".html"], async (pages) => {
      for (const page of pages) {
        for (const code of page.document.querySelectorAll('pre code[class^="language-"]')) {
          if (code.children.length > 0) continue; // some posts ship markup that's already highlighted
          code.innerHTML = await highlight(code.className.slice("language-".length), code.textContent);
        }
      }
    });
  };
}
