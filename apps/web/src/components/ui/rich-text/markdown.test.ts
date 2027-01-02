import { expect, it } from "vitest";
import { defaultSchema } from "@atlaskit/adf-schema/schema-default";
import { markdownTransformer } from "./markdown";

const { parse, encode } = markdownTransformer(defaultSchema);

it.each([
  ["paragraphs", "First paragraph\n\nSecond paragraph"],
  ["marks", "**bold** and *italic* with `code`"],
  ["links", "[Colen](https://example.com)"],
  ["headings", "## Heading\n\nText"],
  ["bullet lists", "* one\n* two\n\n  * nested"],
  ["ordered lists", "1. one\n2. two"],
  ["quotes", "> quoted"],
  ["code blocks", "```ts\nconst a = 1;\n```"],
  ["rules", "before\n\n---\n\nafter"],
  ["escaped characters", "2 \\* 3 \\* 4"],
  ["Vietnamese text", "Mô tả **quan trọng**"],
])("keeps %s when a saved value is opened and saved again", (_name, value) => {
  const once = encode(parse(value));
  expect(encode(parse(once))).toBe(once);
  expect(parse(once).toJSON()).toEqual(parse(value).toJSON());
});

it("returns an empty value for an empty document", () => {
  expect(encode(parse(""))).toBe("");
});
