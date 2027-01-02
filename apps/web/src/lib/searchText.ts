/** Folds case and Vietnamese diacritics so that "duc" matches "Đức". */
export const normalizeSearchText = (value: string) =>
  value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
