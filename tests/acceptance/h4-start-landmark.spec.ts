import { expect, test } from "@playwright/test";

test("the start page welcome card is a named region", async ({ page }) => {
	await page.goto("/");

	await expect(
		page.locator('.card.welcome[role="region"]').and(
			page.getByRole("region", {
				name: "Appointment preparation",
				exact: true,
			}),
		),
	).toBeVisible();
});
