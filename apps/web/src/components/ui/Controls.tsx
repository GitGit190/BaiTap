"use client";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Select, Checkbox } from "radix-ui";
import { CheckIcon, ChevronDownIcon } from "@radix-ui/react-icons";
type Option = { value: string; label: string };
export function Choice({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
  externalLabel,
}: {
  label: string;
  placeholder?: string;
  externalLabel?: boolean;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const labelId = useId();
  const t = useTranslations("common");
  const select = (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger
        className="choice"
        aria-label={externalLabel ? label : undefined}
        aria-labelledby={externalLabel ? undefined : labelId}
      >
        <Select.Value placeholder={placeholder ?? t("selectOption")} />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={5} className="menu">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item key={o.value} value={o.value} className="option">
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <CheckIcon />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
  return externalLabel ? (
    select
  ) : (
    <span className="choice-field">
      <span id={labelId} className="choice-field-label">
        {label}
      </span>
      {select}
    </span>
  );
}
export function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="check">
      <Checkbox.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
      >
        <Checkbox.Indicator>
          <CheckIcon />
        </Checkbox.Indicator>
      </Checkbox.Root>
      {label}
    </label>
  );
}
