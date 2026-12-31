import { readTextFile } from "avril:fs";
import { dirname, resolve, sep } from "avril:path";
import katex from "katex";
import MarkdownIt, { type StateCore, type Token } from "markdown-it";
import anchor from "markdown-it-anchor";
import footnote from "markdown-it-footnote";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { ansiToHtml } from "./ansi.ts";
import { highlight } from "./highlight.ts";

const md = new MarkdownIt({ html: true, linkify: true, typographer: true });
md.disable("code"); // no indented code blocks
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
md.use(anchor, { level: 2 });
md.use(footnote);

// A standalone custom element would otherwise be wrapped in a paragraph.
md.block.ruler.before(
  "html_block",
  "char-include",
  (state, line, _, silent) => {
    const start = state.bMarks[line] + state.tShift[line];
    const tag = state.src.slice(start, state.eMarks[line]);
    const match =
      /^<char-include\s+src=(["'])([^"'<>]+)\1\s*>\s*<\/char-include>\s*$/.exec(
        tag,
      );
    if (!match) return false;
    if (silent) return true;

    const token = state.push("char-include", "", 0);
    token.content = match[2];
    state.line = line + 1;
    return true;
  },
  { alt: ["paragraph"] },
);

const resolveInclude = (path: string, src: string) => {
  const file = resolve(dirname(path), src);
  if (!file.startsWith(resolve("src") + sep))
    throw new Error(`${path}: include outside src/: ${src}`);
  return file;
};

export const markdownIncludes = (source: string, path: string) =>
  source.includes("<char-include")
    ? md
        .parse(source, {})
        .filter((token) => token.type === "char-include")
        .map((token) => resolveInclude(path, token.content))
    : [];

const expandIncludes = async (tokens: Token[], path: string) => {
  for (const token of tokens) {
    if (token.type !== "char-include") continue;
    const src = token.content;
    const file = resolveInclude(path, src);

    try {
      if (file.endsWith(".html")) {
        token.content = await readTextFile(file);
      } else if (file.endsWith(".tsx")) {
        const { default: Component } = await import(file);
        if (typeof Component !== "function")
          throw new Error("expected a default component export");
        token.content = renderToString(h(Component, {}));
      } else {
        throw new Error("expected an .html or .tsx file");
      }
    } catch (cause) {
      throw new Error(`${path}: cannot include ${src}: ${cause}`, { cause });
    }
    token.type = "html_block";
  }
};

const languageOf = (fence: Token) => fence.info.trim().split(/\s+/)[0];

const renderFence = md.renderer.rules.fence!;
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const language = languageOf(token);
  if (language === "ansi") {
    return `<pre class="terminal"><code>${ansiToHtml(token.content)}</code></pre>\n`;
  }
  if (language === "text") {
    return `<pre><code>${md.utils.escapeHtml(token.content)}</code></pre>\n`;
  }
  if (token.meta?.highlighted) {
    return `<pre><code class="language-${language}">${token.meta.highlighted}</code></pre>\n`;
  }
  return renderFence(tokens, idx, options, env, self);
};

const mapTextTokens = (state: StateCore, fn: (text: string) => string) => {
  for (const token of state.tokens) {
    if (token.type !== "inline" || !token.children) continue;
    for (const child of token.children) {
      if (child.type === "text") child.content = fn(child.content);
    }
  }
};
// hack :3 shield two-dot ellipses from being replaced by markdown-it (\0 is stripped by normalize)
md.core.ruler.before("replacements", "protect_two_dots", (state) => {
  mapTextTokens(state, (text) => text.replace(/(?<!\.)\.\.(?!\.)/g, "\0"));
});
md.core.ruler.after("replacements", "restore_two_dots", (state) => {
  mapTextTokens(state, (text) => text.replaceAll("\0", ".."));
});

// footnote captions without surrounding square brackets
md.renderer.rules.footnote_caption = (tokens, idx) => {
  const { id, subId } = tokens[idx].meta as { id: number; subId: number };
  return subId > 0 ? `${id + 1}:${subId}` : `${id + 1}`;
};

const highlightFences = async (tokens: Token[]) => {
  for (const token of tokens) {
    if (token.type !== "fence") continue;
    const language = languageOf(token);
    if (!language || language === "ansi" || language === "text") continue;
    token.meta = { highlighted: await highlight(language, token.content) };
  }
};

const renderMath = (tokens: Token[]) => {
  for (const { children } of tokens) {
    children?.forEach((open, i) => {
      if (open.content !== '<span class="language-math">') return;
      const [math, close] = children.slice(i + 1, i + 3);
      open.content = katex.renderToString(math.content);
      math.content = close.content = "";
    });
  }
};

export interface Rendered {
  /** the whole document without highlighting or math, for feed readers that don't have our css */
  plain: string;
  body: string;
  footnotes?: string;
}

export const renderMarkdown = async (
  source: string,
  path: string,
): Promise<Rendered> => {
  const env = {};
  const tokens = md.parse(source, env);
  await expandIncludes(tokens, path);
  const render = (tokens: Token[]) =>
    md.renderer.render(tokens, md.options, env);

  const plain = render(tokens);

  await highlightFences(tokens);
  renderMath(tokens);

  const footnotes = tokens.findIndex(
    (token) => token.type === "footnote_block_open",
  );
  if (footnotes === -1) return { plain, body: render(tokens) };
  return {
    plain,
    body: render(tokens.slice(0, footnotes)),
    footnotes: `<ol class="footnotes-list">\n${render(tokens.slice(footnotes + 1, -1))}</ol>`,
  };
};
