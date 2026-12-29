import { redirectInvalidPages } from "@/lib/pagination-redirect";
import { pageSearchDefaults } from "@/lib/pagination";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { ClearFilters } from "@/components/admin/data-table";
import { ListControls } from "@/components/admin/list-controls";
import { NewRecord } from "@/components/admin/new-record";
import { ListPagination } from "@/components/admin/page-controls";
import { listSorting } from "@/components/admin/table-sorting";
import { PageHeading } from "@/components/admin/page-heading";
import { can } from "@/features/auth/permissions";
import { readCollections } from "@/features/catalog/collections.functions";
import { collectionSearchSchema } from "@/features/catalog/catalog-validation";
import { CollectionTable } from "@/features/catalog/collection-table";

const CollectionList = () => {
	const { rows, total } = Route.useLoaderData();
	const { staff } = Route.useRouteContext();
	const search = Route.useSearch();
	const { q, page, sort } = search;
	const navigate = Route.useNavigate();
	const update = (next: typeof search) => navigate({ search: next });
	const clear = () => update({ q: "", page: 1, sort, perPage: search.perPage });
	return (
		<div className="flex flex-col gap-4">
			<ListControls
				search={search}
				placeholder="Search collections"
				readSearch={(form) => collectionSearchSchema.parse(Object.fromEntries(form))}
				onSearch={update}
				onClear={q ? clear : undefined}
			/>
			<CollectionTable
				sorting={listSorting(search, "name.asc", collectionSearchSchema, update)}
				rows={rows}
				filtered={Boolean(q || page > 1)}
				emptyAction={
					q ? (
						<ClearFilters onClear={clear} />
					) : can(staff.role, "manageCommerce") ? (
						<NewRecord to="/collections/new" label="Add collection" />
					) : undefined
				}
			/>
			<ListPagination total={total} search={search} onSearch={update} />
		</div>
	);
};

const CollectionsPage = () => {
	const { staff } = Route.useRouteContext();
	return (
		<>
			<PageHeading
				title="Collections"
				description="Organize products into groups your storefront can use."
			>
				{can(staff.role, "manageCommerce") && (
					<NewRecord to="/collections/new" label="Add collection" />
				)}
			</PageHeading>
			<CollectionList />
		</>
	);
};

export const Route = createFileRoute("/_admin/collections/")({
	validateSearch: collectionSearchSchema,
	search: { middlewares: [stripSearchParams(pageSearchDefaults)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps, location }) => {
		const data = await queryClient.query({
			queryKey: ["collections", deps],
			queryFn: ({ signal }) => readCollections({ data: deps, signal }),
		});
		redirectInvalidPages(location.pathname, { ...location.search, ...deps }, data.total);
		return data;
	},
	component: CollectionsPage,
});
