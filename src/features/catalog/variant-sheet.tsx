import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RecordLink } from "@/components/admin/record-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetDescription,
	SheetTrigger,
} from "@/components/ui/sheet";
import { formatCount, formatMoney } from "@/lib/format";
import type { ProductListRow } from "./catalog.types";
import { readVariantDetails } from "./products.functions";
import { ProductStatus, StockStatus } from "./product-labels";

type Variant = NonNullable<ProductListRow["variants"]>[number];

const VariantDetails = ({ id, currency }: { id: string; currency: string }) => {
	const [failed, setFailed] = useState(false);
	const { data, isPending, isError, refetch } = useQuery({
		queryKey: ["variant-details", id],
		queryFn: ({ signal }) => readVariantDetails({ data: { id }, signal }),
		staleTime: 0,
	});
	if (isPending) return <p role="status">Loading variant…</p>;
	if (isError || !data)
		return (
			<div className="flex flex-col items-start gap-3">
				<p role="alert">
					{isError ? "Couldn’t load this variant." : "This variant is no longer available."}
				</p>
				<Button type="button" variant="outline" onClick={() => refetch()}>
					Retry
				</Button>
			</div>
		);
	const available = data.stock - data.reservedStock - data.damagedStock;
	return (
		<>
			<div className="flex items-center gap-4">
				{data.imageUrl && !failed && (
					<img
						alt=""
						src={data.imageUrl}
						referrerPolicy="no-referrer"
						onError={() => setFailed(true)}
						className="size-20 shrink-0 rounded-lg border bg-muted object-contain"
					/>
				)}
				<div className="flex min-w-0 flex-col items-start gap-1">
					<ProductStatus status={data.status} />
					<h3 className="text-base font-semibold wrap-anywhere">{data.name}</h3>
					<p className="text-muted-foreground wrap-anywhere">SKU {data.sku}</p>
				</div>
			</div>
			<dl className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/40 p-4">
				<div>
					<dt className="text-muted-foreground">Price</dt>
					<dd className="text-lg font-semibold tabular-nums wrap-anywhere">
						{formatMoney(data.priceMinor, currency)}
					</dd>
				</div>
				<div>
					<dt className="text-muted-foreground">Available</dt>
					<dd className="flex flex-wrap items-center gap-2 text-lg font-semibold tabular-nums">
						{formatCount(available)}
						<StockStatus stock={available} />
					</dd>
				</div>
			</dl>
			<section>
				<h3 className="font-semibold">Options</h3>
				<dl className="mt-2 divide-y">
					{data.variantOptions.map(({ name, value }) => (
						<div key={name} className="flex justify-between gap-4 py-2 wrap-anywhere">
							<dt className="text-muted-foreground">{name}</dt>
							<dd className="text-right font-medium">{value}</dd>
						</div>
					))}
				</dl>
			</section>
			<section>
				<h3 className="font-semibold">Inventory</h3>
				<dl className="mt-2 divide-y">
					{Object.entries({
						"On hand": data.stock,
						Reserved: data.reservedStock,
						Incoming: data.incomingStock,
						Damaged: data.damagedStock,
					}).map(([label, count]) => (
						<div key={label} className="flex justify-between py-2">
							<dt className="text-muted-foreground">{label}</dt>
							<dd className="font-medium tabular-nums">{formatCount(count)}</dd>
						</div>
					))}
				</dl>
			</section>
			{data.description && (
				<section>
					<h3 className="font-semibold">Description</h3>
					<p className="mt-2 whitespace-pre-wrap text-muted-foreground wrap-anywhere">
						{data.description}
					</p>
				</section>
			)}
			<div className="flex flex-wrap gap-2 border-t pt-4">
				<RecordLink
					to="/products/$productId"
					params={{ productId: id }}
					className={buttonVariants()}
				>
					Open full variant
				</RecordLink>
				<Link
					to="/inventory/$productId"
					params={{ productId: id }}
					className={buttonVariants({ variant: "outline" })}
				>
					View inventory
				</Link>
			</div>
		</>
	);
};

export const VariantSheet = ({
	variants,
	currency,
	children,
	parentName,
	preferredSku,
}: {
	variants: Variant[];
	currency: string;
	children: ReactNode;
	parentName?: string;
	preferredSku?: string;
}) => {
	const initialId = preferredSku
		? variants.find((row) => row.sku.toLowerCase() === preferredSku.trim().toLowerCase())?.id
		: undefined;
	const [selected, setSelected] = useState(initialId);
	const [query, setQuery] = useState("");
	if (!variants.length) return null;
	const matches = variants.filter((row) =>
		`${row.name} ${row.sku}`.toLowerCase().includes(query.trim().toLowerCase()),
	);
	const current = matches.find((item) => item.id === selected) ?? matches[0];
	return (
		<Sheet
			onOpenChange={(open) => {
				if (open) {
					setSelected(initialId);
					setQuery("");
				}
			}}
		>
			<SheetTrigger
				type="button"
				className="w-fit max-w-full cursor-pointer rounded-sm text-left font-medium whitespace-pre-line underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
			>
				{children}
			</SheetTrigger>
			<SheetContent
				side="right"
				className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
			>
				<SheetHeader className="border-b p-5 pr-14">
					<SheetTitle>Variant details</SheetTitle>
					<SheetDescription className="wrap-anywhere">
						{parentName ?? "Saved product information"}
					</SheetDescription>
				</SheetHeader>
				<div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5 [&>*]:shrink-0">
					{variants.length > 1 && (
						<section className="flex shrink-0 flex-col gap-2">
							<h3 className="font-medium">Choose a variant ({variants.length})</h3>
							{variants.length > 5 && (
								<Input
									aria-label="Search variants"
									type="search"
									placeholder="Search by name or SKU"
									value={query}
									onChange={(event) => setQuery(event.target.value)}
								/>
							)}
							<div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
								{matches.map((item) => (
									<Button
										key={item.id}
										type="button"
										variant={item.id === current.id ? "secondary" : "ghost"}
										className="h-auto justify-between gap-2 py-2 text-left"
										aria-pressed={item.id === current.id}
										onClick={() => setSelected(item.id)}
									>
										<span className="min-w-0">
											<span className="block truncate">{item.name}</span>
											<span className="block truncate text-xs text-muted-foreground">
												{item.sku}
											</span>
										</span>
										<span className="tabular-nums">{formatMoney(item.priceMinor, currency)}</span>
									</Button>
								))}
								{!matches.length && <p role="status">No matching variants</p>}
							</div>
						</section>
					)}
					{current && <VariantDetails key={current.id} id={current.id} currency={currency} />}
				</div>
			</SheetContent>
		</Sheet>
	);
};
