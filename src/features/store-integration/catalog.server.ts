import { collections, collectionProducts } from "@/db/schema/catalog";
import { sql, and, asc, eq, exists, ilike, inArray, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client.server";
import { availableStock, categories, products, productSlugs } from "@/db/schema/catalog";
import { productSearchSchema, publishedSlugSchema } from "@/features/catalog/catalog-validation";
import { productImageUrl } from "@/features/catalog/product-media.server";
import { pageOffset, pageSize, searchPattern } from "@/lib/pagination";
import { getStoreCurrency } from "@/features/settings/store-currency.server";
import { env } from "@/server/env.server";
import { checkIntegrationToken } from "./integration-auth.server";
import { integrationError } from "./integration-request.server";

const publishedFields = {
	id: products.id,
	name: products.name,
	slug: products.slug,
	description: products.description,
	sku: products.sku,
	imageUrl: products.imageUrl,
	imageKey: products.imageKey,
	variantOf: products.variantOf,
	options: products.variantOptions,
	priceMinor: products.priceMinor,
	stock: products.stock,
	availableStock,
	category: { id: categories.id, name: categories.name, slug: categories.slug },
};

const publicStock = <Item extends { availableStock: number; imageKey: string; imageUrl: string }>({
	imageKey,
	imageUrl,
	...item
}: Item) => ({
	...item,
	imageUrl: productImageUrl(imageKey, imageUrl),
	availableStock: env.STORE_INVENTORY_AUTHORITY === "admin" ? item.availableStock : null,
});

const variantsByProduct = async (ids: string[]) => {
	const rows = ids.length
		? await db
				.select({
					id: products.id,
					variantOf: products.variantOf,
					name: products.name,
					sku: products.sku,
					imageKey: products.imageKey,
					imageUrl: products.imageUrl,
					priceMinor: products.priceMinor,
					stock: products.stock,
					availableStock,
					options: products.variantOptions,
				})
				.from(products)
				.where(and(inArray(products.variantOf, ids), eq(products.status, "active")))
				.orderBy(products.sku)
		: [];
	const hits = rows.map(publicStock);
	const variants = new Map<string, typeof hits>();
	for (const row of hits) {
		if (!row.variantOf) continue;
		const group = variants.get(row.variantOf) ?? [];
		group.push(row);
		variants.set(row.variantOf, group);
	}
	return variants;
};

const publishedCatalog = async (request: Request) => {
	const params = new URL(request.url).searchParams;
	const { q, page, category } = productSearchSchema.parse(Object.fromEntries(params));
	const pattern = searchPattern(q);
	const collection = params.get("collection");
	const groups = await db
		.select({
			id: collections.id,
			slug: collections.slug,
			name: collections.name,
			description: collections.description,
			imageUrl: collections.imageUrl,
			seoTitle: collections.seoTitle,
			seoDescription: collections.seoDescription,
		})
		.from(collections)
		.where(eq(collections.status, "active"))
		.orderBy(collections.name, collections.id);
	const group = groups.find((row) => row.slug === collection);
	const membership = db
		.select({ position: collectionProducts.position })
		.from(collectionProducts)
		.where(
			and(
				eq(collectionProducts.productId, products.id),
				eq(collectionProducts.collectionId, group?.id ?? "00000000-0000-0000-0000-000000000000"),
			),
		);
	const searchVariant = alias(products, "search_variant");
	const where = and(
		eq(products.status, "active"),
		isNull(products.variantOf),
		collection === null ? undefined : group ? exists(membership) : sql`false`,
		category ? eq(products.categoryId, category) : undefined,
		q
			? or(
					ilike(products.name, pattern),
					ilike(products.sku, pattern),
					exists(
						db
							.select({ id: searchVariant.id })
							.from(searchVariant)
							.where(
								and(
									eq(searchVariant.variantOf, products.id),
									eq(searchVariant.status, "active"),
									ilike(searchVariant.sku, pattern),
								),
							),
					),
				)
			: undefined,
	);
	const [items, total, currency] = await Promise.all([
		db
			.select(publishedFields)
			.from(products)
			.leftJoin(categories, eq(products.categoryId, categories.id))
			.where(where)
			.orderBy(...(group ? [asc(sql`(${membership})`)] : []), asc(products.name), asc(products.id))
			.limit(pageSize)
			.offset(pageOffset(page)),
		db.$count(products, where),
		getStoreCurrency(),
	]);
	const authority = env.STORE_INVENTORY_AUTHORITY;
	const variants = await variantsByProduct(items.map(({ id }) => id));
	return {
		collections: groups,
		items: items.map((item) => ({ ...publicStock(item), variants: variants.get(item.id) ?? [] })),
		page,
		pageSize,
		total,
		currency,
		inventoryAuthority: authority,
	};
};

const publishedProduct = async (slug: string) => {
	const parent = alias(products, "parent_product");
	const [item] = await db
		.select(publishedFields)
		.from(productSlugs)
		.innerJoin(products, eq(products.id, productSlugs.productId))
		.leftJoin(categories, eq(products.categoryId, categories.id))
		.where(
			and(
				eq(productSlugs.slug, slug),
				eq(products.status, "active"),
				or(
					isNull(products.variantOf),
					exists(
						db
							.select({ id: parent.id })
							.from(parent)
							.where(and(eq(parent.id, products.variantOf), eq(parent.status, "active"))),
					),
				),
			),
		);
	if (!item) return Response.json({ error: "Product not found." }, { status: 404 });
	const [variants, currency] = await Promise.all([
		variantsByProduct([item.id]),
		getStoreCurrency(),
	]);
	return Response.json({
		item: { ...publicStock(item), variants: variants.get(item.id) ?? [] },
		canonicalSlug: item.slug,
		redirected: slug !== item.slug,
		currency,
		inventoryAuthority: env.STORE_INVENTORY_AUTHORITY,
	});
};

export const handleStoreCatalog = async ({ request }: { request: Request }) => {
	const blocked = await checkIntegrationToken(request, "catalog:read");
	if (blocked) return blocked;
	try {
		const slug = new URL(request.url).searchParams.get("slug");
		if (slug !== null) {
			const parsed = publishedSlugSchema.safeParse(slug);
			return parsed.success
				? await publishedProduct(parsed.data)
				: Response.json({ error: "Invalid product slug." }, { status: 400 });
		}
		return Response.json(await publishedCatalog(request));
	} catch (error) {
		return integrationError(error);
	}
};
