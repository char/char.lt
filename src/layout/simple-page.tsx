import type { Page } from "../../build/content.ts";
import { Html } from "./html.tsx";
import { SitePage } from "./site-page.tsx";

export const SimplePage = ({ page }: { page: Page }) => (
  <SitePage title={page.title} url={page.url}>
    <Html html={page.content.body} />
  </SitePage>
);
