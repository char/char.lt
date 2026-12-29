import { Document, type DocumentProps } from "./document.tsx";

const NavItem = ({
  label,
  href,
  active,
}: {
  label: string;
  href: string;
  active: boolean;
}) => (
  <li>
    <a class={active ? "active" : ""} href={href}>
      {label}
    </a>
  </li>
);

/** a document with the site's navbar & footer around its content */
export const SitePage = ({
  url,
  children,
  ...document
}: DocumentProps & { url: string }) => (
  <Document {...document}>
    <nav>
      <div>
        <a href="/">char.lt</a>
      </div>

      <ul>
        <NavItem label="home" href="/" active={url === "/"} />
        <NavItem label="blog" href="/blog/" active={url.startsWith("/blog/")} />
        <NavItem label="music" href="/music/" active={url === "/music/"} />
      </ul>
    </nav>

    {children}

    <footer>
      <section>
        by charlotte som
        <br />
        <a href="/anti-copyright/">anti-copyright</a>
      </section>

      <section>
        <a href="https://github.com/char/char.lt">source code</a>
        <br />
        ΘΔ 🏳️‍⚧️
      </section>
    </footer>
  </Document>
);
