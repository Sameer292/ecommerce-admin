import { redirectInvalidPages } from "@/lib/pagination-redirect";
import { useListReturn } from "@/components/admin/record-link";
import { listReturnSearchSchema } from "@/lib/list-return";
import { formatDate } from "@/lib/format";
import { idSchema } from "@/lib/validation";
import { createFileRoute, Link, notFound, stripSearchParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { DeleteRecord } from "@/components/admin/delete-record";
import { DetailHeading } from "@/components/admin/detail-heading";
import { ListPagination } from "@/components/admin/page-controls";
import { FormSection } from "@/components/admin/form-section";
import { buttonVariants } from "@/components/ui/button";
import { can } from "@/features/auth/permissions";
import { CustomerContact } from "@/features/customers/customer-contact";
import { CustomerAnonymize } from "@/features/customers/customer-anonymize";
import { CustomerForm } from "@/features/customers/customer-form";
import { CustomerMerge } from "@/features/customers/customer-merge";
import { CustomerSummary } from "@/features/customers/customer-summary";
import { readCustomer, removeCustomer } from "@/features/customers/customers.functions";
import { OrderTable } from "@/features/orders/order-table";
import { orderSearchSchema } from "@/features/orders/order-validation";

const orderHistorySearchSchema = orderSearchSchema.pick({ page: true, perPage: true, sort: true });

const CustomerOrders = () => {
	const { orders } = Route.useLoaderData();
	const { store } = Route.useRouteContext();
	const search = Route.useSearch();
	const { sort } = search;
	const navigate = Route.useNavigate();
	return (
		<section aria-labelledby="customer-orders" className="flex min-w-0 flex-col gap-3">
			<h2 className="font-heading text-xl font-semibold" id="customer-orders">
				Order history
			</h2>
			<OrderTable
				rows={orders.rows}
				currency={store.currency}
				zone={store.timeZone}
				sorting={{
					value: sort ?? "date.desc",
					onChange: (sort) =>
						navigate({
							search: {
								...search,
								...orderHistorySearchSchema.parse({ ...search, page: 1, sort }),
							},
						}),
				}}
			/>
			<ListPagination
				search={search}
				total={orders.total}
				onSearch={(search) => navigate({ search })}
			/>
		</section>
	);
};

const CustomerPage = () => {
	const { customer, orders, summary } = Route.useLoaderData();
	const { staff, store } = Route.useRouteContext();
	const canEdit = can(staff.role, "manageCommerce");
	const returnHref = useListReturn("/customers");
	const remove = useServerFn(removeCustomer);
	const navigate = Route.useNavigate();
	if (customer.mergedInto)
		return (
			<>
				<DetailHeading title="Customer merged" back="/customers" backLabel="Customers" />
				<p>The orders and storefront identities for this profile moved to another customer.</p>
				<Link
					to="/customers/$customerId"
					params={{ customerId: customer.mergedInto }}
					search={{ returnTo: returnHref }}
					className="w-fit font-medium underline"
				>
					Open the customer profile that was kept
				</Link>
			</>
		);
	if (customer.anonymizedAt)
		return (
			<>
				<DetailHeading title="Anonymized customer" back="/customers" backLabel="Customers" />
				<p>Personal details have been removed.</p>
				<CustomerSummary summary={summary} currency={store.currency} zone={store.timeZone} />
				<CustomerOrders />
			</>
		);
	return (
		<>
			<DetailHeading title={customer.name} back="/customers" backLabel="Customers">
				{canEdit && (
					<a
						className={buttonVariants({ variant: "outline" })}
						href={`/api/customers/${customer.id}/export`}
					>
						Export customer data
					</a>
				)}
			</DetailHeading>
			<div className="grid min-w-0 items-start gap-4 @4xl/main:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
				<FormSection title="Customer profile">
					<div className="flex flex-col gap-2 text-sm">
						<span className="text-muted-foreground">
							Customer since {formatDate(customer.createdAt, store.timeZone)}
						</span>
						<CustomerContact kind="email" value={customer.email} copy />
						{customer.phone && <CustomerContact kind="phone" value={customer.phone} copy />}
					</div>
					{customer.notes && (
						<div className="flex flex-col gap-1 text-sm">
							<h3 className="font-medium">Internal notes</h3>
							<p className="max-h-32 overflow-auto whitespace-pre-wrap wrap-anywhere">
								{customer.notes}
							</p>
						</div>
					)}
				</FormSection>
				<CustomerSummary summary={summary} currency={store.currency} zone={store.timeZone} />
			</div>
			{canEdit && (
				<details key={customer.id} className="rounded-xl border p-4">
					<summary className="cursor-pointer text-sm font-medium">Edit customer details</summary>
					<div className="mt-4">
						<CustomerForm customer={customer} />
					</div>
				</details>
			)}
			<CustomerOrders />
			{canEdit && (
				<details key={`advanced-${customer.id}`} className="rounded-xl border p-4">
					<summary className="cursor-pointer text-sm font-medium">Advanced actions</summary>
					<div className="mt-4 grid items-start gap-3 @4xl/main:grid-cols-2">
						<CustomerMerge customer={customer} />
						<CustomerAnonymize customer={customer} />
					</div>
					<div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
						<p className="text-sm text-muted-foreground">
							{orders.total
								? "Customers with order history cannot be deleted."
								: "Permanently delete this customer profile."}
						</p>
						{!orders.total && (
							<DeleteRecord
								id={customer.id}
								record="customer"
								name={customer.name}
								onDelete={(data) => remove({ data })}
								onSuccess={() => navigate({ href: returnHref })}
							/>
						)}
					</div>
				</details>
			)}
		</>
	);
};

export const Route = createFileRoute("/_admin/customers/$customerId")({
	validateSearch: orderHistorySearchSchema.extend(listReturnSearchSchema.shape),
	search: { middlewares: [stripSearchParams({ page: 1 })] },
	loaderDeps: ({ search }) => orderHistorySearchSchema.parse(search),
	loader: async ({ context: { queryClient }, deps, params, location }) => {
		if (!idSchema.safeParse({ id: params.customerId }).success) throw notFound();
		const data = await queryClient.query({
			queryKey: ["customer", params.customerId, deps],
			queryFn: ({ signal }) => readCustomer({ data: { id: params.customerId, ...deps }, signal }),
		});
		redirectInvalidPages(location.pathname, { ...location.search, ...deps }, data.orders.total);
		return data;
	},
	component: CustomerPage,
});
