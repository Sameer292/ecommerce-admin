import assert from "node:assert/strict";
import { test } from "node:test";
import { combinations, productVariantKey } from "../src/features/catalog/variant-options";
test("generate distinct combinations and match existing options regardless of order", () => {
	const rows = combinations([
		{ name: "Color", values: "Black, White, Blue" },
		{ name: "Size", values: "S,M,L, XL" },
		{ name: "Material", values: "Cotton,Polyester" },
	]);
	assert.equal(new Set(rows.map(productVariantKey)).size, 24);
	assert.equal(productVariantKey(rows[0]), productVariantKey([...rows[0]].reverse()));
	assert.throws(() => combinations([{ name: "Size", values: "M,m" }]), /unique/);
	assert.throws(
		() =>
			combinations([{ name: "Size", values: Array.from({ length: 101 }, (_, i) => i).join(",") }]),
		/100/,
	);
});
