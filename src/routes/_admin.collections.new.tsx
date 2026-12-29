import { listReturnSearchSchema } from "@/lib/list-return";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { DetailHeading } from "@/components/admin/detail-heading";
import { can } from "@/features/auth/permissions";
import { readCollectionProducts } from "@/features/catalog/collections.functions";
import { CollectionForm } from "@/features/catalog/collection-form";

const NewCollectionPage = () => (
	<>
		<DetailHeading
			title="Add collection"
			description="Create a group for related products."
			back="/collections"
			backLabel="Collections"
		/>
		<CollectionForm options={Route.useLoaderData()} editable />
	</>
);

export const Route = createFileRoute("/_admin/collections/new")({
	validateSearch: listReturnSearchSchema,
	beforeLoad: ({ context }) => {
		if (!can(context.staff.role, "manageCommerce")) throw redirect({ to: "/access-denied" });
	},
	loader: () => readCollectionProducts(),
	component: NewCollectionPage,
});
