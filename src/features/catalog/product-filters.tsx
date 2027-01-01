import { ListControls } from "@/components/admin/list-controls";
import { FilterSelect } from "@/components/admin/select-field";
import { FieldGroup } from "@/components/ui/field";
import { stockFilters, stockFilterLabels, productStatusOptions } from "./catalog-options";
import { readProductFilters } from "./catalog-validation";
import type { CategoryOption, ProductSearch } from "./catalog.types";
import { PriceRangeFilter } from "./price-range-filter";

type ProductFilterProps = {
	search: ProductSearch;
	categories: CategoryOption[];
	collections: CategoryOption[];
	currency: string;
	onSearch: (search: ProductSearch) => void;
};

export const hasProductFilters = ({
	q,
	status,
	category,
	collection,
	availability,
	minPriceMinor,
	maxPriceMinor,
}: ProductSearch) =>
	Boolean(
		q ||
			collection ||
			availability ||
			status ||
			category ||
			minPriceMinor !== undefined ||
			maxPriceMinor !== undefined,
	);

const statusOptions = [{ value: "", label: "All statuses" }, ...productStatusOptions];

export const ProductFilters = ({
	search,
	collections,
	categories,
	currency,
	onSearch,
}: ProductFilterProps) => {
	return (
		<ListControls
			search={search}
			placeholder="Search products"
			searchClassName="max-md:basis-full md:max-w-xs"
			readSearch={(form) => readProductFilters(form, currency)}
			onSearch={onSearch}
			onClear={
				hasProductFilters(search)
					? () => onSearch({ q: "", page: 1, sort: search.sort, perPage: search.perPage })
					: undefined
			}
		>
			<FieldGroup className="grid grid-cols-2 gap-2 md:@container-normal md:flex md:flex-wrap md:w-auto md:flex-row">
				<FilterSelect
					name="status"
					label="Product status"
					value={search.status}
					items={statusOptions}
					className="min-w-0 max-md:w-full"
				/>
				<FilterSelect
					name="category"
					label="Product category"
					value={search.category}
					className="min-w-0 max-md:w-full md:max-w-48"
					items={[
						{ value: "", label: "All categories" },
						...categories.map(({ id, name }) => ({ value: id, label: name })),
					]}
				/>
				<FilterSelect
					label="Collection"
					name="collection"
					value={search.collection}
					className="min-w-0 max-md:w-full md:max-w-48"
					items={[
						{ value: "", label: "All collections" },
						...collections.map((item) => ({ value: item.id, label: item.name })),
					]}
				/>
				<FilterSelect
					label="Availability"
					name="availability"
					value={search.availability}
					className="min-w-0 max-md:w-full md:max-w-48"
					items={[
						{ value: "", label: "All stock" },
						...stockFilters.map((value) => ({ value, label: stockFilterLabels[value] })),
					]}
				/>
			</FieldGroup>
			<PriceRangeFilter search={search} currency={currency} />
		</ListControls>
	);
};
