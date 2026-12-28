import type { ReactNode } from "react";

const paths = {
	check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
	warning: <path d="M12 3L2 21h20L12 3zm0 6v5m0 3h.01" />,
	alert: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 8v5m0 3h.01" />
		</>
	),
	info: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 8h.01M12 11v5" />
		</>
	),
	spinner: <path d="M21 12a9 9 0 1 1-9-9" />,
	document: <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" />,
	clock: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 2" />
		</>
	),
};

export function Icon({ name }: { name: keyof typeof paths }) {
	return (
		<svg
			className={`icon icon-${name}`}
			viewBox="0 0 24 24"
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{paths[name]}
		</svg>
	);
}

export function Header() {
	return (
		<header className="app-header">
			<div className="wordmark">
				<Icon name="clock" />
				<h1>Ten Minutes</h1>
			</div>
		</header>
	);
}

const statusIcons = {
	success: "check",
	warning: "warning",
	error: "alert",
	info: "info",
} as const;

export function Banner({
	tone,
	role,
	children,
	action,
}: {
	tone: keyof typeof statusIcons;
	role?: "alert" | "status";
	children: ReactNode;
	action?: ReactNode;
}) {
	return (
		<div className={`banner tone-${tone}`} role={action ? undefined : role}>
			<Icon name={statusIcons[tone]} />
			{typeof children === "string" && !action ? (
				children
			) : (
				<div className="banner-body">
					<div role={action ? role : undefined}>{children}</div>
					{action}
				</div>
			)}
		</div>
	);
}

export function Progress({ children }: { children: string }) {
	return (
		<span className="progress" role="status">
			<Icon name="spinner" />
			{children}
		</span>
	);
}
