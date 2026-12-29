import type { Post } from "../../build/content.ts";
import { SitePage } from "../layout/site-page.tsx";
import { FeedLinks } from "./feed-links.tsx";

export const BlogArchive = ({ posts }: { posts: Post[] }) => (
  <SitePage
    title="blog - charlotte!"
    url="/blog/"
    stylesheets={["/css/blog-archive.css"]}
    head={<FeedLinks />}
  >
    <header>
      <h1>blog</h1>
      <p>here's every post on my blog!</p>
      <p>
        there's also an <a href="/blog.rss">RSS feed</a> available ^-^
      </p>
    </header>

    <section id="blog-archive-list">
      {posts.length === 0 ? (
        <p>no blog posts :(</p>
      ) : (
        <ul>
          {posts.map((post) => {
            const date = post.date.toISOString();
            return (
              <li>
                <time datetime={date}>{date.slice(0, 10)}</time>{" "}
                <a href={post.url}>{post.title}</a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  </SitePage>
);
