import { Outlet } from "@tanstack/react-router";
import { ToastProvider } from "@/components/ui/toast";
import type { readWorkspace } from "@/features/auth/session.functions";
import { Sidebar } from "./sidebar";
import { UnsavedChangesProvider } from "./unsaved-changes";

type Workspace = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;

const AdminLayout = (workspace: Workspace) => (
	<div className="min-h-svh bg-sidebar lg:grid lg:h-dvh lg:grid-cols-[15rem_minmax(0,1fr)] print:block print:h-auto print:min-h-0 print:bg-background">
		<a
			href="#main-content"
			className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-2 focus:rounded-md focus:bg-card focus:p-3"
		>
			Skip to content
		</a>
		<aside className="hidden min-h-0 overflow-y-auto bg-sidebar text-sidebar-foreground lg:flex lg:flex-col print:hidden">
			<Sidebar {...workspace} />
		</aside>
		<div className="min-h-svh min-w-0 border-2 bg-background lg:my-2 lg:mr-2 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:rounded-xl lg:shadow-xs lg:ring-1 lg:ring-foreground/10 print:m-0 print:block print:min-h-0 print:overflow-visible print:border-0 print:shadow-none print:ring-0">
			<div
				data-scroll-restoration-id="workspace"
				className="lg:min-h-0 lg:flex-1 lg:scroll-pt-24 lg:overflow-y-auto print:overflow-visible"
			>
				<main
					id="main-content"
					tabIndex={-1}
					className="@container/main mx-auto flex w-full max-w-350 flex-col gap-4 px-4 pb-5 outline-none lg:px-6 lg:pb-6 print:max-w-none print:p-0"
				>
					<Outlet />
				</main>
			</div>
		</div>
	</div>
);

export const AdminShell = (workspace: Workspace) => (
	<UnsavedChangesProvider>
		<ToastProvider>
			<AdminLayout {...workspace} />
		</ToastProvider>
	</UnsavedChangesProvider>
);
