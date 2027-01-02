import { useState } from "react";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Accordion } from "radix-ui";
import type { Permission } from "@colen/shared";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { Modal } from "@/components/ui/Modal";
import { QueryState } from "@/components/ui/QueryState";
import { SearchBox } from "@/components/ui/SearchBox";
import { useWrite } from "@/hooks/useWrite";
import type { ProjectScope } from "@/layouts/Workspace";
import { normalizeSearchText } from "@/lib/searchText";
import { projectsApi, type Member } from "@/services/projectsApi";
import { AddProjectMembersDialog } from "./AddProjectMembersDialog";
import { PermissionFields } from "./PermissionFields";

export function Members(scope: ProjectScope) {
  const { projectApiPath, admin, profile, project } = scope;
  const t = useTranslations("projects"),
    c = useTranslations("common");
  const [edit, set] = useState<Member | null>();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const members = projectsApi.useMembersQuery(projectApiPath);
  const list = members.currentData;
  const users = projectsApi.useUsersQuery(undefined, { skip: !admin });
  if (members.error || !list) return <QueryState query={members} />;
  const term = normalizeSearchText(search.trim());
  const matching = list.filter(({ user }) =>
    normalizeSearchText(user.displayName).includes(term),
  );
  const groups = [
    ...project.teams.map((team) => ({
      id: team.teamId,
      name: team.name,
      avatarId: team.avatarId,
      members: matching.filter((member) =>
        member.teamIds.includes(team.teamId),
      ),
    })),
    {
      id: "other",
      name: t("membersWithoutVisibleTeam"),
      avatarId: undefined,
      members: matching.filter((member) => !member.teamIds.length),
    },
  ].filter((group) => group.members.length);
  return (
    <>
      <div className="toolbar">
        <SearchBox
          label={t("searchProjectMembers")}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setCollapsed([]);
          }}
        />
        {admin && (
          <button className="primary" onClick={() => set(null)}>
            {t("addMember")}
          </button>
        )}
      </div>
      {!groups.length && (
        <p className="empty">{term ? t("noMatchingMembers") : c("empty")}</p>
      )}
      <Accordion.Root
        type="multiple"
        className="stack"
        value={groups
          .filter((group) => !collapsed.includes(group.id))
          .map((group) => group.id)}
        onValueChange={(open) =>
          setCollapsed(
            groups
              .filter((group) => !open.includes(group.id))
              .map((group) => group.id),
          )
        }
      >
        {groups.map((group) => (
          <Accordion.Item className="panel" key={group.id} value={group.id}>
            <Accordion.Header asChild>
              <h2>
                <Accordion.Trigger className="group flex w-full items-center gap-2 px-3 py-3 text-start">
                  <ChevronDownIcon
                    aria-hidden
                    className="shrink-0 group-data-[state=closed]:-rotate-90"
                  />
                  {group.avatarId && (
                    // The avatar is decorative because the team name follows it.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/avatars/${group.avatarId}.svg`}
                      alt=""
                      width={24}
                      height={24}
                      className="shrink-0"
                    />
                  )}
                  <span className="grow wrap-anywhere">{group.name}</span>
                  <span className="subtle">{group.members.length}</span>
                </Accordion.Trigger>
              </h2>
            </Accordion.Header>
            <Accordion.Content className="rows">
              {group.members.map((m) => (
                <div className="row" key={m.user.id}>
                  {admin ? (
                    <Link
                      href={`/admin/users/${m.user.id}`}
                      aria-label={m.user.displayName}
                      className="shrink-0 rounded-full focus-visible:outline"
                    >
                      <InitialsAvatar name={m.user.displayName} />
                    </Link>
                  ) : (
                    <InitialsAvatar name={m.user.displayName} />
                  )}
                  <div className="min-w-0 grow wrap-anywhere">
                    {admin ? (
                      <Link
                        href={`/admin/users/${m.user.id}`}
                        className="font-semibold hover:underline focus-visible:underline"
                      >
                        {m.user.displayName}
                      </Link>
                    ) : (
                      <strong>{m.user.displayName}</strong>
                    )}
                    <p className="subtle">
                      {t(m.preset === "MANAGER" ? "manager" : "base")}
                    </p>
                  </div>
                  <button
                    className="secondary"
                    disabled={
                      !admin &&
                      (m.user.id === profile.user.id ||
                        m.preset === "MANAGER" ||
                        m.permissions.includes("MANAGE_PERMISSIONS"))
                    }
                    onClick={() => set(m)}
                  >
                    {t("permissions")}
                  </button>
                </div>
              ))}
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
      {edit !== undefined &&
        (edit ? (
          <PermissionForm
            scope={scope}
            member={edit}
            close={() => set(undefined)}
          />
        ) : (
          <AddProjectMembersDialog
            scope={scope}
            members={list}
            users={users.data ?? []}
            close={() => set(undefined)}
          />
        ))}
    </>
  );
}

function PermissionForm({
  scope,
  member,
  close,
}: {
  scope: ProjectScope;
  member: Member;
  close: () => void;
}) {
  const t = useTranslations("projects"),
    c = useTranslations("common");
  const [preset, setPreset] = useState(member.preset),
    [keys, setKeys] = useState<Permission[]>(member.permissions);
  const { write, isLoading } = useWrite();
  return (
    <Modal title={member.user.displayName} close={close}>
      <div className="stack">
        <PermissionFields
          preset={preset}
          permissions={keys}
          roleLocked={!scope.admin}
          isLocked={(key) =>
            !scope.admin &&
            (key === "MANAGE_PERMISSIONS" ||
              !scope.project.permissions.includes(key))
          }
          onChange={(nextPreset, nextKeys) => {
            setPreset(nextPreset);
            setKeys(nextKeys);
          }}
        />
        {!scope.admin && <small>{t("locked")}</small>}
        <button
          disabled={isLoading}
          className="primary"
          onClick={() =>
            write(
              {
                url:
                  scope.projectApiPath +
                  "/members/" +
                  member.user.id +
                  "/permissions",
                method: "PUT",
                version: member.version,
                data: { preset, permissions: keys },
              },
              close,
            )
          }
        >
          {c("save")}
        </button>
      </div>
    </Modal>
  );
}
