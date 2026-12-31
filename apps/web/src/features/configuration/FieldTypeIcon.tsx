"use client";
import { useTranslations } from "next-intl";
import {
  CalendarIcon,
  CaretDownIcon,
  CheckboxIcon,
  ListBulletIcon,
  PersonIcon,
  RadiobuttonIcon,
  TextAlignLeftIcon,
  TextIcon,
} from "@radix-ui/react-icons";
import { fieldTypes, type CustomField } from "@colen/shared";
import NumberIcon from "@/assets/icons/field-number.svg";

const icons = {
  text: TextIcon,
  textarea: TextAlignLeftIcon,
  number: NumberIcon,
  date: CalendarIcon,
  checkbox: CheckboxIcon,
  radio: RadiobuttonIcon,
  select: CaretDownIcon,
  multiSelect: ListBulletIcon,
  userPicker: PersonIcon,
};

export function FieldTypeIcon({ type }: { type: CustomField["type"] }) {
  const Icon = icons[type];
  return <Icon aria-hidden="true" />;
}

export function useFieldTypeOptions() {
  const t = useTranslations("configuration");
  return fieldTypes.map((value) => ({
    value,
    label: t(value),
    icon: <FieldTypeIcon type={value} />,
  }));
}
