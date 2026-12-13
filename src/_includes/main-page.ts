export const layout = "base-layout.vto";
export default (data: Lume.Data) => {
  return {
    standalone: true,
    stylesheets: ["/css/main-page.css"],
    body: data.content,
    head: `<script type="module" src="/assets/js/char-skrunkle.mjs"></script>`
  };
};
