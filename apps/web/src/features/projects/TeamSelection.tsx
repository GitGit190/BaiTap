import { useState } from "react";
import { useTranslations } from "next-intl";
import { Cross2Icon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import type { AvatarId } from "@colen/shared";
import { Check } from "@/components/ui/Controls";

type TeamOption = { id: string; name: string; avatarId: AvatarId };

export function TeamSelection({
  teams,
  selected,
  onChange,
  searchLabel,
  emptyLabel,
  multiple = false,
  disabled = false,
  failed = [],
}: {
  teams: TeamOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  searchLabel: string;
  emptyLabel: string;
  multiple?: boolean;
  disabled?: boolean;
  failed?: string[];
}) {
  const t = useTranslations("projects");
  const c = useTranslations("common");
  const [search, setSearch] = useState("");
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replaceAll("đ", "d");
  const term = normalize(search.trim());
  const visible = teams.filter((team) => normalize(team.name).includes(term));

  return (
    <div className="stack">
      <div className="relative flex min-w-0 max-w-full flex-1">
        <MagnifyingGlassIcon
          aria-hidden
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${search ? "right-10" : "right-3"}`}
        />
        <input
          type="text"
          role="searchbox"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={`w-full min-w-0 pl-4 ${search ? "pr-16" : "pr-9"}`}
        />
        {search && (
          <button
            type="button"
            aria-label={c("clearSearch")}
            className="icon-button search-clear absolute right-1 top-1/2 -translate-y-1/2"
            onClick={() => setSearch("")}
          >
            <Cross2Icon aria-hidden />
          </button>
        )}
      </div>
      {visible.length ? (
        <div className="panel rows max-h-[min(38vh,20rem)] overflow-y-auto">
          {visible.map((team) => (
            <div className="row" key={team.id}>
              <Check
                label={
                  <span className="inline-flex items-center gap-2">
                    {/* The adjacent team name provides the accessible label. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/avatars/${team.avatarId}.svg`}
                      alt=""
                      width={24}
                      height={24}
                    />
                    {team.name}
                  </span>
                }
                checked={selected.includes(team.id)}
                disabled={disabled}
                onChange={(checked) =>
                  onChange(
                    checked
                      ? multiple
                        ? [...selected, team.id]
                        : [team.id]
                      : selected.filter((id) => id !== team.id),
                  )
                }
              />
              {failed.includes(team.id) && (
                <span className="subtle">{c("retry")}</span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">{term ? t("noMatchingTeams") : emptyLabel}</p>
      )}
    </div>
  );
}
