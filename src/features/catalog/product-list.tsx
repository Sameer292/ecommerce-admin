import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useRouter } from "@tanstack/react-router";
import { AdminForm } from "@/components/admin/admin-form";
import { SelectField } from "@/components/admin/select-field";
import { assignCollection } from "./collections.functions";
import { NewRecord } from "@/components/admin/new-record";
import { ClearFilters } from "@/components/admin/data-table";
import { productSearchSchema } from "./catalog-validation";
import { listSorting } from "@/components/admin/table-sorting";
import type { ListPage } from "@/components/admin/list.types";
import { ListPagination } from "@/components/admin/page-controls";
import { defaultAddedSort } from "@/lib/sort";
import type { CategoryOption, ProductListRow, ProductSearch } from "./catalog.types";
import { hasProductFilters, ProductFilters } from "./product-filters";
import { ProductTable } from "./product-table";

type ProductListProps = ListPage<ProductListRow> & {
	search: ProductSearch;
	canCreate: boolean;
	currency: string;
	zone: string;
	categories: CategoryOption[];
	collections: CategoryOption[];
	onSearch: (search: ProductSearch) => void;
};

export const ProductList = (props: ProductListProps) => (
	<div className="flex flex-col gap-4">
		<ProductFilters {...props} />
		<ProductPage key={JSON.stringify(props.search)} {...props} />
	</div>
);
const ProductPage = (props: ProductListProps) => {
	const [selected, setSelected] = useState<string[]>([]);
	const assign = useServerFn(assignCollection);
	const router = useRouter();
	const selection =
		props.canCreate && props.collections.length
			? {
					selected,
					toggle: (id: string) =>
						setSelected((ids) =>
							ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
						),
				}
			: undefined;
	const { search, total, onSearch } = props;
	const filtered = hasProductFilters(search);
	return (
		<div className="flex flex-col gap-4">
			{selection && selected.length > 0 && (
				<AdminForm
					submitLabel={`Add ${selected.length} to collection`}
					successMessage="Collection updated."
					onSave={(data) => assign({ data })}
					onSuccess={() => {
						setSelected([]);
						return router.invalidate();
					}}
				>
					<input type="hidden" name="productIds" value={JSON.stringify(selected)} />
					<SelectField
						name="collectionId"
						label="Add selected products to"
						required
						placeholder="Choose collection"
						items={props.collections.map((item) => ({ value: item.id, label: item.name }))}
					/>
				</AdminForm>
			)}
			<ProductTable
				selection={selection}
				{...props}
				sorting={listSorting(search, defaultAddedSort, productSearchSchema, onSearch)}
				filtered={filtered || search.page > 1}
				emptyAction={
					filtered ? (
						<ClearFilters
							onClear={() =>
								onSearch({ q: "", page: 1, sort: search.sort, perPage: search.perPage })
							}
						/>
					) : props.canCreate ? (
						<NewRecord to="/products/new" label="Add product" />
					) : undefined
				}
			/>
			<ListPagination total={total} search={search} onSearch={onSearch} />
		</div>
	);
};
