import type { ComponentChildren } from "preact";
import { Stylesheet } from "./stylesheet.tsx";

export interface DocumentProps {
  title?: string;
  description?: string;
  stylesheets?: string[];
  head?: ComponentChildren;
  children: ComponentChildren;
}

export const baseStylesheets = ["/css/iocgn-mono.css", "/css/styles.css"];

export const Document = ({
  title = "",
  description,
  stylesheets = [],
  head,
  children,
}: DocumentProps) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width" />
      <title>{title}</title>
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <link rel="preconnect" href="https://rsms.me/" />
      <link rel="stylesheet" href="https://rsms.me/inter/inter.css" />
      <link
        rel="preload"
        href="/assets/fonts/iocgnMono/iocgnMono-Variable.woff2"
        as="font"
        type="font/woff2"
        crossorigin=""
      />
      {[...baseStylesheets, ...stylesheets].map((href) => (
        <Stylesheet href={href} />
      ))}
      {head}
    </head>
    <body>
      <main>{children}</main>
    </body>
  </html>
);
