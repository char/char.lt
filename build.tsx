import { writeTextFile } from "avril:fs";
import { buildAssets, copyTree } from "#/build/assets.ts";
import { loadPages, loadPosts } from "#/build/content.ts";
import { renderJsonFeed, renderRss } from "#/build/feed.ts";
import { outDir } from "#/build/out-dir.ts";
import { pagePath, removeStaleOutputs, writePage } from "#/build/output.ts";
import { BlogArchive } from "#/src/blog/archive.tsx";
import { buildPosts, loadFeedPosts } from "#/build/posts.tsx";
import { Home } from "#/src/index.tsx";
import { SimplePage } from "#/src/layout/simple-page.tsx";

const expected = new Set<string>();
await buildAssets("assets", expected);
await copyTree("src/css", `${outDir}/css`, expected);

const pages = await loadPages();
const posts = await loadPosts();
const listed = posts.filter((post) => !post.unlisted);

expected.add(
  await writePage("/", <Home posts={listed.filter((post) => post.featured)} />),
);
for (const page of pages) {
  expected.add(await writePage(page.url, <SimplePage page={page} />));
}

expected.add(await writePage("/blog/", <BlogArchive posts={listed} />));
await buildPosts(posts);
for (const post of posts) expected.add(pagePath(post.url));

const recent = await loadFeedPosts(listed.slice(0, 10));
await writeTextFile(`${outDir}/blog.rss`, renderRss(recent));
expected.add(`${outDir}/blog.rss`);
await writeTextFile(`${outDir}/blog.json`, renderJsonFeed(recent));
expected.add(`${outDir}/blog.json`);

await removeStaleOutputs(expected);

console.log(`built ${pages.length} pages & ${posts.length} blog posts`);
