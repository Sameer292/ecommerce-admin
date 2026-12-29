import type { Product } from "./catalog.types";
export const productVariantKey = (variantOptions: Product["variantOptions"] | undefined) =>
	variantOptions
		? JSON.stringify(
				variantOptions
					.map(({ name, value }) => [
						name.normalize("NFKC").toLowerCase(),
						value.normalize("NFKC").toLowerCase(),
					])
					.sort(([left], [right]) => (left < right ? -1 : left === right ? 0 : 1)),
			)
		: undefined;

export const combinations = (axes: { name: string; values: string }[]) => {
	let rows: Product["variantOptions"][] = [[]];
	const names = new Set<string>();
	if (!axes.length || axes.length > 5) throw new Error("Use one to five options.");
	for (const axis of axes) {
		const name = axis.name.trim();
		const key = name.normalize("NFKC").toLowerCase();
		const values = axis.values
			.split(",")
			.map((value) => value.trim())
			.filter(Boolean);
		if (!name || name.includes(":") || name.length > 40 || names.has(key))
			throw new Error("Use unique option names of up to 40 characters without colons.");
		names.add(key);
		if (
			!values.length ||
			values.some((value) => value.length > 70) ||
			new Set(values.map((value) => value.normalize("NFKC").toLowerCase())).size !== values.length
		)
			throw new Error(`Enter unique ${name} values of up to 70 characters.`);
		if (rows.length * values.length > 100)
			throw new Error("Generate up to 100 combinations at once.");
		rows = rows.flatMap((row) => values.map((value) => [...row, { name, value }]));
	}
	return rows;
};
