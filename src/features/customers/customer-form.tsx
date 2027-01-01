import { FieldGroup } from "@/components/ui/field";
import { useListReturn } from "@/components/admin/record-link";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { AdminForm } from "@/components/admin/admin-form";
import { NotesField, TextField } from "@/components/admin/form-fields";

import type { Customer } from "./customer.types";
import { writeCustomer } from "./customers.functions";

const CustomerFields = ({ customer }: { customer: Customer }) => (
	<>
		<FieldGroup className="grid gap-4 @4xl/main:grid-cols-3">
			<TextField name="name" label="Name" defaultValue={customer.name} maxLength={120} required />
			<TextField
				name="email"
				label="Email"
				type="email"
				maxLength={254}
				defaultValue={customer.email}
				required
			/>
			<TextField
				name="phone"
				label="Phone"
				type="tel"
				maxLength={40}
				defaultValue={customer.phone}
			/>
		</FieldGroup>
		<NotesField
			name="notes"
			label="Internal notes"
			defaultValue={customer.notes}
			maxLength={2000}
		/>
	</>
);

export const CustomerForm = ({ customer }: { customer: Customer }) => {
	const [version] = useState(customer.version);
	const save = useServerFn(writeCustomer);
	const navigate = useNavigate();
	const returnHref = useListReturn("/customers");
	return (
		<AdminForm
			onSave={(data) => save({ data })}
			onSuccess={() => navigate({ href: returnHref })}
			cancelHref={returnHref}
			requireChanges
			submitLabel="Save customer"
			successMessage="Customer saved."
		>
			<input type="hidden" name="id" value={customer.id} />
			<input type="hidden" name="version" value={version} />
			<CustomerFields customer={customer} />
		</AdminForm>
	);
};
