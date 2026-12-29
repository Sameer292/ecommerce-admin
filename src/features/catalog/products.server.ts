import { productVariantKey } from "./variant-options";
export { productVariantKey } from "./variant-options";
import { adjustStockInTransaction } from "../inventory/inventory.server";
import { suggestSlug } from "./slug";
import { collections, collectionProducts } from "@/db/schema/catalog";
import { isNull, inArray, and, eq, gt, gte, ilike, lte, or, sql } from "drizzle-orm";
import { inStaffAudit } from "@/db/audit-actor.server";
import { db } from "@/db/client.server";
import { alphabetical, orderBySort } from "@/db/sort.server";
import { availableStock, categories, products } from "@/db/schema/catalog";
import { stockAdjustments } from "@/db/schema/inventory";
import { orderItems } from "@/db/schema/orders";
import { parseMoneyInput } from "@/lib/money";
import { pageOffset, pageSize, searchPattern } from "@/lib/pagination";
import { defaultAddedSort } from "@/lib/sort";
import type { InventorySearch } from "@/features/inventory/inventory.types";
import { getStoreCurrency } from "@/features/settings/store-currency.server";
import { ActionError } from "@/server/mutation.server";
import type { ProductSearch, ProductValues, StockFilter } from "./catalog.types";
import { productImageUrl } from "./product-media.server";

export const lowStock = lte(availableStock, products.lowStockThreshold);

const stockConditions = {
	in: gt(availableStock, products.lowStockThreshold),
	out: eq(availableStock, 0),
	low: and(gt(availableStock, 0), lowStock),
	at_or_below: lowStock,
};

const productFilter = (
	{ q, status, category, minPriceMinor, maxPriceMinor }: Omit<ProductSearch, "sort">,
	stock?: StockFilter,
) => {
	const pattern = searchPattern(q);
	return and(
		q
			? or(
					ilike(products.name, pattern),
					ilike(products.sku, pattern),
					ilike(sql`${products.variantOptions}::text`, pattern),
				)
			: undefined,
		status ? eq(products.status, status) : undefined,
		category ? eq(products.categoryId, category) : undefined,
		minPriceMinor === undefined ? undefined : gte(products.priceMinor, minPriceMinor),
		maxPriceMinor === undefined ? undefined : lte(products.priceMinor, maxPriceMinor),
		stock ? stockConditions[stock] : undefined,
	);
};

const productSortColumns = {
	name: alphabetical(products.name),
	category: alphabetical(sql`coalesce(${categories.name}, 'Uncategorized')`),
	price: products.priceMinor,
	date: products.createdAt,
	stock: availableStock,
	sku: alphabetical(products.sku),
};

const columns = {
	id: products.id,
	createdAt: products.createdAt,
	name: products.name,
	sku: products.sku,
	imageUrl: products.imageUrl,
	imageKey: products.imageKey,
	status: products.status,
	priceMinor: products.priceMinor,
	stock: products.stock,
	availableStock,
	categoryName: categories.name,
};

export const listProducts = async (
	search: Omit<ProductSearch, "sort"> & { sort?: ProductSearch["sort"] | InventorySearch["sort"] },
	stock?: StockFilter,
) => {
	const where = productFilter(search, stock);
	const [rows, total] = await Promise.all([
		db
			.select(columns)
			.from(products)
			.leftJoin(categories, eq(products.categoryId, categories.id))
			.where(where)
			.orderBy(...orderBySort(productSortColumns, search.sort ?? defaultAddedSort, products.id))
			.limit(search.perPage ?? pageSize)
			.offset(pageOffset(search.page, search.perPage)),
		db.$count(products, where),
	]);
	return {
		rows: rows.map(({ imageKey, imageUrl, ...row }) => ({
			...row,
			imageUrl: productImageUrl(imageKey, imageUrl),
		})),
		total,
	};
};

