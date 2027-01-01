import { useListReturn } from "@/components/admin/record-link";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { MembershipPicker, type Memberships } from "./membership-picker";
import { AdminForm } from "@/components/admin/admin-form";
import { NotesField } from "@/components/admin/form-fields";
import { FormSection } from "@/components/admin/form-section";
import type { Collection } from "./catalog.types";
import { CatalogNameFields } from "./catalog-name-fields";
import { writeCollection } from "./collections.functions";
import { TextField } from "@/components/admin/form-fields";
import { SelectField } from "@/components/admin/select-field";
import { productStatusOptions } from "./catalog-options";

const CollectionFields = ({ collection }: { collection?: Collection }) => (
	<FormSection title="Collection details">
		<CatalogNameFields initialName={collection?.name} initialSlug={collection?.slug} />
		<SelectField
			name="status"
			label="Status"
			items={productStatusOptions}
			defaultValue={collection?.status ?? "draft"}
		/>
		<TextField
			name="imageUrl"
			label="Cover image URL"
			type="url"
			placeholder="https://"
			maxLength={2000}
			defaultValue={collection?.imageUrl}
		/>
		<TextField
			name="seoTitle"
			label="SEO title"
			maxLength={120}
			defaultValue={collection?.seoTitle}
		/>
		<NotesField
			name="seoDescription"
			label="SEO description"
			maxLength={320}
			defaultValue={collection?.seoDescription}
		/>
		<NotesField
			name="description"
			label="Description"
			maxLength={1000}
			defaultValue={collection?.description}
		/>
	</FormSection>
);

export const CollectionForm = ({
	collection,
	options,
	selected = [],
	editable,
}: {
	collection?: Collection;
	options: Memberships["options"];
	selected?: string[];
	editable: boolean;
}) => {
	const [version] = useState(collection?.version);
	const navigate = useNavigate();
	const returnHref = useListReturn("/collections");
	const save = useServerFn(writeCollection);
	return (
		<AdminForm
			onSave={editable ? (data) => save({ data }) : undefined}
			onSuccess={() => navigate({ href: returnHref })}
			cancelHref={returnHref}
			requireChanges={Boolean(collection)}
			submitLabel={collection ? "Save collection" : "Create collection"}
			successMessage={collection ? "Collection saved." : "Collection created."}
		>
			<input type="hidden" name="id" value={collection?.id ?? ""} />
			{collection && <input type="hidden" name="version" value={version} />}
			<div className="grid min-w-0 items-start gap-4 @4xl/main:grid-cols-2">
				<CollectionFields collection={collection} />
				<MembershipPicker options={options} selected={selected} ordered />
			</div>
		</AdminForm>
	);
};
