import type { Post } from "#/build/content.ts";
import { Document } from "#/src/layout/document.tsx";

export const Home = ({ posts }: { posts: Post[] }) => (
  <Document
    title="charlotte"
    stylesheets={["/css/main-page.css"]}
    head={<script type="module" src="/assets/js/char-skrunkle.mjs" />}
  >
    <div class="profile">
      <button class="profile-picture" aria-label="squish charlotte" disabled>
        <picture>
          <source type="image/avif" srcset="/assets/pfp-256.avif" />
          <source type="image/webp" srcset="/assets/pfp-256.webp" />
          <img src="/assets/pfp-256.jpg" alt="" />
        </picture>
      </button>
      <hgroup>
        <h1>charlotte</h1>
        <p>computer programmer</p>
      </hgroup>
    </div>

    <section id="links">
      <span>
        contact: <a href="mailto:charlotte@som.codes">charlotte@som.codes</a>
      </span>
      <span>
        github: <a href="https://github.com/char">char</a>
      </span>
      <span>
        tangled: <a href="https://tangled.org/char.lt">char.lt</a>
      </span>
    </section>

    <section id="blog">
      {posts.length > 0 && (
        <ul>
          {posts.map((post) => {
            const date = post.date.toISOString().slice(0, 10);
            return (
              <li>
                <a href={post.url}>{post.title}</a>{" "}
                <time datetime={date}>{date}</time>
              </li>
            );
          })}
        </ul>
      )}
      <a href="/blog/">more posts →</a>
    </section>

    <footer>
      <a href="/anti-copyright/">anti-copyright</a>
    </footer>
  </Document>
);
