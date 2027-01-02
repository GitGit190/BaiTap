import { Cross2Icon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";

export function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const c = useTranslations("common");
  return (
    <div className="relative flex min-w-0 max-w-full flex-1">
      <MagnifyingGlassIcon
        aria-hidden
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${value ? "right-10" : "right-3"}`}
      />
      <input
        type="text"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full min-w-0 pl-4 ${value ? "pr-16" : "pr-9"}`}
      />
      {value && (
        <button
          type="button"
          aria-label={c("clearSearch")}
          className="icon-button search-clear absolute right-1 top-1/2 -translate-y-1/2"
          onClick={() => onChange("")}
        >
          <Cross2Icon aria-hidden />
        </button>
      )}
    </div>
  );
}
