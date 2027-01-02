"use client";
import {
  CalendarIcon,
  CaretDownIcon,
  CheckboxIcon,
  ListBulletIcon,
  PersonIcon,
  RadiobuttonIcon,
  TextAlignLeftIcon,
  TextIcon,
  UploadIcon,
} from "@radix-ui/react-icons";
import { type CustomField } from "@colen/shared";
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
  attachment: UploadIcon,
};

export function FieldTypeIcon({ type }: { type: CustomField["type"] }) {
  const Icon = icons[type];
  return <Icon aria-hidden="true" width={17} height={17} />;
}
