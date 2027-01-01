import { useListReturn } from "@/components/admin/record-link";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { FieldGroup } from "@/components/ui/field";
import { AdminForm } from "@/components/admin/admin-form";
import { NotesField } from "@/components/admin/form-fields";
import { FormSection } from "@/components/admin/form-section";
import type { Category } from "./catalog.types";
import { CatalogNameFields } from "./catalog-name-fields";
import { writeCategory } from "./categories.functions";
import { CategoryIconField } from "./category-icon-field";

const CategoryFields = ({ category }: { category?: Category }) => (
	<FormSection title="Category details">
		<FieldGroup className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_0.65fr]">
			<CatalogNameFields initialName={category?.name} initialSlug={category?.slug} />
			<CategoryIconField icon={category?.icon} />
		</FieldGroup>
		<NotesField
			name="description"
			label="Description"
			maxLength={1000}
			defaultValue={category?.description}
		/>
	</FormSection>
);

export const CategoryForm = ({
	category,
	editable,
}: {
	category?: Category;
	editable: boolean;
}) => {
	const [version] = useState(category?.version);
	const navigate = useNavigate();
	const returnHref = useListReturn("/categories");
	const save = useServerFn(writeCategory);
	return (
		<AdminForm
			onSave={editable ? (data) => save({ data }) : undefined}
			onSuccess={() => navigate({ href: returnHref })}
			cancelHref={returnHref}
			requireChanges={Boolean(category)}
			submitLabel={category ? "Save category" : "Create category"}
			successMessage={category ? "Category saved." : "Category created."}
		>
			<input type="hidden" name="id" value={category?.id ?? ""} />
			{category && <input type="hidden" name="version" value={version} />}
			<CategoryFields category={category} />
		</AdminForm>
	);
};
