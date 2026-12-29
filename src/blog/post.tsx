import type { Post } from "../../build/content.ts";
import { SitePage } from "../layout/site-page.tsx";
import { FeedLinks } from "./feed-links.tsx";

export const BlogPost = ({ post }: { post: Post }) => (
  <SitePage
    title={`${post.title} - charlotte!`}
    description={post.description}
    url={post.url}
    stylesheets={[
      "/css/blog-post.css",
      "/css/syntax-highlighting.css",
      "/css/wide-elements.css",
      ...post.stylesheets,
    ]}
    head={<FeedLinks />}
  >
    <header>
      <div>
        <h1>{post.title}</h1>
        <p>{post.description}</p>
        <p>
          <time>{post.date.toISOString().slice(0, 10)}</time>
        </p>
      </div>
    </header>

    <article dangerouslySetInnerHTML={{ __html: post.content.body }} />
    {post.content.footnotes && (
      <aside dangerouslySetInnerHTML={{ __html: post.content.footnotes }} />
    )}
  </SitePage>
);
