import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AdminForm } from "@/components/admin/admin-form";
import { NotesField, TextField } from "@/components/admin/form-fields";
import { Field, FieldLabel } from "@/components/ui/field";
import type { Customer } from "./customer.types";
import { mergeCustomer } from "./customers.functions";

export const CustomerMerge = ({ customer }: { customer: Customer }) => {
	const router = useRouter();
	const merge = useServerFn(mergeCustomer);
	return (
		<details className="rounded-xl border p-4 open:[&>summary]:mb-3">
			<summary className="cursor-pointer font-medium">Merge duplicate profiles</summary>
			<p className="mb-3 text-sm wrap-anywhere">
				Duplicate to merge: <strong>{customer.email}</strong>
			</p>
			<p className="mb-4 text-sm text-muted-foreground">
				Enter the email of the customer profile to keep. Orders and storefront identities move to
				that profile. Original order contact details stay unchanged. The other profile keeps its own
				contact details and notes. You cannot undo this merge in the admin.
			</p>
			<AdminForm
				onSave={(data) => merge({ data })}
				onSuccess={() => router.invalidate()}
				destructive
				submitLabel="Merge into selected profile"
				successMessage="Duplicate profile merged."
			>
				<input type="hidden" name="id" value={customer.id} />
				<input type="hidden" name="version" value={customer.version} />
				<TextField
					type="email"
					name="targetEmail"
					label="Email of profile to keep"
					maxLength={254}
					required
				/>
				<NotesField name="reason" label="Reason for merge" maxLength={500} required />
				<Field orientation="horizontal" className="items-center justify-start">
					<input id="confirm-customer-merge" type="checkbox" name="confirm" required />
					<FieldLabel htmlFor="confirm-customer-merge">
						I checked that both profiles belong to the same customer.
					</FieldLabel>
				</Field>
			</AdminForm>
		</details>
	);
};
