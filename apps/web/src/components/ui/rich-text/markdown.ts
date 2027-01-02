import { MarkdownTransformer } from "@atlaskit/editor-markdown-transformer";
import {
  MarkdownSerializer,
  defaultMarkdownSerializer,
} from "@atlaskit/editor-prosemirror/markdown";
import type { Node, Schema } from "@atlaskit/editor-prosemirror/model";

const { nodes, marks } = defaultMarkdownSerializer;

/** Maps the editor's node names to CommonMark. The toolbar only offers what is listed here. */
const serializer = new MarkdownSerializer(
  {
    text: nodes.text,
    paragraph: nodes.paragraph,
    heading: nodes.heading,
    blockquote: nodes.blockquote,
    rule: nodes.horizontal_rule,
    hardBreak: nodes.hard_break,
    bulletList: nodes.bullet_list,
    orderedList: nodes.ordered_list,
    listItem: nodes.list_item,
    codeBlock(state, node) {
      const longest = Math.max(
        2,
        ...(node.textContent.match(/`{3,}/g) ?? []).map((run) => run.length),
      );
      const fence = "`".repeat(longest + 1);
      state.write(fence + (node.attrs.language ?? "") + "\n");
      state.text(node.textContent, false);
      state.ensureNewLine();
      state.write(fence);
      state.closeBlock(node);
    },
  },
  {
    strong: marks.strong,
    em: marks.em,
    code: marks.code,
    link: marks.link,
  },
  // Pasted content may carry marks or nodes Markdown has no syntax for. Keep its text.
  { strict: false },
);

export const toMarkdown = (document: Node) =>
  serializer.serialize(document, { tightLists: true }).trim();

/** Atlaskit parses Markdown but does not implement writing it. */
export const markdownTransformer = (schema: Schema) => {
  const parser = new MarkdownTransformer(schema);
  return { parse: (value: string) => parser.parse(value), encode: toMarkdown };
};
