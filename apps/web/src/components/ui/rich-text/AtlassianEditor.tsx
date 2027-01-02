"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { IntlProvider } from "react-intl";
import { ComposableEditor } from "@atlaskit/editor-core/composable-editor";
import { createDefaultPreset } from "@atlaskit/editor-core/preset-default";
import { listPlugin } from "@atlaskit/editor-plugin-list/list-plugin";
import { toolbarListsIndentationPlugin } from "@atlaskit/editor-plugin-toolbar-lists-indentation/toolbar-lists-indentation-plugin";
import { markdownTransformer, toMarkdown } from "./markdown";
import type { RichTextEditorProps } from "./RichTextEditor";
import styles from "./rich-text.module.css";
import "./atlaskit-theme.css";

type Messages = Record<string, string>;

// Toolbar labels live in editor-common, the rest in editor-core.
const loadMessages: Record<string, () => Promise<{ default: Messages }[]>> = {
  vi: () => Promise.all([
    import("@atlaskit/editor-common/dist/esm/i18n/vi"),
    import("@atlaskit/editor-core/dist/esm/i18n/vi"),
  ]),
  en: () => Promise.all([
    import("@atlaskit/editor-common/dist/esm/i18n/en"),
    import("@atlaskit/editor-core/dist/esm/i18n/en"),
  ]),
};

// Offer only formatting that Markdown can store.
const createPreset = () =>
  createDefaultPreset({
    appearance: "comment",
    allowUndoRedoButtons: true,
    textFormatting: {
      disableUnderline: true,
      disableStrikethrough: true,
      disableSuperscriptAndSubscript: true,
    },
  })
    .add(listPlugin)
    .add([
      toolbarListsIndentationPlugin,
      { showIndentationButtons: false, allowHeadingAndParagraphIndentation: false },
    ]);

export default function AtlassianEditor({
  label,
  describedBy,
  value,
  onChange,
  disabled = false,
  autoFocus = false,
}: RichTextEditorProps) {
  const locale = useLocale();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<{ locale: string; values: Messages }>();
  const preset = useMemo(() => createPreset(), []);
  const last = useRef(value);
  const [initialValue] = useState(value);

  useEffect(() => {
    let cancelled = false;
    void (loadMessages[locale] ?? loadMessages.en)().then((loaded) => {
      if (!cancelled)
        setMessages({ locale, values: Object.assign({}, ...loaded.map((part) => part.default)) });
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return (
    <div
      ref={setContainer}
      className={styles.editor}
      // Enter adds a line here and must not submit a surrounding form.
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation();
      }}
    >
      {container && messages && (
        <IntlProvider
          locale={messages.locale}
          messages={messages.values}
          onError={() => undefined}
        >
          <ComposableEditor
            appearance="comment"
            preset={preset}
            assistiveLabel={label}
            assistiveDescribedBy={describedBy}
            disabled={disabled}
            shouldFocus={autoFocus}
            minHeight={96}
            defaultValue={initialValue}
            contentTransformerProvider={markdownTransformer}
            popupsMountPoint={container}
            popupsBoundariesElement={container}
            onChange={(view) => {
              const next = toMarkdown(view.state.doc);
              if (next === last.current) return;
              last.current = next;
              onChange(next);
            }}
          />
        </IntlProvider>
      )}
    </div>
  );
}
