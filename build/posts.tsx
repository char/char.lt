import { exists, mkdirs, readTextFile, writeTextFile } from "avril:fs";
import { dirname, relative, resolve } from "avril:path";
import { readDir, remove, run } from "avril:std";
import { runTasks, type TaskDef } from "avril:task";
import { BlogPost, blogPostStylesheets } from "#/src/blog/post.tsx";
import { baseStylesheets } from "#/src/layout/document.tsx";
import type { PostSource } from "./content.ts";
import type { FeedPost } from "./feed.ts";
import { markdownIncludes, renderMarkdown } from "./markdown.ts";
import { outDir } from "./out-dir.ts";
import { pagePath, writePage } from "./output.ts";

const feedCache = (post: PostSource) => `.avril/post-feed${post.url}index.html`;

async function moduleInputs(entry: string) {
  const { stdout } = await run("avril", ["info", entry], { encoding: "utf8" });
  if (stdout === null)
    throw new Error(`avril info returned no graph for ${entry}`);
  const { modules } = JSON.parse(stdout) as {
    modules: Record<string, unknown>;
  };
  const root = resolve(".") + "/";
  return Object.keys(modules)
    .filter((path) => path.startsWith(root))
    .map((path) => relative(root, path))
    .filter((path) => !path.startsWith("vendor/npm/"));
}

export async function buildPosts(posts: PostSource[]) {
  const graph: Record<string, TaskDef> = {
    "post-renderer": {
      files: [
        "build.tsx",
        "build",
        "src/layout",
        "src/blog/post.tsx",
        "src/blog/feed-links.tsx",
        "avril.conf",
        "avril.lock",
        "avril.npm",
        "tools/glisten.ts",
        "vendor/glisten",
      ],
    },
  };
  const modules = new Map<string, string[]>();
  for (const post of posts) {
    const files = new Set([post.path]);
    for (const style of [
      ...baseStylesheets,
      ...blogPostStylesheets,
      ...post.stylesheets,
    ])
      files.add(`src${style}`);
    for (const include of markdownIncludes(post.source, post.path)) {
      files.add(relative(".", include));
      if (!include.endsWith(".tsx")) continue;
      let inputs = modules.get(include);
      if (!inputs) {
        inputs = await moduleInputs(include);
        modules.set(include, inputs);
      }
      for (const input of inputs) files.add(input);
    }

    const plain = feedCache(post);
    if (graph[post.url]) throw new Error(`duplicate post URL: ${post.url}`);
    graph[post.url] = {
      dependencies: ["post-renderer"],
      files: [...files].sort(),
      output: [pagePath(post.url), plain],
      run: async () => {
        const content = await renderMarkdown(post.source, post.path);
        await writePage(post.url, <BlogPost post={post} content={content} />);
        await mkdirs(dirname(plain));
        await writeTextFile(plain, content.plain);
      },
    };
  }

  graph.all = { dependencies: posts.map((post) => post.url), parallel: true };
  const result = await runTasks(graph);
  result.throwIfFailed();
  const cached = result.cached.filter((name) =>
    name.startsWith("/blog/"),
  ).length;
  console.log(
    `blog posts: ${posts.length - cached} rendered, ${cached} cached`,
  );
}

export async function loadFeedPosts(posts: PostSource[]): Promise<FeedPost[]> {
  return await Promise.all(
    posts.map(async (post) => ({
      ...post,
      plain: await readTextFile(feedCache(post)),
    })),
  );
}

/** The dated routes are owned by the blog, except for explicit standalone pages. */
export async function removeStalePostPages(urls: string[]) {
  const keep = new Set(urls.map(pagePath));
  const blog = `${outDir}/blog`;
  for await (const year of readDir(blog)) {
    if (!year.isDirectory || !/^\d{4}$/.test(year.name)) continue;
    for await (const month of readDir(`${blog}/${year.name}`)) {
      if (!month.isDirectory || !/^\d{2}$/.test(month.name)) continue;
      const directory = `${blog}/${year.name}/${month.name}`;
      for await (const slug of readDir(directory)) {
        if (!slug.isDirectory) continue;
        const path = `${directory}/${slug.name}/index.html`;
        if (!keep.has(path) && (await exists(path))) await remove(path);
      }
    }
  }
}
