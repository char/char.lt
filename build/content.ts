import * as j from "@char/justin";
import { parse as parseYaml } from "@std/yaml";
import { readTextFile } from "avril:fs";
import { readDir } from "avril:std";
import { type Rendered, renderMarkdown } from "./markdown.ts";

const validatePage = j.validation.compile(
  j.obj({
    title: j.optional(j.string),
    url: j.optional(j.string),
  }),
);

const validatePost = j.validation.compile(
  j.obj({
    title: j.string,
    description: j.string,
    stylesheets: j.optional(j.array(j.string)),
    featured: j.optional(j.boolean),
    unlisted: j.optional(j.boolean),
    draft: j.optional(j.boolean),
  }),
);

export interface Page {
  title?: string;
  url: string;
  content: Rendered;
}

export interface Post {
  title: string;
  description: string;
  url: string;
  date: Date;
  stylesheets: string[];
  featured: boolean;
  unlisted: boolean;
}

export interface PostSource extends Post {
  path: string;
  source: string;
}

async function* readMarkdown(directory: string) {
  for await (const { name, isFile } of readDir(directory)) {
    if (!isFile || !name.endsWith(".md")) continue;
    const path = `${directory}/${name}`;
    const source = await readTextFile(path);
    const [header, frontmatter] = /^---\r?\n(.*?)\r?\n---\r?\n/s.exec(
      source,
    ) ?? ["", ""];
    yield {
      path,
      name: name.slice(0, -".md".length),
      frontmatter: parseYaml(frontmatter) ?? {},
      source: source.slice(header.length),
    };
  }
}

const parseFrontmatter = <T>(
  path: string,
  validate: (value: unknown) => {
    value?: T;
    errors?: { path: string; msg: string }[];
  },
  frontmatter: unknown,
): T => {
  const { value, errors } = validate(frontmatter);
  if (errors)
    throw new Error(
      `${path}: ${errors.map((e) => `${e.path} ${e.msg}`).join(", ")}`,
    );
  return value!;
};

export const loadPages = async (): Promise<Page[]> => {
  const pages: Page[] = [];
  for await (const { path, name, frontmatter, source } of readMarkdown("src")) {
    const { title, url = `/${name}/` } = parseFrontmatter(
      path,
      validatePage,
      frontmatter,
    );
    pages.push({ title, url, content: await renderMarkdown(source, path) });
  }
  return pages;
};

/** every non-draft blog post, newest first */
export const loadPosts = async (): Promise<PostSource[]> => {
  const posts: PostSource[] = [];
  for await (const { path, name, frontmatter, source } of readMarkdown(
    "src/blog",
  )) {
    const { draft, ...meta } = parseFrontmatter(
      path,
      validatePost,
      frontmatter,
    );
    if (draft) continue;

    const [, year, month, day, slug] =
      /^(\d{4})-(\d\d)-(\d\d)-(.+)$/.exec(name) ?? [];
    if (!slug)
      throw new Error(`${path}: blog posts must be named yyyy-mm-dd-slug.md`);

    posts.push({
      title: meta.title,
      description: meta.description,
      url: `/blog/${year}/${month}/${slug}/`,
      date: new Date(`${year}-${month}-${day}T00:00:00Z`),
      stylesheets: meta.stylesheets ?? [],
      featured: meta.featured ?? false,
      unlisted: meta.unlisted ?? false,
      path,
      source,
    });
  }
  return posts.sort((a, b) => b.date.getTime() - a.date.getTime());
};
