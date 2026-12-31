export function enableIndentation(
  policyEditor: HTMLTextAreaElement,
  indent = "\t",
) {
  function indentSelection(outdent: boolean) {
    const { selectionStart: start, selectionEnd: end, value } = policyEditor;
    if (outdent && start === end) {
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const prefix = value.slice(lineStart, start);
      let remove = 0;
      if (prefix.startsWith("\t")) remove = 1;
      else if (prefix.startsWith("  ")) remove = 2;
      else if (prefix.startsWith(" ")) remove = 1;
      if (!remove) return;
      policyEditor.setRangeText("", lineStart, lineStart + remove);
      const cursor = Math.max(lineStart, start - remove);
      policyEditor.setSelectionRange(cursor, cursor);
      return;
    }
    if (!outdent && start === end) {
      policyEditor.setRangeText(indent, start, end, "end");
      return;
    }

    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    let contentEnd = end;
    if (end > start && value[end - 1] === "\n") contentEnd--;
    const nextBreak = value.indexOf("\n", contentEnd);
    const blockEnd = nextBreak === -1 ? value.length : nextBreak;
    const lines = value.slice(lineStart, blockEnd).split("\n");
    const replacement = lines
      .map((line) => {
        if (!outdent) return indent + line;
        if (line.startsWith("\t")) return line.slice(1);
        if (line.startsWith("  ")) return line.slice(2);
        return line.startsWith(" ") ? line.slice(1) : line;
      })
      .join("\n");
    policyEditor.setRangeText(replacement, lineStart, blockEnd);
    policyEditor.setSelectionRange(lineStart, lineStart + replacement.length);
  }

  policyEditor.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const previous = policyEditor.value;
      indentSelection(event.shiftKey);
      if (indent !== "\t" && previous !== policyEditor.value)
        policyEditor.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
  });
}
