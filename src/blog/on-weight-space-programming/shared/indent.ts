export function enableIndentation(editor: HTMLTextAreaElement, indent = "\t") {
  editor.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    event.preventDefault();

    const { selectionStart: start, selectionEnd: end, value } = editor;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const outdent = /^(?:\t| {1,2})/gm;
    if (start !== end) {
      // A selection ending just after a newline doesn't include the next line.
      const blockEnd = value[end - 1] === "\n" ? end - 1 : end;
      const block = value.slice(lineStart, blockEnd);
      editor.setRangeText(
        event.shiftKey
          ? block.replace(outdent, "")
          : block.replace(/^/gm, indent),
        lineStart,
        blockEnd,
        "select",
      );
    } else if (event.shiftKey) {
      const [prefix = ""] = value.slice(lineStart, start).match(outdent) ?? [];
      editor.setRangeText("", lineStart, lineStart + prefix.length);
    } else {
      editor.setRangeText(indent, start, end, "end");
    }

    if (editor.value !== value)
      editor.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
