import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { formDataSchema, idSchema } from "@/lib/validation";
import { requireStaff, withStaffMutation } from "@/features/auth/session.server";
import { mutate } from "@/server/mutation.server";
import {
	assignCollectionSchema,
	collectionFormSchema,
	collectionSearchSchema,
} from "./catalog-validation";
import {
	addCollectionProducts,
	productOptions,
	deleteCollection,
	findCollection,
	listCollections,
	saveCollection,
} from "./collections.server";

export const readCollections = createServerFn()
	.validator(collectionSearchSchema)
	.handler(async ({ data }) => {
		await requireStaff();
		return listCollections(data);
	});

export const readCollection = createServerFn()
	.validator(idSchema)
	.handler(async ({ data }) => {
		await requireStaff();
		const collection = await findCollection(data.id);
		if (!collection?.id) throw notFound();
		return { ...collection, options: await productOptions() };
	});

export const writeCollection = createServerFn({ method: "POST" })
	.validator(formDataSchema)
	.handler(({ data }) =>
		withStaffMutation("manageCommerce", (staff) =>
			mutate(collectionFormSchema, data, (values) => saveCollection(values, staff.id), {
				23505: "A collection already uses this slug.",
			}),
		),
	);

export const removeCollection = createServerFn({ method: "POST" })
	.validator(formDataSchema)
	.handler(({ data }) =>
		withStaffMutation("manageCommerce", (staff) =>
			mutate(idSchema, data, ({ id }) => deleteCollection(id, staff.id), {
				23503: "Refresh the collection and try again.",
			}),
		),
	);
export const readCollectionProducts = createServerFn().handler(async () => {
	await requireStaff("manageCommerce");
	return productOptions();
});

export const assignCollection = createServerFn({ method: "POST" })
	.validator(formDataSchema)
	.handler(({ data }) =>
		withStaffMutation("manageCommerce", (staff) =>
			mutate(assignCollectionSchema, data, ({ collectionId, productIds }) =>
				addCollectionProducts(collectionId, productIds, staff.id),
			),
		),
	);
