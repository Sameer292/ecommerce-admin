import { expect, test } from "@playwright/test";
import { signIn } from "./staff";

const mug = { name: "Alpine Travel Mug", exact: true };

test.describe("narrow products list", () => {
	test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

	test("product names and SKUs remain readable at 390 pixels", async ({ page }) => {
		await signIn(page, "/products?q=Alpine");
		await expect(page.getByRole("columnheader", { name: "Added" })).toHaveAttribute(
			"aria-sort",
			"descending",
		);
		await expect(page.getByRole("table", { name: "Products" }).getByRole("checkbox")).toHaveCount(
			0,
		);
		const row = page.getByRole("row").filter({ has: page.getByRole("link", mug) });
		await expect(row).toBeVisible();
		await expect(row).toContainText(/DEMO|DEMO-/i);
		const box = await row.locator("td").first().boundingBox();
		expect(box?.height).toBeLessThan(120);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
	});
});

test("applies mobile order filters from the search bar", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signIn(page, "/orders");
	await expect(page.getByText("Date, total and shipping filters", { exact: true })).toBeHidden();
	await page.getByRole("button", { name: "Order filters", exact: true }).click();
	const sheet = page.getByRole("dialog", { name: "Date, total and shipping filters" });
	await sheet.getByRole("combobox", { name: "Shipping state" }).click();
	await page.getByRole("option", { name: "In transit" }).click();
	await sheet.getByRole("button", { name: "Placed from", exact: true }).click();
	const today = page.getByRole("gridcell").and(page.locator('[data-today="true"]'));
	const placedFrom = await today.getAttribute("data-day");
	expect(placedFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	await today.getByRole("button").click();
	await sheet.getByLabel("Minimum total (USD)").fill("0");
	await expect(page).not.toHaveURL(/shipping=in_transit/);
	await sheet.getByRole("button", { name: "Apply filters" }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole("button", { name: "Order filters (filters applied)" })).toBeVisible();
	const search = new URL(page.url()).searchParams;
	expect(search.get("shipping")).toBe("in_transit");
	expect(search.get("placedFrom")).toBe(placedFrom);
	expect(search.get("minTotalMinor")).toBe("0");
});

test("protects a dirty record and restores the filtered list after leaving", async ({ page }) => {
	await signIn(page, "/products?q=Alpine&sort=price.desc&perPage=50");
	await page.getByRole("link", mug).click();
	const name = page.locator("input[name=name]");
	await name.fill("Unsaved product title");
	const cancel = page.getByRole("link", { name: "Cancel", exact: true });
	const deniedNavigation = page.waitForEvent("dialog").then(async (dialog) => {
		expect(dialog.message()).toMatch(/unsaved changes/i);
		await dialog.dismiss();
	});
	await Promise.all([deniedNavigation, cancel.click()]);
	await expect(name).toHaveValue("Unsaved product title");
	const leave = page.waitForEvent("dialog").then((dialog) => dialog.accept());
	await Promise.all([leave, cancel.click()]);
	await expect(page.getByRole("link", mug)).toBeVisible();
	const search = new URL(page.url()).searchParams;
	expect(search.get("q")).toBe("Alpine");
	expect(search.get("sort")).toBe("price.desc");
	expect(search.get("perPage")).toBe("50");
});

test("viewers see readable details and cannot open Team", async ({ page }) => {
	await signIn(page, "/products?q=Alpine", "VIEWER");
	await page.getByRole("link", mug).click();
	await expect(page.getByText("Read-only access", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Save product" })).toHaveCount(0);
	await page.goto("/team");
	await expect(page.getByRole("heading", { name: "Access denied", exact: true })).toBeVisible();
});

test("category icons can be found and chosen by accessible name", async ({ page }) => {
	await signIn(page, "/categories/new");
	await page.getByRole("button", { name: "Icon, Folder" }).click();
	await page.getByRole("searchbox", { name: "Search icons" }).fill("Gift");
	await page.getByRole("button", { name: "Gift", exact: true }).click();
	await expect(page.getByRole("button", { name: "Icon, Gift" })).toBeVisible();
});

test("admin sections have a single compact heading and accessible navigation", async ({ page }) => {
	test.setTimeout(60_000);
	test.skip(
		!process.env.E2E_OWNER_EMAIL || !process.env.E2E_OWNER_PASSWORD,
		"Requires a local owner fixture.",
	);
	await signIn(page, "/dashboard", "OWNER");
	for (const [path, title] of [
		["dashboard", "Dashboard"],
		["orders", "Orders"],
		["customers", "Customers"],
		["products", "Products"],
		["collections", "Collections"],
		["categories", "Categories"],
		["inventory", "Inventory"],
		["settings", "Settings"],
		["team", "Team"],
		["audit", "Audit history"],
	]) {
		await page.goto(`/${path}`, { waitUntil: "domcontentloaded" });
		const heading = page.getByRole("heading", { level: 1 });
		await expect(heading).toHaveCount(1);
		await expect(heading).toHaveText(title);
		await expect(heading).toHaveCSS("font-weight", "700");
		await expect(heading).toHaveCSS("font-size", "20px");
		await expect(page.locator("main > header p")).toHaveCount(0);
	}
	await page.setViewportSize({ width: 360, height: 680 });
	await page.getByRole("button", { name: "Open navigation" }).click();
	await page
		.getByRole("navigation", { name: "Main navigation" })
		.getByRole("link", { name: "Categories" })
		.click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Categories");
	await expect(page.getByRole("link", { name: "Add category" })).toHaveCount(1);
	await expect(page.getByRole("button", { name: "Toggle color theme" })).toBeVisible();
});
