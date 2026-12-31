import type { Rendered } from "#/build/markdown.ts";
import type { Post } from "#/build/content.ts";
import { SitePage } from "#/src/layout/site-page.tsx";
import { FeedLinks } from "./feed-links.tsx";

export const blogPostStylesheets = [
  "/css/blog-post.css",
  "/css/syntax-highlighting.css",
  "/css/wide-elements.css",
];

export const BlogPost = ({
  post,
  content,
}: {
  post: Post;
  content: Rendered;
}) => (
  <SitePage
    title={`${post.title} - charlotte!`}
    description={post.description}
    url={post.url}
    stylesheets={[...blogPostStylesheets, ...post.stylesheets]}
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

    <article dangerouslySetInnerHTML={{ __html: content.body }} />
    {content.footnotes && (
      <aside dangerouslySetInnerHTML={{ __html: content.footnotes }} />
    )}
  </SitePage>
);