export const listCatalog = async (search: ProductSearch) => {
	const family = sql<string>`coalesce(${products.variantOf},${products.id})`;
	const matching = db
		.select({ id: family })
		.from(products)
		.where(productFilter({ ...search, category: undefined }, search.availability));
	const where = and(
		isNull(products.variantOf),
		search.category ? eq(products.categoryId, search.category) : undefined,
		search.collection
			? inArray(
					products.id,
					db
						.select({ id: collectionProducts.productId })
						.from(collectionProducts)
						.where(eq(collectionProducts.collectionId, search.collection)),
				)
			: undefined,
		inArray(products.id, matching),
	);
	const totals = db
		.select({
			id: family.as("family_id"),
			minimum: sql<number>`min(${products.priceMinor})`.mapWith(Number).as("minimum"),
			maximum: sql<number>`max(${products.priceMinor})`.mapWith(Number).as("maximum"),
			units: sql<number>`sum(${availableStock})`.mapWith(Number).as("units"),
		})
		.from(products)
		.groupBy(family)
		.as("totals");
	const [items, total] = await Promise.all([
		db
			.select({
				...columns,
				priceMinor: totals.minimum,
				maxPriceMinor: totals.maximum,
				availableStock: totals.units,
			})
			.from(products)
			.innerJoin(totals, eq(products.id, totals.id))
			.leftJoin(categories, eq(products.categoryId, categories.id))
			.where(where)
			.orderBy(
				...orderBySort(
					{ ...productSortColumns, price: totals.minimum, stock: totals.units },
					search.sort ?? defaultAddedSort,
					products.id,
				),
			)
			.limit(search.perPage ?? pageSize)
			.offset(pageOffset(search.page, search.perPage)),
		db.$count(products, where),
	]);
	const children = items.length
		? await db
				.select({
					id: products.id,
					variantOf: products.variantOf,
					sku: products.sku,
					name: products.name,
					priceMinor: products.priceMinor,
					availableStock,
					status: products.status,
				})
				.from(products)
				.where(
					inArray(
						products.variantOf,
						items.map((item) => item.id),
					),
				)
				.orderBy(products.sku)
		: [];
	return {
		total,
		rows: items.map(({ imageKey, imageUrl, ...item }) => ({
			...item,
			imageUrl: productImageUrl(imageKey, imageUrl),
			variants: children.filter((child) => child.variantOf === item.id),
		})),
	};
};

export const findProduct = async (id: string) => {
	const [product] = await db.select().from(products).where(eq(products.id, id));
	return product;
};

export const listProductVariants = (id: string) =>
	db
		.select({
			id: products.id,
			name: products.name,
			sku: products.sku,
			priceMinor: products.priceMinor,
			status: products.status,
			version: products.version,
			publishedAt: products.publishedAt,
			variantOptions: products.variantOptions,
			availableStock,
		})
		.from(products)
		.where(eq(products.variantOf, id))
		.orderBy(products.name, products.id);

export const productHasHistory = async (id: string) => {
	const [orders, stock] = await Promise.all([
		db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.productId, id)).limit(1),
		db
			.select({ id: stockAdjustments.id })
			.from(stockAdjustments)
			.where(eq(stockAdjustments.productId, id))
			.limit(1),
	]);
	return orders.length > 0 || stock.length > 0;
};

