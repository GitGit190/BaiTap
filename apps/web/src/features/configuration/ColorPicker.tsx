"use client";
import { Popover } from "radix-ui";
import { useConfigurationEditor } from "./ConfigurationProvider";
import { IconTooltip } from "./IconTooltip";
import styles from "./configuration.module.css";

const colors = [
  "#64748b",
  "#2563eb",
  "#9333ea",
  "#db2777",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0891b2",
  "#000000",
];

export function ColorPicker({
  value,
  onChange,
  onOpenChange,
}: {
  value: string;
  onChange: (color: string) => void;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useConfigurationEditor();
  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <IconTooltip label={t("changeColor")}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className={styles.swatch}
            style={{ backgroundColor: value }}
            aria-label={t("changeColor")}
          />
        </Popover.Trigger>
      </IconTooltip>
      <Popover.Portal>
        <Popover.Content
          className={styles.pickerPopover}
          sideOffset={6}
          aria-label={t("color")}
        >
          <div className={styles.colorGrid}>
            {colors.map((color) => (
              <IconTooltip key={color} label={color}>
                <Popover.Close asChild>
                  <button
                    type="button"
                    className={styles.swatch}
                    style={{ backgroundColor: color }}
                    aria-label={color}
                    aria-pressed={value === color}
                    onClick={() => onChange(color)}
                  />
                </Popover.Close>
              </IconTooltip>
            ))}
          </div>
          <label className={styles.customColor}>
            {t("customColor")}
            <input
              type="color"
              value={value}
              onChange={(event) => onChange(event.target.value)}
            />
          </label>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
