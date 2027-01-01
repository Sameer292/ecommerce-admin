import { Menu01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useHydrated, useLocation, useRouteContext } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { navigationTitle } from "./navigation";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

const MobileNav = () => {
	const { staff } = useRouteContext({ from: "/_admin" });
	const [open, setOpen] = useState(false);
	const hydrated = useHydrated();
	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger
				disabled={!hydrated}
				render={<Button variant="ghost" size="icon-lg" aria-label="Open navigation" />}
			>
				<HugeiconsIcon icon={Menu01Icon} />
			</SheetTrigger>
			<SheetContent side="left" className="flex w-66 flex-col gap-0 overflow-y-auto bg-sidebar">
				<SheetTitle className="sr-only">Store navigation</SheetTitle>
				<Sidebar staff={staff} onNavigate={() => setOpen(false)} />
			</SheetContent>
		</Sheet>
	);
};

export const PageHeading = ({
	title,
	leading,
	metadata,
	children,
}: {
	title?: string;
	leading?: ReactNode;
	metadata?: string;
	children?: ReactNode;
}) => {
	const section = useLocation({ select: ({ pathname }) => navigationTitle(pathname) });
	return (
		<header className="relative lg:sticky lg:top-0 lg:z-30 -mx-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-background px-4 py-2 lg:-mx-6 lg:px-6 print:hidden">
			<div className="-ml-2 lg:hidden">
				<MobileNav />
			</div>
			{leading}
			<div className="min-w-0 flex-1 basis-28 max-sm:pr-12 lg:basis-48">
				<h1 className="font-heading text-xl font-bold tracking-tight wrap-anywhere">
					{title ?? section}
				</h1>
				{metadata && (
					<span className="block text-xs text-muted-foreground wrap-anywhere">{metadata}</span>
				)}
			</div>

			{children && (
				<div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 max-sm:basis-full sm:ml-auto">
					{children}
				</div>
			)}
			<div className="max-sm:absolute max-sm:top-2 max-sm:right-4">
				<ThemeToggle />
			</div>
		</header>
	);
};