export const saveProduct = async (values: ProductValues, staffId?: string, imageKey?: string) => {
	const currency = await getStoreCurrency();
	const priceMinor = parseMoneyInput(values.price, currency);
	if (priceMinor === null) throw new ActionError(`Enter a valid ${currency} price.`, "price");
	const { collectionIds, newCollection, variantBatch, ...product } = values;
	return inStaffAudit(staffId, async (transaction) => {
		const productId = await persistProduct(transaction, product, priceMinor, imageKey);
		if (variantBatch?.length) {
			if (product.variantOf || !staffId)
				throw new ActionError("Manage variants from a parent product.");
			for (const row of variantBatch) {
				const amount = parseMoneyInput(row.price, currency);
				if (amount === null)
					throw new ActionError(`Enter a valid ${currency} price for ${row.sku}.`);
				let childId: string;
				if ("id" in row) {
					const [changed] = await transaction
						.update(products)
						.set({
							sku: row.sku,
							status: row.status,
							priceMinor: amount,
							version: sql`${products.version}+1`,
							updatedAt: new Date(),
						})
						.where(
							and(
								eq(products.id, row.id),
								eq(products.variantOf, productId),
								eq(products.version, row.version),
							),
						)
						.returning({ id: products.id });
					if (!changed) throw new ActionError(`Variant ${row.sku} changed. Refresh before saving.`);
					childId = changed.id;
				} else {
					const suffix = suggestSlug(row.sku) || crypto.randomUUID();
					const name = [product.name, ...row.options.map((item) => item.value)]
						.join(" · ")
						.slice(0, 120)
						.replace(/[\uD800-\uDBFF]$/, "");
					childId = await persistProduct(
						transaction,
						{
							id: undefined,
							categoryId: product.categoryId,
							description: product.description,
							name,
							slug: `${product.slug.slice(0, 99 - suffix.length).replace(/-$/, "")}-${suffix}`,
							sku: row.sku,
							price: row.price,
							status: row.status,
							imageUrl: row.imageUrl,
							variantOf: productId,
							variantOptions: row.options,
						},
						amount,
					);
				}
				if (row.delta)
					await adjustStockInTransaction(transaction, {
						id: crypto.randomUUID(),
						productId: childId,
						staffId,
						delta: row.delta,
						reason: "Variant stock adjustment",
						reference: product.sku,
					});
			}
		}
		if (collectionIds || newCollection) {
			if (product.variantOf) throw new ActionError("Assign collections on the parent product.");
			const selected = new Set(collectionIds);
			if (newCollection) {
				const slug = suggestSlug(newCollection);
				if (!slug)
					throw new ActionError("Create this collection with a custom slug in Collections.");
				const [created] = await transaction
					.insert(collections)
					.values({ name: newCollection, slug })
					.returning({ id: collections.id });
				selected.add(created.id);
			}
			const current = await transaction
				.select()
				.from(collectionProducts)
				.where(eq(collectionProducts.productId, productId));
			const removed = current.filter((row) => !selected.delete(row.collectionId));
			const changed = [...selected, ...removed.map((row) => row.collectionId)];
			if (changed.length)
				await transaction
					.update(collections)
					.set({ version: sql`${collections.version}+1` })
					.where(inArray(collections.id, changed));
			if (removed.length)
				await transaction.delete(collectionProducts).where(
					inArray(
						collectionProducts.id,
						removed.map((row) => row.id),
					),
				);
			if (selected.size)
				await transaction.insert(collectionProducts).values(
					[...selected].map((collectionId) => ({
						collectionId,
						productId,
						position: 2147483647,
					})),
				);
		}
		return productId;
	});
};

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const persistProduct = async (
	transaction: Transaction,
	{ id, price: _price, version, variantOf, variantOptions, ...values }: ProductValues,
	priceMinor: number,
	imageKey?: string,
) => {
	const variantKey = productVariantKey(variantOptions);
	const variant = { variantOf, variantOptions, variantKey };
	if (!id) {
		if (variantOf) {
			const [parent] = await transaction
				.select({ variantOf: products.variantOf })
				.from(products)
				.where(eq(products.id, variantOf))
				.for("update");
			if (!parent || parent.variantOf)
				throw new ActionError("Choose a parent product to add this variant.");
			if ((await transaction.$count(products, eq(products.variantOf, variantOf))) >= 100)
				throw new ActionError("A product can have up to 100 variants.");
		}
		const [created] = await transaction
			.insert(products)
			.values({ ...values, ...variant, priceMinor, imageKey })
			.returning({ id: products.id });
		return created.id;
	}
	const [updated] = await transaction
		.update(products)
		.set({
			...values,
			variantOptions,
			variantKey,
			priceMinor,
			imageKey,
			updatedAt: new Date(),
			version: sql`${products.version} + 1`,
		})
		.where(
			and(
				eq(products.id, id),
				eq(products.version, version ?? -1),
				variantOf ? eq(products.variantOf, variantOf) : isNull(products.variantOf),
			),
		)
		.returning({ id: products.id });
	if (!updated)
		throw new ActionError("This product changed or was removed. Refresh before saving.");
	return updated.id;
};

export const deleteProduct = (id: string, staffId?: string) =>
	inStaffAudit(staffId, async (transaction) => {
		const [product] = await transaction
			.select({ publishedAt: products.publishedAt })
			.from(products)
			.where(eq(products.id, id))
			.for("update");
		if (product?.publishedAt)
			throw new ActionError("Archive published products to retain storefront links.");
		await transaction.delete(products).where(eq(products.id, id));
	});
