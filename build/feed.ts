import type { Post } from "./content.ts";

const site = "https://char.lt/";
const title = "charlotte's blog";
const description = "thoughts and ideas";
const language = "en";

const absolute = (path: string) => new URL(path, site).href;

const absolutizeLinks = (html: string, base: string) =>
  html.replace(
    /\s(href|src)="([^"]+)"/g,
    (_, attr, url) => ` ${attr}="${new URL(url, base).href}"`,
  );

const toItem = (post: Post) => {
  const url = absolute(post.url);
  return {
    url,
    title: post.title,
    date: post.date,
    html: absolutizeLinks(post.content.plain, url),
  };
};

const escapeXml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const cdata = (text: string) =>
  `<![CDATA[${text.replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;

export const renderRss = (
  posts: Post[],
) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${site}</link>
    <atom:link href="${absolute("/blog.rss")}" rel="self" type="application/rss+xml"/>
    <description>${escapeXml(description)}</description>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <language>${language}</language>
${posts
  .map(toItem)
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${item.url}</link>
      <guid isPermaLink="false">${item.url}</guid>
      <content:encoded>${cdata(item.html)}</content:encoded>
      <pubDate>${item.date.toUTCString()}</pubDate>
    </item>`,
  )
  .join("\n")}
  </channel>
</rss>
`;

export const renderJsonFeed = (posts: Post[]) =>
  JSON.stringify({
    version: "https://jsonfeed.org/version/1.1",
    title,
    home_page_url: site,
    feed_url: absolute("/blog.json"),
    description,
    language,
    items: posts.map(toItem).map((item) => ({
      id: item.url,
      url: item.url,
      title: item.title,
      language,
      content_html: item.html,
      date_published: item.date.toISOString(),
    })),
  });
