import type { readWorkspace } from "@/features/auth/session.functions";
import { roleLabels } from "@/features/auth/permissions";
import { Navigation } from "./navigation";
import { SignOut } from "./sign-out";

type Workspace = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;

const StaffProfile = ({ staff }: Pick<Workspace, "staff">) => (
	<div className="flex items-center gap-3 border-t border-sidebar-border p-4">
		<span
			aria-hidden
			className="grid size-9 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground"
		>
			{staff.name.slice(0, 1).toLocaleUpperCase()}
		</span>
		<div className="flex min-w-0 flex-1 flex-col">
			<span className="truncate text-sm font-medium">{staff.name}</span>
			<span className="text-xs text-muted-foreground">{roleLabels[staff.role]}</span>
		</div>
		<SignOut />
	</div>
);

export const Sidebar = ({
	staff,
	onNavigate,
}: Pick<Workspace, "staff"> & { onNavigate?: () => void }) => (
	<>
		<Navigation role={staff.role} onNavigate={onNavigate} />
		<StaffProfile staff={staff} />
	</>
);
