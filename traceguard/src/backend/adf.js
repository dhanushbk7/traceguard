/**
 * Minimal Markdown → Atlassian Document Format (ADF) converter for agent-written text.
 *
 * Rovo agents write Markdown ("### Heading", "**bold**", "* item"). Jira comments need ADF
 * (Jira's rich-text JSON), otherwise the asterisks show up literally. We support only what the
 * agent uses:
 *   # / ## / ###  headings          * item / - item   bullet lists
 *   **bold**  __bold__              *italic*  _italic_
 *   blank line = new paragraph      single newline inside a paragraph = line break
 * Anything else is kept as plain text, so nothing the agent wrote is ever lost.
 *
 * Complexity: O(length of text).
 */

/** Markdown text → array of ADF block nodes. */
export function markdownToAdf(markdown) {
  const blocks = [];
  let paragraph = []; // lines of the paragraph being collected
  let list = null; // bulletList node being collected

  const flushParagraph = () => {
    if (paragraph.length) {
      const content = paragraph.flatMap((line, i) => [
        ...(i > 0 ? [{ type: 'hardBreak' }] : []),
        ...inline(line),
      ]);
      if (content.length) blocks.push({ type: 'paragraph', content });
    }
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const rawLine of String(markdown).replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trimEnd();
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^\s*[*-]\s+(.*)$/);

    if (!line.trim()) {
      // Blank line ends a paragraph; lists may continue across blank lines (agents often do that).
      flushParagraph();
    } else if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(heading[1].length + 2, 6); // keep comment headings small (h3+)
      blocks.push({ type: 'heading', attrs: { level }, content: inline(heading[2]) });
    } else if (bullet) {
      flushParagraph();
      list ??= { type: 'bulletList', content: [] };
      list.content.push({ type: 'listItem', content: [{ type: 'paragraph', content: inline(bullet[1]) }] });
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}

/**
 * Inline formatting of one line → ADF text nodes with marks.
 * Bold is matched before italic, so "**x**" is never read as two italics.
 */
export function inline(text) {
  const nodes = [];
  const pattern = /\*\*(.+?)\*\*|__(.+?)__|\*(?!\s)(.+?)\*|(?<![\w])_(?!\s)(.+?)_(?![\w])/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) nodes.push({ type: 'text', text: text.slice(last, m.index) });
    const bold = m[1] ?? m[2];
    const italic = m[3] ?? m[4];
    // Inner text can itself contain the other style (e.g. **RC-12 *changed***): keep it simple
    // and apply one mark per match.
    nodes.push({ type: 'text', text: bold ?? italic, marks: [{ type: bold ? 'strong' : 'em' }] });
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push({ type: 'text', text: text.slice(last) });
  return nodes.filter((n) => n.text.length > 0);
}
