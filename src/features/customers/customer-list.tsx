import { SelectField } from "@/components/admin/select-field";
import { listSorting } from "@/components/admin/table-sorting";
import { RecordLink } from "@/components/admin/record-link";
import { ClearFilters, DataTable } from "@/components/admin/data-table";
import { ListControls } from "@/components/admin/list-controls";
import type { Column, ListPage } from "@/components/admin/list.types";
import { ListPagination } from "@/components/admin/page-controls";
import { formatDate, formatMoney } from "@/lib/format";
import { defaultAddedSort } from "@/lib/sort";
import { CustomerContact } from "./customer-contact";
import { customerSearchSchema } from "./customer-validation";
import type { CustomerRow, CustomerSearch } from "./customer.types";

const customerColumns = (zone: string, currency: string): Column<CustomerRow>[] => [
	{
		label: "Customer",
		sort: "name.asc",
		cell: (row) => (
			<div className="flex flex-col gap-1">
				<RecordLink
					to="/customers/$customerId"
					params={{ customerId: row.id }}
					className="block max-w-48 truncate font-medium hover:underline"
					title={row.name}
				>
					{row.name}
				</RecordLink>
				<div className="flex flex-col gap-1 text-xs text-muted-foreground md:hidden">
					<CustomerContact kind="email" value={row.email} />
					{row.phone && <CustomerContact kind="phone" value={row.phone} />}
					<span>Added {formatDate(row.createdAt, zone)}</span>
				</div>
			</div>
		),
	},
	{
		label: "Email",
		className: "hidden md:table-cell",
		sort: "email.asc",
		cell: (row) => <CustomerContact kind="email" value={row.email} />,
	},
	{
		label: "Phone",
		className: "hidden min-w-40 md:table-cell",
		cell: (row) => <CustomerContact kind="phone" value={row.phone} />,
	},
	{
		label: "Added",
		sort: defaultAddedSort,
		className: "hidden min-w-35 text-center md:table-cell",
		cell: (row) => formatDate(row.createdAt, zone),
	},
	{
		label: "Net spend",
		sort: "purchases.desc",
		className: "text-center tabular-nums",
		cell: (row) => formatMoney(row.totalPurchasesMinor, currency),
	},
];

type CustomerListProps = ListPage<CustomerRow> & {
	search: CustomerSearch;
	zone: string;
	currency: string;
	onSearch: (search: CustomerSearch) => void;
};

export const CustomerList = ({
	rows,
	total,
	zone,
	currency,
	search,
	onSearch,
}: CustomerListProps) => (
	<div className="flex flex-col gap-4">
		<ListControls
			search={search}
			placeholder="Search name, email, or phone"
			readSearch={(form) => customerSearchSchema.parse(Object.fromEntries(form))}
			onSearch={onSearch}
			onClear={
				search.q
					? () => onSearch({ q: "", page: 1, sort: search.sort, perPage: search.perPage })
					: undefined
			}
		/>
		<div className="md:hidden">
			<SelectField
				label="Sort customers"
				value={search.sort ?? defaultAddedSort}
				onValueChange={(sort) => onSearch(customerSearchSchema.parse({ ...search, page: 1, sort }))}
				items={[
					{ value: "date.desc", label: "Newest first" },
					{ value: "date.asc", label: "Oldest first" },
					{ value: "name.asc", label: "Name A–Z" },
					{ value: "name.desc", label: "Name Z–A" },
					{ value: "email.asc", label: "Email A–Z" },
					{ value: "email.desc", label: "Email Z–A" },
					{ value: "purchases.desc", label: "Highest net spend" },
					{ value: "purchases.asc", label: "Lowest net spend" },
				]}
			/>
		</div>
		<DataTable
			sorting={listSorting(search, defaultAddedSort, customerSearchSchema, onSearch)}
			rows={rows}
			columns={customerColumns(zone, currency)}
			label="Customers"
			emptyAction={
				search.q ? (
					<ClearFilters
						onClear={() => onSearch({ q: "", page: 1, sort: search.sort, perPage: search.perPage })}
					/>
				) : undefined
			}
			empty={search.q || search.page > 1 ? "No matching customers" : "No customers yet"}
		/>
		<ListPagination total={total} search={search} onSearch={onSearch} />
	</div>
);
