import { useListReturn } from "@/components/admin/record-link";
import { listReturnSearchSchema } from "@/lib/list-return";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { DeleteRecord } from "@/components/admin/delete-record";
import { DetailHeading } from "@/components/admin/detail-heading";
import { can } from "@/features/auth/permissions";
import { readCollection, removeCollection } from "@/features/catalog/collections.functions";
import { CollectionForm } from "@/features/catalog/collection-form";

const CollectionPage = () => {
	const collection = Route.useLoaderData();
	const { staff } = Route.useRouteContext();
	const editable = can(staff.role, "manageCommerce");
	const navigate = Route.useNavigate();
	const returnHref = useListReturn("/collections");
	const remove = useServerFn(removeCollection);

	return (
		<>
			<DetailHeading
				title={collection.name}
				description="Collection details"
				back="/collections"
				backLabel="Collections"
			>
				{editable && (
					<DeleteRecord
						id={collection.id}
						record="collection"
						name={collection.name}
						onDelete={(data) => remove({ data })}
						onSuccess={() => navigate({ href: returnHref })}
					/>
				)}
			</DetailHeading>
			<CollectionForm
				key={collection.id}
				options={collection.options}
				selected={collection.selected}
				collection={collection}
				editable={editable}
			/>
		</>
	);
};

export const Route = createFileRoute("/_admin/collections/$collectionId")({
	validateSearch: listReturnSearchSchema,
	loader: ({ context: { queryClient }, params }) =>
		queryClient.query({
			queryKey: ["collection", params.collectionId],
			queryFn: ({ signal }) => readCollection({ data: { id: params.collectionId }, signal }),
		}),
	component: CollectionPage,
});
