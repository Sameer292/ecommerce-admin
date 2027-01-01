import { useState } from "react";
import { TextField } from "@/components/admin/form-fields";

import { suggestSlug } from "./slug";
export const CatalogNameFields = ({
	initialName = "",
	initialSlug,
	published,
}: {
	initialName?: string;
	initialSlug?: string;
	published?: boolean;
}) => {
	const [custom, setCustom] = useState(initialSlug !== undefined);
	const [slug, setSlug] = useState(initialSlug ?? suggestSlug(initialName));
	return (
		<>
			<TextField
				name="name"
				label="Name"
				defaultValue={initialName}
				maxLength={120}
				required
				onChange={(event) => {
					if (!custom) setSlug(suggestSlug(event.currentTarget.value));
				}}
			/>
			<TextField
				name="slug"
				label="Slug"
				value={slug}
				maxLength={100}
				required
				pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
				hint={
					published
						? "The storefront can resolve the old slug and redirect it to the new URL."
						: "Lowercase letters, numbers, and hyphens."
				}
				onChange={(event) => {
					setCustom(true);
					setSlug(event.currentTarget.value);
				}}
			/>
		</>
	);
};
