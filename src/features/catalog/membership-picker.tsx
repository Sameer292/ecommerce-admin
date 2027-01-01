import { useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { FormSection } from "@/components/admin/form-section";
import { TextField, FieldValidation, ReadOnlyFields } from "@/components/admin/form-fields";

export type Memberships = { options: { id: string; name: string }[]; selected: string[] };
export const MembershipPicker = ({
	options,
	selected,
	ordered = false,
}: Memberships & { ordered?: boolean }) => {
	const [ids, setIds] = useState(selected);
	const [query, setQuery] = useState("");
	const readOnly = useContext(ReadOnlyFields);
	const name = ordered ? "productIds" : "collectionIds";
	const error = useContext(FieldValidation)?.[name];
	const labels = new Map(options.map((item) => [item.id, item.name]));
	const chosen = new Set(ids);
	const matches = options.filter(
		(item) => !chosen.has(item.id) && item.name.toLowerCase().includes(query.trim().toLowerCase()),
	);
	const move = (index: number, delta: number) => {
		const next = [...ids];
		next.splice(index + delta, 0, ...next.splice(index, 1));
		setIds(next);
	};
	return (
		<FormSection
			title={ordered ? "Products" : "Collections"}
			description={
				ordered
					? "Arrange products in storefront order."
					: "A product can belong to multiple collections."
			}
		>
			<input type="hidden" name={name} value={JSON.stringify(ids)} />
			{error && <FieldError>{error}</FieldError>}
			{ids.length ? (
				<ol className="flex max-h-72 flex-col gap-2 overflow-auto">
					{ids.map((id, i) => (
						<li key={id} className="flex items-center gap-1 text-sm">
							<span className="min-w-0 flex-1 wrap-anywhere">{labels.get(id)}</span>
							{!readOnly && (
								<>
									{ordered &&
										[-1, 1].map((delta) => (
											<Button
												type="button"
												variant="ghost"
												size="sm"
												key={delta}
												disabled={!ids[i + delta]}
												aria-label={`Move ${labels.get(id)} ${delta < 0 ? "up" : "down"}`}
												onClick={() => move(i, delta)}
											>
												{delta < 0 ? "↑" : "↓"}
											</Button>
										))}
									<Button
										type="button"
										variant="outline"
										size="sm"
										aria-label={`Remove ${labels.get(id)}`}
										onClick={() => setIds(ids.filter((value) => value !== id))}
									>
										Remove
									</Button>
								</>
							)}
						</li>
					))}
				</ol>
			) : (
				<p className="text-sm text-muted-foreground">None selected</p>
			)}
			{!readOnly && (
				<>
					<TextField
						label={ordered ? "Find products by name or SKU" : "Find collections"}
						value={query}
						onKeyDown={(event) => {
							if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
						}}
						onChange={(event) => setQuery(event.target.value)}
					/>
					<div className="flex max-h-48 flex-col gap-1 overflow-auto">
						{matches.slice(0, 50).map((item) => (
							<Button
								key={item.id}
								type="button"
								variant="ghost"
								className="justify-start"
								onClick={() => setIds([...ids, item.id])}
							>
								<span className="truncate">+ {item.name}</span>
							</Button>
						))}
						{matches.length > 50 && (
							<p className="text-sm">Showing 50 results. Refine your search.</p>
						)}
						{!matches.length && (
							<p className="text-sm text-muted-foreground">
								{options.length === 0
									? ordered
										? "No products yet."
										: "No collections yet."
									: "No more matches"}
							</p>
						)}
					</div>
					{!ordered && (
						<TextField
							label="New collection name"
							name="newCollection"
							maxLength={120}
							hint="Optional. Saving creates a draft collection and adds this product."
						/>
					)}
				</>
			)}
		</FormSection>
	);
};
