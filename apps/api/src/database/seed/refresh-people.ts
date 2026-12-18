import type { Db } from "../schema";
import { demoDisplayNames, demoJobTitle } from "./people";
import fixture from "./seed.json";

const placeholderTitles = new Set([
  "Contributor",
  "Developer",
  "Reviewer",
  "Team Lead",
]);
const legacyGroupTitles: Record<string, string> = {
  Mobile: "iOS Engineer",
  Platform: "Platform Engineer",
  Analytics: "Data Analyst",
  "Design Systems": "Designer",
};
const originalMemberships = {
  "Web:minh@colen.test": ["Developer", "Frontend Developer"],
  "Web:an@colen.test": ["Developer", "QA Engineer"],
  "Web:viewer@colen.test": ["Reviewer", "Support Specialist"],
  "Checkout:linh@colen.test": ["Developer", "Payments Engineer"],
  "Growth:lena.phan@colen.test": ["Product Designer", "Growth Product Manager"],
} as Record<string, readonly [string, string]>;
const knownDemoEmails = new Set([
  ...fixture.users.map(([login]) => `${login}@colen.test`),
  ...fixture.groups.flatMap((group) =>
    group.members.map((person) => person.email),
  ),
]);

export function refreshDemoPeople(db: Db) {
  const usersById = new Map(db.users.map((user) => [user.id, user]));
  const teamsById = new Map(db.teams.map((team) => [team.id, team.name]));
  const namesInUse = new Set(db.users.map((user) => user.displayName));
  const availableNames = [...demoDisplayNames()].filter(
    (name) => !namesInUse.has(name),
  );
  const rosterPosition = new Map<string, number>();
  let names = 0;
  let titles = 0;

  for (const user of db.users) {
    const number = /^member\.(\d+)@colen\.test$/.exec(user.email)?.[1];
    if (!number || user.displayName !== `Demo Member ${number}`) continue;
    const name = availableNames.pop();
    if (!name) break;
    user.displayName = name;
    names++;
  }

  for (const membership of db.teamMembers) {
    const user = usersById.get(membership.userId);
    const teamName = teamsById.get(membership.teamId);
    if (!user || !teamName) continue;
    const position = rosterPosition.get(membership.teamId) ?? 0;
    rosterPosition.set(membership.teamId, position + 1);
    const oldTitle = membership.jobTitle;
    if (!oldTitle) continue;
    const fixtureMember = fixture.groups
      .find((group) => group.name === teamName)
      ?.members.find((member) => member.email === user.email);
    const original = originalMemberships[`${teamName}:${user.email}`];
    let title: string | undefined;
    if (original?.[0] === oldTitle) {
      title = original[1];
    } else if (
      fixtureMember &&
      (placeholderTitles.has(oldTitle) ||
        oldTitle === legacyGroupTitles[teamName])
    ) {
      title = fixtureMember.jobTitle;
    } else if (
      placeholderTitles.has(oldTitle) &&
      (/^member\.\d+@colen\.test$/.test(user.email) ||
        (oldTitle === "Contributor" && knownDemoEmails.has(user.email)))
    ) {
      title = demoJobTitle(teamName, position);
    }
    if (title && title !== oldTitle) {
      membership.jobTitle = title;
      titles++;
    }
  }
  return { names, titles };
}
