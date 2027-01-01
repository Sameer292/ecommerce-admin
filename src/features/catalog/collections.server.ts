import { products } from "@/db/schema/catalog";
import { isNull, inArray, and, asc, eq, getTableColumns, ilike, sql } from "drizzle-orm";
import { inStaffAudit } from "@/db/audit-actor.server";
import { db } from "@/db/client.server";
import { alphabetical, orderBySort } from "@/db/sort.server";
import { collections, collectionProducts } from "@/db/schema/catalog";
import { pageOffset, pageSize, searchPattern } from "@/lib/pagination";
import { ActionError } from "@/server/mutation.server";
import type { CollectionSearch, CollectionValues } from "./catalog.types";

const productCount = db.$count(
	collectionProducts,
	eq(collectionProducts.collectionId, collections.id),
);
const collectionSortColumns = {
	name: alphabetical(collections.name),
	slug: alphabetical(collections.slug),
	count: productCount,
};

export const listCollections = async ({ page, q, sort, perPage }: CollectionSearch) => {
	const where = q ? ilike(collections.name, searchPattern(q)) : undefined;
	const [rows, total] = await Promise.all([
		db
			.select({
				id: collections.id,
				name: collections.name,
				slug: collections.slug,
				description: collections.description,
				status: collections.status,
				version: collections.version,

				productCount,
			})
			.from(collections)
			.where(where)
			.orderBy(...orderBySort(collectionSortColumns, sort ?? "name.asc", collections.id))
			.limit(perPage ?? pageSize)
			.offset(pageOffset(page, perPage)),
		db.$count(collections, where),
	]);
	return { rows, total };
};

export const productOptions = () =>
	db
		.select({ id: products.id, name: sql<string>`${products.name} || ' · ' || ${products.sku}` })
		.from(products)
		.where(isNull(products.variantOf))
		.orderBy(products.name, products.sku);
export const collectionOptions = async (productId?: string) => {
	const selected = productId
		? await db.select().from(collectionProducts).where(eq(collectionProducts.productId, productId))
		: [];
	return {
		selected: selected.map((row) => row.collectionId),
		options: await db
			.select({ id: collections.id, name: collections.name })
			.from(collections)
			.orderBy(asc(collections.name), asc(collections.id)),
	};
};

export const findCollection = async (id: string) => {
	const [collection] = await db
		.select({ ...getTableColumns(collections), productCount })
		.from(collections)
		.where(eq(collections.id, id));
	const members = await db
		.select()
		.from(collectionProducts)
		.where(eq(collectionProducts.collectionId, id))
		.orderBy(collectionProducts.position, collectionProducts.id);
	return { ...collection, selected: members.map((row) => row.productId) };
};

export const saveCollection = async (
	{ id, version, productIds, ...values }: CollectionValues,
	staffId?: string,
) => {
	return inStaffAudit(staffId, async (transaction) => {
		if (!id) {
			const [created] = await transaction
				.insert(collections)
				.values(values)
				.returning({ id: collections.id });
			id = created.id;
		} else {
			const [updated] = await transaction
				.update(collections)
				.set({ ...values, version: sql`${collections.version} + 1` })
				.where(and(eq(collections.id, id), eq(collections.version, version ?? -1)))
				.returning({ id: collections.id });
			if (!updated)
				throw new ActionError("This collection changed or was removed. Refresh before saving.");
		}
		if (productIds) {
			const current = await transaction
				.select()
				.from(collectionProducts)
				.where(eq(collectionProducts.collectionId, id))
				.orderBy(collectionProducts.position, collectionProducts.id);
			if (JSON.stringify(current.map((row) => row.productId)) === JSON.stringify(productIds))
				return;
			const affected = [...new Set([...productIds, ...current.map((row) => row.productId)])];
			if (affected.length) {
				const changed = await transaction
					.update(products)
					.set({ version: sql`${products.version}+1` })
					.where(and(isNull(products.variantOf), inArray(products.id, affected)))
					.returning({ id: products.id });
				if (changed.length !== affected.length)
					throw new ActionError("Choose existing parent products.");
			}
			await transaction.delete(collectionProducts).where(eq(collectionProducts.collectionId, id));
			const collectionId = id;
			if (productIds.length)
				await transaction
					.insert(collectionProducts)
					.values(productIds.map((productId, position) => ({ collectionId, productId, position })));
		}
	});
};

export const deleteCollection = (id: string, staffId?: string) =>
	inStaffAudit(staffId, async (transaction) =>
		transaction.delete(collections).where(eq(collections.id, id)),
	);

export const addCollectionProducts = (
	collectionId: string,
	productIds: string[],
	staffId: string,
) =>
	inStaffAudit(staffId, async (transaction) => {
		const locked = await transaction
			.select({ id: products.id })
			.from(products)
			.where(and(isNull(products.variantOf), inArray(products.id, productIds)))
			.orderBy(products.id)
			.for("update");
		if (locked.length !== productIds.length)
			throw new ActionError("Refresh and choose existing parent products.");
		const [group] = await transaction
			.select({ id: collections.id })
			.from(collections)
			.where(eq(collections.id, collectionId))
			.for("update");
		if (!group) throw new ActionError("Refresh and choose an existing collection.");
		const added = await transaction
			.insert(collectionProducts)
			.values(productIds.map((productId) => ({ collectionId, productId, position: 2147483647 })))
			.onConflictDoNothing()
			.returning({ id: collectionProducts.productId });
		if (!added.length) return;
		await transaction
			.update(products)
			.set({ version: sql`${products.version}+1` })
			.where(
				inArray(
					products.id,
					added.map((row) => row.id),
				),
			);
		await transaction
			.update(collections)
			.set({ version: sql`${collections.version}+1` })
			.where(eq(collections.id, collectionId));
	});
