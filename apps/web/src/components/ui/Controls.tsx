"use client";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import type { AvatarId } from "@colen/shared";
import { Select, Checkbox, Switch } from "radix-ui";
import { CheckIcon, ChevronDownIcon } from "@radix-ui/react-icons";
import { SystemAvatar } from "@/components/shared/SystemAvatar";
type Option = {
  value: string;
  label: string;
  icon?: ReactNode;
  textColor?: string;
  avatarId?: AvatarId;
  centered?: boolean;
};
export function Choice({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
  externalLabel,
  selectable = true,
  className,
}: {
  label: string;
  placeholder?: string;
  externalLabel?: boolean;
  selectable?: boolean;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const labelId = useId();
  const t = useTranslations("common");
  const selectedOption =
    options.find((option) => option.value === value) ??
    (options.length === 1 ? options[0] : undefined);
  const displayValue =
    selectedOption?.label ?? placeholder ?? t("selectOption");
  const select = (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger
        className={`choice${className ? ` ${className}` : ""}${selectedOption?.icon ? " justify-start! gap-2" : ""}${selectedOption?.centered ? " relative justify-center!" : ""}`}
        aria-label={externalLabel ? label : undefined}
        aria-labelledby={externalLabel ? undefined : labelId}
      >
        {selectedOption?.icon && (
          <span aria-hidden="true" className="inline-flex shrink-0">
            {selectedOption.icon}
          </span>
        )}
        {selectedOption?.avatarId && (
          <SystemAvatar avatarId={selectedOption.avatarId} size={24} />
        )}
        <Select.Value placeholder={placeholder ?? t("selectOption")}>
          {selectedOption?.textColor ? (
            <span style={{ color: selectedOption.textColor }}>
              {selectedOption.label}
            </span>
          ) : undefined}
        </Select.Value>
        <Select.Icon
          className={
            selectedOption?.centered
              ? "absolute right-2"
              : selectedOption?.icon
                ? "ml-auto"
                : undefined
          }
        >
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={5} className="menu">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                className={
                  o.centered
                    ? "option relative justify-center!"
                    : o.icon
                      ? "option justify-start! gap-2"
                      : "option"
                }
              >
                {o.icon && (
                  <span aria-hidden="true" className="inline-flex shrink-0">
                    {o.icon}
                  </span>
                )}
                {o.avatarId && <SystemAvatar avatarId={o.avatarId} size={24} />}
                <Select.ItemText>
                  {o.textColor ? (
                    <span style={{ color: o.textColor }}>{o.label}</span>
                  ) : (
                    o.label
                  )}
                </Select.ItemText>
                <Select.ItemIndicator
                  className={
                    o.centered
                      ? "absolute right-3"
                      : o.icon
                        ? "ml-auto"
                        : undefined
                  }
                >
                  <CheckIcon />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
  if (!selectable) {
    const display = (
      <span className="inline-flex items-center gap-2">
        {selectedOption?.icon && (
          <span aria-hidden="true">{selectedOption.icon}</span>
        )}
        {selectedOption?.avatarId && (
          <SystemAvatar avatarId={selectedOption.avatarId} size={24} />
        )}
        <span style={{ color: selectedOption?.textColor }}>{displayValue}</span>
      </span>
    );
    return externalLabel ? (
      display
    ) : (
      <span className="choice-field">
        <span id={labelId} className="choice-field-label">
          {label}
        </span>
        {display}
      </span>
    );
  }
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
  label: ReactNode;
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

export function ToggleSwitch({
  label,
  hideLabel,
  checked,
  onChange,
  className,
  children,
}: {
  label: ReactNode;
  hideLabel?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
  className?: string;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <span className="choice-field">
      <label
        htmlFor={id}
        className={hideLabel ? "sr-only" : "choice-field-label cursor-pointer"}
      >
        {label}
      </label>
      <Switch.Root
        id={id}
        className={className ? `toggle-switch ${className}` : "toggle-switch"}
        checked={checked}
        onCheckedChange={onChange}
      >
        <span className="toggle-switch-track" aria-hidden="true">
          <Switch.Thumb className="toggle-switch-thumb">
            {children}
          </Switch.Thumb>
        </span>
      </Switch.Root>
    </span>
  );
}
