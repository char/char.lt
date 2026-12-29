import { jsxTemplate } from "preact/jsx-runtime";

/** raw markup without the wrapper element that dangerouslySetInnerHTML needs */
export const Html = ({ html }: { html: string }) => jsxTemplate([html]);
