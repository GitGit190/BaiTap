import type { Page } from "@playwright/test";

/** The demo button signs in an account that only exists in the demo data, not in fresh test data. */
export async function fillSeededAccount(page: Page) {
  const email = page.locator('input[type="email"], input[name="email"]').first();
  if (!(await email.inputValue()).startsWith("admin@")) await email.fill("minh@colen.test");
}
