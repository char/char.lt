import { copy, writeTextFile } from "avril:fs";
import { buildAssets } from "#/build/assets.ts";
import { loadPages, loadPosts } from "#/build/content.ts";
import { renderJsonFeed, renderRss } from "#/build/feed.ts";
import { outDir } from "#/build/out-dir.ts";
import { writePage } from "#/build/output.ts";
import { BlogArchive } from "#/src/blog/archive.tsx";
import {
  buildPosts,
  loadFeedPosts,
  removeStalePostPages,
} from "#/build/posts.tsx";
import { Home } from "#/src/index.tsx";
import { SimplePage } from "#/src/layout/simple-page.tsx";

await buildAssets("assets");
await copy("src/css", `${outDir}/css`);

const pages = await loadPages();
const posts = await loadPosts();
const listed = posts.filter((post) => !post.unlisted);

await writePage("/", <Home posts={listed.filter((post) => post.featured)} />);
for (const page of pages) await writePage(page.url, <SimplePage page={page} />);

await writePage("/blog/", <BlogArchive posts={listed} />);
await buildPosts(posts);
await removeStalePostPages([...pages, ...posts].map(({ url }) => url));

const recent = await loadFeedPosts(listed.slice(0, 10));
await writeTextFile(`${outDir}/blog.rss`, renderRss(recent));
await writeTextFile(`${outDir}/blog.json`, renderJsonFeed(recent));

console.log(`built ${pages.length} pages & ${posts.length} blog posts`);
