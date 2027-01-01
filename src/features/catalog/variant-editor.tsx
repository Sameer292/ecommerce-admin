import { useContext, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FormSection } from "@/components/admin/form-section";
import { TextField, FieldValidation } from "@/components/admin/form-fields";
import { buttonVariants, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/ui/field";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { moneyInput } from "@/lib/format";
import { productStatusOptions } from "./catalog-options";
import { combinations, productVariantKey } from "./variant-options";
import type { listProductVariants } from "./products.server";
import { suggestSlug } from "./slug";

export type SavedVariants = Awaited<ReturnType<typeof listProductVariants>>;
type Row = {
	key: string;
	original?: SavedVariants[number];
	options: string;
	sku: string;
	price: string;
	status: string;
	delta: string;
	imageUrl: string;
};
const labelFor = (options: SavedVariants[number]["variantOptions"]) =>
	options.map(({ name, value }) => `${name}: ${value}`).join("\n");
const payload = (rows: Row[], currency: string) =>
	rows.flatMap(({ original, options, sku, price, status, delta, imageUrl }) => {
		if (
			original &&
			original.sku === sku &&
			moneyInput(original.priceMinor, currency) === price &&
			original.status === status &&
			!Number(delta)
		)
			return [];
		return [
			{
				...(original ? { id: original.id, version: original.version } : { options, imageUrl }),
				sku,
				price,
				status,
				delta: Number(delta),
			},
		];
	});

export const VariantEditor = ({
	parentId,
	saved,
	currency,
	price,
	status,
}: {
	parentId?: string;
	saved: SavedVariants;
	currency: string;
	price: string;
	status: string;
}) => {
	const [rows, setRows] = useState<Row[]>(() =>
		saved.map((original) => ({
			key: productVariantKey(original.variantOptions) ?? original.id,
			original,
			options: labelFor(original.variantOptions),
			sku: original.sku,
			price: moneyInput(original.priceMinor, currency),
			status: original.status,
			delta: "",
			imageUrl: "",
		})),
	);
	const [axes, setAxes] = useState<{ id: string; name: string; values: string }[]>([]);
	const [error, setError] = useState("");
	const validation = useContext(FieldValidation)?.variantBatch;
	const [bulkPrice, setBulkPrice] = useState("");
	const [bulkStock, setBulkStock] = useState("");
	const generate = (form: HTMLFormElement | null) => {
		try {
			const prefix = String(new FormData(form ?? undefined).get("sku") ?? "")
				.trim()
				.toUpperCase();
			if (!prefix) throw new Error("Enter the product SKU first.");
			const keys = new Set(rows.map((row) => row.key));
			const skus = new Set(rows.map((row) => row.sku.trim().toUpperCase()));
			const additions: Row[] = [];
			for (const options of combinations(axes)) {
				const key = productVariantKey(options);
				if (!key || keys.has(key)) continue;
				const suffix =
					suggestSlug(options.map((item) => item.value).join("-"))
						.toUpperCase()
						.slice(0, 48) || "VAR";
				const base = `${prefix.slice(0, 26)}-${suffix}`;
				let sku = base;
				for (let n = 2; skus.has(sku) || sku === prefix; n++) sku = `${base}-${n}`;
				skus.add(sku);
				additions.push({
					key,
					options: labelFor(options),
					sku,
					price,
					status,
					delta: "",
					imageUrl: "",
				});
			}
			if (!additions.length) throw new Error("All these combinations already exist.");
			if (rows.length + additions.length > 100)
				throw new Error("A product can have up to 100 variants.");
			setRows([...rows, ...additions]);
			setAxes([]);
			setError("");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Check the options.");
		}
	};
	const change = (key: string, patch: Partial<Row>) =>
		setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
	return (
		<FormSection
			title="Variants"
			description="Generate combinations from up to five options. Existing combinations keep their prices and stock."
		>
			{parentId && (
				<Link
					to="/products/new"
					search={{ variantOf: parentId }}
					className={buttonVariants({ variant: "outline", className: "w-fit" })}
				>
					Add variant
				</Link>
			)}
			<input type="hidden" name="pendingOptions" value={axes.length ? JSON.stringify(axes) : ""} />
			<input type="hidden" name="variantBatch" value={JSON.stringify(payload(rows, currency))} />
			{axes.map((axis) => (
				<div key={axis.id} className="grid items-end gap-2 sm:grid-cols-[1fr_2fr_auto]">
					<TextField
						label="Option name"
						placeholder="Color"
						maxLength={40}
						value={axis.name}
						onChange={(event) =>
							setAxes(
								axes.map((item) => (item === axis ? { ...item, name: event.target.value } : item)),
							)
						}
					/>
					<TextField
						label="Values separated by commas"
						placeholder="Black, White, Blue"
						maxLength={7100}
						value={axis.values}
						onChange={(event) =>
							setAxes(
								axes.map((item) =>
									item === axis ? { ...item, values: event.target.value } : item,
								),
							)
						}
					/>
					<Button
						type="button"
						variant="ghost"
						onClick={() => {
							setAxes(axes.filter((item) => item !== axis));
							setError("");
						}}
					>
						Remove option
					</Button>
				</div>
			))}
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					variant="outline"
					disabled={axes.length >= 5 || rows.length >= 100}
					onClick={() => setAxes([...axes, { id: crypto.randomUUID(), name: "", values: "" }])}
				>
					Add option
				</Button>
				{axes.length > 0 && (
					<Button type="button" onClick={(event) => generate(event.currentTarget.form)}>
						Generate variants
					</Button>
				)}
			</div>
			{(error || validation) && <FieldError>{error || validation}</FieldError>}
			{rows.length > 0 && (
				<>
					<div className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
						<TextField
							name="bulkPrice"
							label={`Bulk price (${currency})`}
							inputMode="decimal"
							value={bulkPrice}
							onChange={(event) => setBulkPrice(event.target.value)}
						/>
						<TextField
							name="bulkStock"
							label="Stock to add per variant"
							type="number"
							min={0}
							max={1000000}
							value={bulkStock}
							onChange={(event) => setBulkStock(event.target.value)}
						/>
						<Button
							type="button"
							variant="outline"
							disabled={!bulkPrice && !bulkStock}
							onClick={() => {
								setRows(
									rows.map((row) => ({
										...row,
										price: bulkPrice || row.price,
										delta: bulkStock || row.delta,
									})),
								);
								setBulkPrice("");
								setBulkStock("");
							}}
						>
							Apply to all {rows.length}
						</Button>
					</div>
					<p className="text-sm text-muted-foreground">
						Stock changes are added to available units on save. Use negative numbers to reduce
						existing stock. Open a saved variant to edit its image and options.
					</p>
					<Table scrollLabel="Product variants" aria-label="Product variants">
						<TableHeader>
							<TableRow>
								{[
									"Combination",
									"SKU",
									`Price (${currency})`,
									"Available",
									"Stock change",
									"Status",
									"Image / actions",
								].map((title) => (
									<TableHead key={title}>{title}</TableHead>
								))}
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((row) => {
								const label = row.options.replaceAll("\n", " · ");
								const original = row.original;
								return (
									<TableRow key={row.key}>
										<TableCell className="whitespace-pre-line">
											{original ? (
												<Link
													className="underline"
													to="/products/$productId"
													params={{ productId: original.id }}
												>
													{row.options}
												</Link>
											) : (
												row.options
											)}
										</TableCell>
										<TableCell>
											<Input
												className="min-w-36"
												aria-label={`SKU for ${label}`}
												required
												maxLength={80}
												readOnly={!!original?.publishedAt}
												value={row.sku}
												onChange={(event) => change(row.key, { sku: event.target.value })}
											/>
										</TableCell>
										<TableCell>
											<Input
												className="min-w-24"
												aria-label={`Price for ${label}`}
												required
												maxLength={24}
												inputMode="decimal"
												value={row.price}
												onChange={(event) => change(row.key, { price: event.target.value })}
											/>
										</TableCell>
										<TableCell>{original?.availableStock ?? 0}</TableCell>
										<TableCell>
											<Input
												className="min-w-24"
												aria-label={`Stock change for ${label}`}
												type="number"
												min={original ? -original.availableStock : 0}
												max={1000000}
												placeholder="0"
												value={row.delta}
												onChange={(event) => change(row.key, { delta: event.target.value })}
											/>
										</TableCell>
										<TableCell>
											<select
												aria-label={`Status for ${label}`}
												className="rounded-md border bg-background p-2"
												value={row.status}
												onChange={(event) => change(row.key, { status: event.target.value })}
											>
												{productStatusOptions.map((item) => (
													<option key={item.value} value={item.value}>
														{item.label}
													</option>
												))}
											</select>
										</TableCell>
										<TableCell>
											{original ? (
												<Link
													className="underline"
													to="/inventory/$productId"
													params={{ productId: original.id }}
												>
													Inventory
												</Link>
											) : (
												<div className="flex gap-2">
													<Input
														aria-label={`Image URL for ${label}`}
														className="min-w-32"
														type="url"
														pattern="https://.+"
														maxLength={2000}
														placeholder="https://"
														value={row.imageUrl}
														onChange={(event) => change(row.key, { imageUrl: event.target.value })}
													/>
													<Button
														type="button"
														variant="ghost"
														onClick={() => setRows(rows.filter((item) => item !== row))}
													>
														Exclude
													</Button>
												</div>
											)}
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</>
			)}
		</FormSection>
	);
};
