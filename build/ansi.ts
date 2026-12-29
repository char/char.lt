export const ansiToHtml = (ansi: string) => {
  let color: number | undefined;
  let bold = false;
  let dim = false;
  let html = "";
  let offset = 0;

  const escape = (text: string) =>
    text.replace(
      /[&<>]/g,
      (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]!,
    );
  const render = (text: string) => {
    if (!text) return;
    if (text.includes("\x1b"))
      throw new Error("unsupported ANSI escape sequence");

    let escaped = escape(text);
    if (color !== undefined) {
      escaped = `<a-${color}${bold ? " b" : ""}>${escaped}</a-${color}>`;
    } else if (bold) escaped = `<a-b>${escaped}</a-b>`;
    if (dim) escaped = `<a-dim>${escaped}</a-dim>`;
    html += escaped;
  };

  for (const match of ansi.matchAll(/\x1b\[([\d;]*)m/g)) {
    render(ansi.slice(offset, match.index));
    offset = match.index + match[0].length;

    const parameters = match[1] ? match[1].split(";").map(Number) : [0];
    for (let i = 0; i < parameters.length; i++) {
      const parameter = parameters[i];
      if (parameter === 0) {
        color = undefined;
        bold = false;
        dim = false;
      } else if (parameter === 1) bold = true;
      else if (parameter === 2) dim = true;
      else if (parameter === 22) bold = dim = false;
      else if (parameter === 39) color = undefined;
      else if (parameter >= 30 && parameter <= 37) color = parameter - 30;
      else if (parameter >= 90 && parameter <= 97) color = parameter - 82;
      else if (
        parameter === 38 &&
        parameters[i + 1] === 5 &&
        parameters[i + 2] <= 15
      ) {
        color = parameters[i + 2];
        i += 2;
      } else {
        throw new Error(
          `unsupported ANSI SGR parameter: ${parameters.slice(i).join(";")}`,
        );
      }
    }
  }

  render(ansi.slice(offset));
  return html;
};
