import { and, asc, eq, getTableColumns, ilike, sql } from "drizzle-orm";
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

export const collectionOptions = () =>
	db
		.select({ id: collections.id, name: collections.name })
		.from(collections)
		.orderBy(asc(collections.name), asc(collections.id));

export const findCollection = async (id: string) => {
	const [collection] = await db
		.select({ ...getTableColumns(collections), productCount })
		.from(collections)
		.where(eq(collections.id, id));
	return collection;
};

export const saveCollection = async (
	{ id, version, ...values }: CollectionValues,
	staffId?: string,
) => {
	return inStaffAudit(staffId, async (transaction) => {
		if (!id) return transaction.insert(collections).values(values);
		const [updated] = await transaction
			.update(collections)
			.set({ ...values, version: sql`${collections.version} + 1` })
			.where(and(eq(collections.id, id), eq(collections.version, version ?? -1)))
			.returning({ id: collections.id });
		if (!updated)
			throw new ActionError("This collection changed or was removed. Refresh before saving.");
	});
};

export const deleteCollection = (id: string, staffId?: string) =>
	inStaffAudit(staffId, async (transaction) =>
		transaction.delete(collections).where(eq(collections.id, id)),
	);
