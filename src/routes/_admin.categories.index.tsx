import { redirectInvalidPages } from "@/lib/pagination-redirect";
import { pageSearchDefaults } from "@/lib/pagination";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { ClearFilters } from "@/components/admin/data-table";
import { ListControls } from "@/components/admin/list-controls";
import { NewRecord } from "@/components/admin/new-record";
import { ListPagination } from "@/components/admin/page-controls";
import { listSorting } from "@/components/admin/table-sorting";
import { can } from "@/features/auth/permissions";
import { readCategories } from "@/features/catalog/categories.functions";
import { categorySearchSchema } from "@/features/catalog/catalog-validation";
import { CategoryTable } from "@/features/catalog/category-table";

const CategoryList = () => {
	const { rows, total } = Route.useLoaderData();
	const { staff } = Route.useRouteContext();
	const search = Route.useSearch();
	const { q, page, sort } = search;
	const navigate = Route.useNavigate();
	const update = (next: typeof search) => navigate({ search: next });
	const clear = () => update({ q: "", page: 1, sort, perPage: search.perPage });
	return (
		<div className="flex flex-col gap-4">
			<h1 className="sr-only">Categories</h1>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="min-w-0 flex-1 basis-48">
					<ListControls
						search={search}
						placeholder="Search categories"
						readSearch={(form) => categorySearchSchema.parse(Object.fromEntries(form))}
						onSearch={update}
						onClear={q ? clear : undefined}
					/>
				</div>
				{can(staff.role, "manageCommerce") && (
					<NewRecord to="/categories/new" label="Add category" />
				)}
			</div>
			<CategoryTable
				sorting={listSorting(search, "name.asc", categorySearchSchema, update)}
				rows={rows}
				filtered={Boolean(q || page > 1)}
				emptyAction={
					q ? (
						<ClearFilters onClear={clear} />
					) : can(staff.role, "manageCommerce") ? (
						<NewRecord to="/categories/new" label="Add category" />
					) : undefined
				}
			/>
			<ListPagination total={total} search={search} onSearch={update} />
		</div>
	);
};

export const Route = createFileRoute("/_admin/categories/")({
	validateSearch: categorySearchSchema,
	search: { middlewares: [stripSearchParams(pageSearchDefaults)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context: { queryClient }, deps, location }) => {
		const data = await queryClient.query({
			queryKey: ["categories", deps],
			queryFn: ({ signal }) => readCategories({ data: deps, signal }),
		});
		redirectInvalidPages(location.pathname, { ...location.search, ...deps }, data.total);
		return data;
	},
	component: CategoryList,
});
