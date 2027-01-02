import { expect, it } from "vitest";
import { businessDate, daysBetween } from "./businessDate";

it("cuts days at midnight in Vietnam", () => {
  expect(businessDate("2026-12-01T16:59:59.000Z")).toBe("2026-12-01");
  expect(businessDate("2026-12-01T17:00:00.000Z")).toBe("2026-12-02");
});

it("counts signed calendar days across a year boundary", () => {
  expect(daysBetween("2026-12-24", "2027-01-01")).toBe(8);
  expect(daysBetween("2027-01-01", "2026-12-31")).toBe(-1);
  expect(daysBetween("2027-01-01", "2027-01-01")).toBe(0);
});
