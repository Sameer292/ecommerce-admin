import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RecordLink } from "@/components/admin/record-link";

import { DataTable } from "@/components/admin/data-table";
import type { Column, TableSorting } from "@/components/admin/list.types";
import { formatCount } from "@/lib/format";
import type { CollectionListRow } from "./catalog.types";
import { ProductStatus } from "./product-labels";

const collectionColumns: Column<CollectionListRow>[] = [
	{
		label: "Collection",
		sort: "name.asc",

		cell: (row) => (
			<RecordLink
				to="/collections/$collectionId"
				params={{ collectionId: row.id }}
				className="inline-flex items-center gap-4 truncate font-medium hover:underline"
			>
				<ProductStatus status={row.status} />
				{row.name}
			</RecordLink>
		),
	},
	{
		label: "Slug",
		sort: "slug.asc",
		cell: (row) => <span className="text-muted-foreground truncate">{row.slug}</span>,
	},
	{
		label: "Products",
		sort: "count.desc",
		className: "text-center",
		cell: (row) => (
			<Link
				to="/products"
				search={{ collection: row.id, q: "", page: 1 }}
				aria-label={`View ${row.name} products`}
				className="tabular-nums hover:underline"
			>
				{formatCount(row.productCount)}
			</Link>
		),
	},
];

export const CollectionTable = ({
	rows,
	filtered,
	emptyAction,
	sorting,
}: {
	rows: CollectionListRow[];
	filtered: boolean;
	emptyAction?: ReactNode;
	sorting: TableSorting;
}) => (
	<DataTable
		sorting={sorting}
		rows={rows}
		columns={collectionColumns}
		label="Collections"
		emptyAction={emptyAction}
		empty={filtered ? "No matching collections" : "No collections yet"}
		emptyDescription={
			filtered ? "Try a different search." : "Add collections to organize your catalog."
		}
	/>
);
