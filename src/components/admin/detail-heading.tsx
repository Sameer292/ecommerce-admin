import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { PageHeading } from "./page-heading";
import { useListReturn } from "./record-link";

type DetailHeadingProps = {
	title: string;
	metadata?: string;
	back: NonNullable<LinkProps["to"]>;
	backLabel: string;
	children?: ReactNode;
};

export const DetailHeading = ({
	title,
	metadata,
	back,
	backLabel,
	children,
}: DetailHeadingProps) => {
	const href = useListReturn(back);
	return (
		<PageHeading
			title={title}
			metadata={metadata}
			leading={
				<Link
					className={buttonVariants({ variant: "ghost", size: "icon" })}
					to={back}
					href={href}
					aria-label={`Back to ${backLabel}`}
					title={`Back to ${backLabel}`}
				>
					<HugeiconsIcon icon={ArrowLeft01Icon} aria-hidden />
				</Link>
			}
		>
			{children}
		</PageHeading>
	);
};
