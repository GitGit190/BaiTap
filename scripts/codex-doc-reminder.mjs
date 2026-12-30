import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const documents = [
  "docs/conventions.md",
  "docs/architecture.md",
  "docs/requirements.md",
  "docs/implementation-plan.md",
];

const root = new URL("../", import.meta.url);
for (const document of documents) {
  readFileSync(fileURLToPath(new URL(document, root)), "utf8");
}

const context = [
  "Before implementing or changing code, read the current versions of these project documents:",
  ...documents.map((document) => `- ${document}`),
  "Follow conventions and architecture. Treat requirements as the source of truth for business behavior.",
  "Read additional documents relevant to the change, including testing and UI guidance when applicable.",
].join("\n");

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "UserPromptSubmit",
    additionalContext: context,
  },
}));
