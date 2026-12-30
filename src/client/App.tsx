import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
	type AppointmentSummary,
	byteLength,
	caps,
	type Draft,
	type Fit,
	jsonLimit,
	titles,
	validSections,
} from "../server/draft.js";
import { Banner, Header, Icon, Progress } from "./visual.js";

const base = "/api/appointments";
const draftId =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sizeMessage =
	"Not saved. The draft exceeds the storage limits. Shorten the text and try again.";
// No timeZone option: dates show the browser's local calendar day.
const creationDate = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

function belongsToSection(issue: string, title: string) {
	return (
		issue.startsWith(`${title}: `) ||
		(title === titles[0] && issue === `${title} is required.`)
	);
}

function request(url: string, method: "POST" | "PUT" | "DELETE", body: string) {
	return fetch(url, {
		method,
		headers: { "Content-Type": "application/json" },
		body,
	});
}

async function openDraft(id: string): Promise<Draft | "missing"> {
	const response = await fetch(`${base}/${id}`);
	if (response.status === 404) return "missing";
	if (!response.ok) throw new Error("Could not open draft");
	return response.json();
}

function DeleteDialog({
	target,
	onCancel,
	onDeleted,
}: {
	target: AppointmentSummary;
	onCancel: () => void;
	onDeleted: (id: string) => void;
}) {
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const busyRef = useRef(false);
	const cancel = useRef<HTMLButtonElement>(null);
	const modal = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		// showModal traps keyboard focus in the dialog (VD-28).
		modal.current?.showModal();
		cancel.current?.focus();
	}, []);

	useEffect(() => {
		function wrapFocus(event: KeyboardEvent) {
			const node = modal.current;
			if (!node) return;
			const buttons = node.querySelectorAll("button");
			const first = buttons[0];
			const last = buttons[buttons.length - 1];
			if (!first || !last) return;
			// Keep Tab and Shift+Tab wrapping inside the open dialog (VD-28).
			const active = document.activeElement;
			if (event.shiftKey ? active === first : active === last) {
				event.preventDefault();
				(event.shiftKey ? last : first).focus();
			}
		}
		function dismiss(event: KeyboardEvent) {
			// A deletion already in flight cannot be dismissed (VD-29).
			if (event.key === "Escape") {
				event.preventDefault();
				if (!busyRef.current) onCancel();
			} else if (event.key === "Tab") wrapFocus(event);
		}
		document.addEventListener("keydown", dismiss);
		return () => document.removeEventListener("keydown", dismiss);
	}, [onCancel]);

	async function removeNote() {
		if (busyRef.current) return;
		busyRef.current = true;
		setBusy(true);
		setError("");
		try {
			const response = await request(`${base}/${target.id}`, "DELETE", "{}");
			if (!response.ok) {
				const result: { error?: string } = await response
					.json()
					.catch(() => ({}));
				setError(
					result.error ||
						"The note was not deleted. It is unchanged. Try again.",
				);
				return;
			}
			onDeleted(target.id);
		} catch {
			setError("The note was not deleted. It is unchanged. Try again.");
		} finally {
			busyRef.current = false;
			setBusy(false);
		}
	}

	return (
		<dialog
			ref={modal}
			aria-modal="true"
			aria-label="Delete appointment"
			className="confirm"
			onCancel={(event) => {
				event.preventDefault();
				if (!busyRef.current) onCancel();
			}}
		>
			<h2>Delete appointment</h2>
			<p>Created {creationDate.format(new Date(target.createdAt))}</p>
			<p>
				This appointment will be deleted permanently. Copies made from it are
				not affected.
			</p>
			<p>Downloaded PDFs and older backups may still hold a copy.</p>
			{error && (
				<Banner tone="error" role="alert">
					{error}
				</Banner>
			)}
			<div className="actions">
				{/* Keep both controls focusable so Tab still wraps while busy. */}
				<button
					type="button"
					ref={cancel}
					aria-disabled={busy}
					onClick={() => {
						if (!busyRef.current) onCancel();
					}}
				>
					Cancel
				</button>
				<button
					className="danger"
					type="button"
					aria-disabled={busy}
					onClick={() => void removeNote()}
				>
					Delete permanently
				</button>
			</div>
		</dialog>
	);
}

function AppointmentList({
	creating,
	onCopy,
	copyError,
}: {
	creating: boolean;
	onCopy: (id: string) => void;
	copyError: { id: string; message: string } | null;
}) {
	const [appointments, setAppointments] = useState<
		AppointmentSummary[] | null
	>();
	const [target, setTarget] = useState<AppointmentSummary | null>(null);
	const [deleted, setDeleted] = useState("");
	const trigger = useRef<HTMLButtonElement | null>(null);
	const heading = useRef<HTMLHeadingElement>(null);
	const listElement = useRef<HTMLUListElement>(null);
	const focusAfterDelete = useRef<number | null>(null);

	function askDelete(
		appointment: AppointmentSummary,
		button: HTMLButtonElement,
	) {
		trigger.current = button;
		setDeleted("");
		setTarget(appointment);
	}

	function closeConfirmation() {
		setTarget(null);
	}

	function noteDeleted(deletedId: string) {
		const list = appointments ?? [];
		const index = list.findIndex((entry) => entry.id === deletedId);
		const remaining = list.filter((entry) => entry.id !== deletedId);
		// VD-30: focus the neighbour row's Open link, or the heading when the
		// list empties.
		focusAfterDelete.current = Math.min(index, remaining.length - 1);
		setAppointments(remaining);
		setTarget(null);
		setDeleted("The appointment was deleted permanently.");
	}

	// Move focus after the dialog leaves the top layer, before the browser paints.
	useLayoutEffect(() => {
		if (target || !trigger.current) return;
		const opener = trigger.current;
		trigger.current = null;
		const wanted = focusAfterDelete.current;
		focusAfterDelete.current = null;
		if (wanted === null) {
			opener.focus();
			return;
		}
		const neighbour = listElement.current?.querySelectorAll("a")[wanted];
		(neighbour ?? heading.current)?.focus();
	}, [target]);

	useEffect(() => {
		if (appointments !== undefined) return;
		let current = true;
		async function load() {
			try {
				const response = await fetch(base);
				if (!response.ok) throw new Error("Could not load appointment list");
				const result: AppointmentSummary[] = await response.json();
				if (current) setAppointments(result);
			} catch {
				if (current) setAppointments(null);
			}
		}
		void load();
		return () => {
			current = false;
		};
	}, [appointments]);

	return (
		<section className="appointments" aria-labelledby="appointments-heading">
			<h2 id="appointments-heading" ref={heading} tabIndex={-1}>
				Saved appointments
			</h2>
			{deleted && (
				<Banner tone="success" role="status">
					{deleted}
				</Banner>
			)}
			{appointments === undefined ? (
				<>
					<p className="visually-hidden" role="status">
						Loading appointments...
					</p>
					<div className="skeleton" aria-hidden="true" />
					<div className="skeleton" aria-hidden="true" />
					<div className="skeleton" aria-hidden="true" />
				</>
			) : appointments === null ? (
				<Banner
					tone="error"
					role="alert"
					action={
						<button
							className="tertiary"
							type="button"
							onClick={() => setAppointments(undefined)}
						>
							Try again
						</button>
					}
				>
					The list could not be loaded.
				</Banner>
			) : appointments.length === 0 ? (
				<div className="card empty-list" role={deleted ? undefined : "status"}>
					<Icon name="document" />
					<p>No saved appointments yet.</p>
				</div>
			) : (
				// biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics when markers are removed.
				<ul className="appointment-list" role="list" ref={listElement}>
					{appointments.map(({ id, createdAt }) => {
						const dateId = `created-${id}`;
						return (
							<li key={id} className="card appointment">
								<p id={dateId} className="appointment-date">
									<Icon name="document" />
									<span>
										Created {creationDate.format(new Date(createdAt))}
									</span>
								</p>
								<div className="actions appointment-actions">
									<a
										className="button"
										href={`/appointments/${id}`}
										aria-describedby={dateId}
									>
										Open
									</a>{" "}
									<button
										className="tertiary"
										type="button"
										aria-describedby={dateId}
										disabled={creating}
										onClick={() => onCopy(id)}
									>
										Copy appointment
									</button>{" "}
									<button
										className="tertiary delete"
										type="button"
										aria-describedby={dateId}
										disabled={creating}
										onClick={(event) =>
											askDelete({ id, createdAt }, event.currentTarget)
										}
									>
										Delete
									</button>
								</div>
								{copyError?.id === id && (
									<Banner tone="error" role="alert">
										{copyError.message}
									</Banner>
								)}
							</li>
						);
					})}
				</ul>
			)}
			{target && (
				<DeleteDialog
					target={target}
					onCancel={closeConfirmation}
					onDeleted={noteDeleted}
				/>
			)}
		</section>
	);
}

export function App() {
	const [id, setId] = useState(
		() => /^\/appointments\/([0-9a-f-]+)\/?$/i.exec(location.pathname)?.[1],
	);
	const [draft, setDraft] = useState<Draft>();
	const [openId, setOpenId] = useState("");
	const [error, setError] = useState("");
	const [creating, setCreating] = useState(false);
	const [isCopy, setIsCopy] = useState(false);
	const [copyError, setCopyError] = useState<{
		id: string;
		message: string;
	} | null>(null);
	const [invalidId, setInvalidId] = useState(false);

	useEffect(() => {
		if (!draft) document.title = "Ten Minutes: prepare for your GP appointment";
	}, [draft]);

	useEffect(() => {
		if (!id || draft) return;
		let current = true;
		openDraft(id).then(
			(result) => {
				if (!current) return;
				if (result === "missing") setError("Appointment not found");
				else setDraft(result);
			},
			() => {
				if (current)
					setError(
						"Could not open this draft. Check its address or try again.",
					);
			},
		);
		return () => {
			current = false;
		};
	}, [id, draft]);

	async function create(sourceId?: string) {
		setCreating(true);
		setError("");
		setCopyError(null);
		setInvalidId(false);
		function refuse(message: string) {
			if (sourceId) setCopyError({ id: sourceId, message });
			else setError(message);
		}
		try {
			const url = sourceId ? `${base}/${sourceId}/copy` : base;
			const response = await request(url, "POST", "{}");
			if (response.status === 429) {
				refuse("Draft limit reached. Try again later.");
				return;
			}
			if (!response.ok) throw new Error("Could not create draft");
			const result: Draft = await response.json();
			history.replaceState(null, "", `/appointments/${result.id}`);
			setIsCopy(sourceId !== undefined);
			setDraft(result);
			setId(result.id);
		} catch {
			refuse(
				sourceId
					? "Could not open a copy. The original is unchanged. Check the list before trying again."
					: "Could not create an appointment. Try again later.",
			);
		} finally {
			setCreating(false);
		}
	}

	if (draft) return <Editor initial={draft} isCopy={isCopy} />;

	return (
		<>
			<Header />
			<main className="page">
				{id ? (
					<div className="card opening">
						{error && (
							<Banner tone="error" role="alert">
								{error}
							</Banner>
						)}
						{!error && <p role="status">Opening draft...</p>}
						<a href="/">Start</a>
					</div>
				) : (
					<>
						{/* biome-ignore lint/a11y/useSemanticElements: the acceptance test targets the .card.welcome[role="region"] element. */}
						<div
							className="card welcome"
							role="region"
							aria-label="Appointment preparation"
						>
							<h2>Get ready for your GP appointment</h2>
							<p>
								Write down what you want to say before you go, so nothing gets
								forgotten in a short appointment.
							</p>
							<p>
								Ten Minutes turns your notes into one printed A4 page you can
								hand to your doctor.
							</p>
							<button
								className="primary"
								type="button"
								onClick={() => void create()}
								disabled={creating}
							>
								New appointment
							</button>
							<Icon name="clock" />
						</div>
						{error && (
							<Banner tone="error" role="alert">
								{error}
							</Banner>
						)}
						<form
							className="card draft-form"
							onSubmit={(event) => {
								event.preventDefault();
								const entered = openId.trim();
								if (!draftId.test(entered)) {
									setInvalidId(true);
									return;
								}
								setError("");
								setInvalidId(false);
								history.replaceState(null, "", `/appointments/${entered}`);
								setId(entered);
							}}
						>
							<h2>Open a saved draft</h2>
							<label htmlFor="draft-id">Draft ID</label>
							<div className="draft-controls">
								<input
									id="draft-id"
									value={openId}
									aria-invalid={invalidId || undefined}
									aria-describedby={invalidId ? "draft-id-error" : undefined}
									onChange={(event) => setOpenId(event.target.value)}
								/>
								<button type="submit" disabled={creating}>
									Open a saved draft
								</button>
							</div>
							{invalidId && (
								<p
									id="draft-id-error"
									className="field-message tone-text-error"
									role="alert"
								>
									<Icon name="alert" />
									Enter a valid draft ID.
								</p>
							)}
						</form>
						<AppointmentList
							creating={creating}
							onCopy={(id) => void create(id)}
							copyError={copyError}
						/>
					</>
				)}
			</main>
		</>
	);
}

function Editor({ initial, isCopy }: { initial: Draft; isCopy: boolean }) {
	const [saved, setSaved] = useState(initial);
	const [sections, setSections] = useState(initial.sections);
	const [fitState, setFit] = useState<Fit | "unchecked" | null>(initial.fit);
	const [review, setReview] = useState(false);
	const [busy, setBusy] = useState(false);
	const [savingFromPanel, setSavingFromPanel] = useState(false);
	const [stale, setStale] = useState(false);
	const [message, setMessage] = useState(
		isCopy ? "This is a new copy. The original is unchanged." : "",
	);
	const [error, setError] = useState("");
	const seq = useRef(0);
	const fitSeq = useRef(0);
	const fields = useRef<(HTMLTextAreaElement | null)[]>([]);
	const editTarget = useRef<number>(undefined);
	const heading = useRef<HTMLHeadingElement>(null);
	const pdfPanel = useRef<HTMLElement>(null);
	const editorMain = useRef<HTMLDivElement>(null);
	const dirty = sections !== saved.sections;
	const url = `${base}/${saved.id}`;

	useEffect(() => {
		document.title = review
			? "Review your page - Ten Minutes"
			: "Your notes - Ten Minutes";
	}, [review]);
	const fit = fitState === "unchecked" ? null : fitState;
	const issues = fit?.issues ?? [];

	useLayoutEffect(() => {
		if (review) return;
		const panel = pdfPanel.current;
		const main = editorMain.current;
		if (!panel || !main || typeof ResizeObserver === "undefined") return;
		const root = document.documentElement;
		const measure = () =>
			root.style.setProperty(
				"--pdf-panel-height",
				`${panel.getBoundingClientRect().height}px`,
			);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(panel, { box: "border-box" });
		const revealFocus = (event: FocusEvent) => {
			const target = event.target;
			if (
				target instanceof HTMLElement &&
				getComputedStyle(panel).position === "fixed" &&
				target.getBoundingClientRect().bottom >=
					panel.getBoundingClientRect().top
			) {
				target.scrollIntoView({ block: "nearest" });
			}
		};
		main.addEventListener("focusin", revealFocus);
		return () => {
			observer.disconnect();
			root.style.removeProperty("--pdf-panel-height");
			main.removeEventListener("focusin", revealFocus);
		};
	}, [review]);

	useEffect(() => {
		if (!dirty) return;
		const warn = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue = true;
		};
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	useEffect(() => {
		if (review) heading.current?.focus();
		else if (editTarget.current !== undefined)
			fields.current[editTarget.current]?.focus();
		else {
			const first = fields.current[0];
			const panel = pdfPanel.current;
			if (
				first &&
				panel &&
				(getComputedStyle(panel).position !== "fixed" ||
					first.getBoundingClientRect().bottom <
						panel.getBoundingClientRect().top)
			) {
				first.focus({ preventScroll: true });
			}
		}
	}, [review]);

	function payload(next: string[], clientSeq: number) {
		if (!validSections(next)) return;
		const body = JSON.stringify({ sections: next, clientSeq });
		if (byteLength(body) <= jsonLimit) return body;
	}

	function edit(index: number, text: string) {
		const next = sections.with(index, text);
		setSections(next);
		setMessage("");
		setError("");
		void checkFit(next);
	}

	async function checkFit(next: string[]) {
		const clientSeq = ++seq.current;
		fitSeq.current = clientSeq;
		setFit(null);
		const body = payload(next, clientSeq);
		if (!body) {
			setFit({
				fits: false,
				issues: ["The draft exceeds the storage limits."],
			});
			return;
		}
		try {
			const response = await request("/api/fit", "POST", body);
			if (!response.ok) throw new Error("Fit failed");
			const result: { clientSeq: number; fit: Fit } = await response.json();
			if (fitSeq.current !== clientSeq) return;
			if (result.clientSeq !== clientSeq)
				throw new Error("Unexpected fit sequence");
			setFit(result.fit);
		} catch {
			if (fitSeq.current === clientSeq) setFit("unchecked");
		}
	}

	async function save(showReview: boolean, fromPanel = false) {
		// The panel action stays focusable while the current save completes.
		if (busy) return;
		setError("");
		if (showReview && !dirty) {
			setReview(true);
			return;
		}
		const clientSeq = ++seq.current;
		const body = payload(sections, clientSeq);
		if (!body) {
			setError(sizeMessage);
			return;
		}
		setBusy(true);
		setSavingFromPanel(fromPanel);
		setMessage("Saving...");
		try {
			const response = await request(url, "PUT", body);
			if (!response.ok) throw new Error("Save failed");
			const result: { revision: number; clientSeq: number; fit: Fit } =
				await response.json();
			if (result.clientSeq !== clientSeq)
				throw new Error("Unexpected edit sequence");
			const committed = {
				id: saved.id,
				sections,
				revision: result.revision,
				fit: result.fit,
			};
			setSaved(committed);
			if (seq.current === clientSeq) {
				// A rejected save leaves the pending fit valid for the unsaved buffer.
				fitSeq.current = clientSeq;
				setFit(result.fit);
				setMessage(`Saved at ${new Date().toLocaleTimeString()}`);
				if (showReview) setReview(true);
			}
		} catch {
			if (seq.current === clientSeq) {
				setMessage("");
				setError("Not saved. Your text is still on this screen. Try again.");
			}
		} finally {
			setBusy(false);
		}
	}

	function returnToEditor(index = 0) {
		editTarget.current = index;
		setError("");
		setReview(false);
	}

	async function latest() {
		setBusy(true);
		try {
			const draft = await openDraft(saved.id);
			if (draft === "missing") {
				setError("Appointment not found");
				return;
			}
			setSaved(draft);
			setSections(draft.sections);
			setFit(draft.fit);
			setStale(false);
			setError("");
			setMessage("");
			heading.current?.focus();
		} catch {
			setError("Could not open the latest revision. Try reviewing again.");
		} finally {
			setBusy(false);
		}
	}

	async function exportPdf() {
		if (!fit?.fits) {
			setError(
				fit?.issues.join(" ") ||
					"Check that your notes fit before creating a PDF.",
			);
			return;
		}
		setError("");
		setBusy(true);
		try {
			const response = await request(
				`${url}/pdf`,
				"POST",
				JSON.stringify({ revision: saved.revision }),
			);
			if (response.status === 409) {
				const result: { error: string } = await response.json();
				setStale(true);
				setFit(null);
				setError(result.error);
				return;
			}
			if (response.status === 422) {
				const result: { error: string } = await response.json();
				setFit({ fits: false, issues: [result.error] });
				return;
			}
			if (!response.ok) throw new Error("PDF failed");
			const download = document.createElement("a");
			download.href = URL.createObjectURL(await response.blob());
			download.download = "appointment-notes.pdf";
			download.click();
			window.setTimeout(() => URL.revokeObjectURL(download.href), 1000);
		} catch {
			setError(
				"The PDF could not be created. Your notes are saved and unchanged. Try again.",
			);
		} finally {
			setBusy(false);
		}
	}

	const saveStatus = (
		<p
			className={`chip tone-${dirty || (!review && busy) || (isCopy && message.startsWith("This is")) ? "info" : "success"}`}
			role="status"
			aria-hidden={!review && busy ? true : undefined}
		>
			<Icon
				name={
					!review && busy
						? "spinner"
						: dirty || message.startsWith("This is")
							? "info"
							: "check"
				}
			/>
			{message || (dirty ? "Unsaved changes" : "Saved")}
		</p>
	);
	const fitStatus = (
		<strong>
			{fit
				? fit.fits
					? "Fits on one page"
					: "Does not fit"
				: stale
					? "Fit is out of date"
					: fitState === "unchecked"
						? "Fit not checked"
						: "Checking fit..."}
		</strong>
	);
	const checkAgain = fitState === "unchecked" && (
		<button
			className="tertiary"
			type="button"
			disabled={busy}
			onClick={() => void checkFit(sections)}
		>
			Check again
		</button>
	);
	const fitMessages = issues.length > 0 && (
		<ul>
			{issues.map((issue) => (
				<li key={issue}>{issue}</li>
			))}
		</ul>
	);
	const pdfHelper = fit?.fits
		? "Check your page in Review, then create the PDF there."
		: fit
			? "Create PDF opens Review so you can see what to change."
			: "Create PDF opens Review.";

	if (review) {
		return (
			<>
				<Header />
				<main className="page review">
					<div className="screen-top">
						<h2 className="screen-title" ref={heading} tabIndex={-1}>
							Review appointment notes
						</h2>
						{saveStatus}
					</div>
					<a href="/">Start</a>
					<Banner
						tone={fit ? (fit.fits ? "success" : "warning") : "info"}
						role="status"
					>
						{fitStatus}
						{fitMessages}
					</Banner>
					{checkAgain}
					{error && (
						<Banner
							tone={stale ? "info" : "error"}
							role="alert"
							action={
								stale ? (
									<button
										className="tertiary"
										type="button"
										disabled={busy}
										onClick={latest}
									>
										Review again
									</button>
								) : error.startsWith("The PDF could not be created.") ? (
									<button
										className="tertiary"
										type="button"
										disabled={busy}
										onClick={exportPdf}
									>
										Try again
									</button>
								) : undefined
							}
						>
							{error}
						</Banner>
					)}
					<div className="paper-frame">
						<div className="paper">
							{titles.map((title, index) => {
								const titleId = `section-${index + 1}-heading`;
								const text = sections[index];
								return (
									<section key={title} aria-labelledby={titleId}>
										<div className="paper-title">
											<h3 id={titleId}>{title}</h3>
											<button
												className="tertiary"
												type="button"
												disabled={busy || stale}
												onClick={() => returnToEditor(index)}
											>
												Edit {title}
											</button>
										</div>
										{text.trim() ? (
											<p className="authored">{text}</p>
										) : (
											<p className="muted">
												{index === 0
													? "No text entered."
													: "Blank. Not included on the PDF."}
											</p>
										)}
									</section>
								);
							})}
						</div>
					</div>
					{!stale && (
						<div className="actions review-actions">
							<button
								type="button"
								disabled={busy}
								onClick={() => returnToEditor()}
							>
								Back to editing
							</button>
							<div className="action-progress">
								<button
									className="primary"
									type="button"
									disabled={busy}
									onClick={exportPdf}
								>
									Create PDF
								</button>
								{busy && <Progress>Creating PDF...</Progress>}
							</div>
						</div>
					)}
				</main>
			</>
		);
	}

	return (
		<>
			<Header />
			<main className="page editor">
				<div className="editor-main" ref={editorMain}>
					<div className="editor-heading">
						<h2 className="screen-title">Prepare for your appointment</h2>
						<a href="/">Start</a>
					</div>
					<div className="screen-top">
						<p className="metadata">Draft ID: {saved.id}</p>
						{saveStatus}
					</div>
					<div className="section-cards">
						{titles.map((title, index) => {
							const fieldId = `section-${index + 1}`;
							const text = sections[index];
							const required = index === 0;
							const count = [...text].length;
							const cap = caps[index];
							const over = count - cap;
							const fieldIssues = issues.filter(
								(issue) =>
									belongsToSection(issue, title) &&
									!issue.startsWith(`${title}: over by `),
							);
							const countId = `${fieldId}-count`;
							const issuesId = `${fieldId}-issues`;
							const overId = `${fieldId}-over`;
							const missing =
								required && fieldIssues.includes(`${title} is required.`);
							const state = missing
								? "error"
								: over > 0 || fieldIssues.length
									? "warning"
									: undefined;
							return (
								<div
									key={title}
									className={`card section-card${state ? ` section-${state}` : ""}`}
								>
									<div className="section-title">
										<span className="section-number" aria-hidden="true">
											{index + 1}
										</span>
										<label htmlFor={fieldId}>
											{title}
											{required && " (required)"}
										</label>
									</div>
									<textarea
										ref={(node) => {
											fields.current[index] = node;
										}}
										id={fieldId}
										value={text}
										required={required}
										rows={6}
										aria-invalid={missing || undefined}
										aria-describedby={[
											over > 0 && overId,
											fieldIssues.length > 0 && issuesId,
											countId,
										]
											.filter(Boolean)
											.join(" ")}
										onChange={(event) => edit(index, event.target.value)}
									/>
									<div className="section-footer">
										<div>
											{over > 0 && (
												<p
													className="field-message tone-text-warning"
													id={overId}
												>
													<Icon name="warning" />
													<span>
														Over by {over} character{over === 1 ? "" : "s"}.
													</span>
												</p>
											)}
											{fieldIssues.length > 0 && (
												<ul className="field-issues" id={issuesId}>
													{fieldIssues.map((issue) => (
														<li
															className={`field-message tone-text-${issue === `${title} is required.` ? "error" : "warning"}`}
															key={issue}
														>
															<Icon
																name={
																	issue === `${title} is required.`
																		? "alert"
																		: "warning"
																}
															/>
															<span>{issue}</span>
														</li>
													))}
												</ul>
											)}
										</div>
										<p className="counter muted" id={countId}>
											{count} / {cap} characters
										</p>
									</div>
								</div>
							);
						})}
					</div>
					{error && (
						<Banner tone="error" role="alert">
							<p>{error}</p>
							<button
								className="tertiary"
								type="button"
								disabled={busy}
								onClick={() => void save(false)}
							>
								Try again
							</button>
						</Banner>
					)}
					<div className="actions">
						<div className="action-progress">
							<button
								type="button"
								disabled={busy}
								onClick={() => void save(false)}
							>
								Save
							</button>
							{busy && !savingFromPanel && <Progress>Saving...</Progress>}
						</div>
						<button
							type="button"
							disabled={busy}
							onClick={() => void save(true)}
						>
							Review
						</button>
					</div>
				</div>
				<aside
					ref={pdfPanel}
					className="card pdf-panel"
					aria-labelledby="pdf-panel-heading"
				>
					<h2 id="pdf-panel-heading">Your printed page</h2>
					<div className="pdf-panel-details">
						<div
							id="pdf-panel-fit"
							className={
								fit && !fit.fits ? "pdf-fit-warning tone-warning" : undefined
							}
							role="status"
						>
							<p className="muted">Page fit:</p>
							<p className={`pdf-fit-label${fit?.fits ? " tone-success" : ""}`}>
								<Icon
									name={
										fit
											? fit.fits
												? "check"
												: "warning"
											: fitState === "unchecked"
												? "info"
												: "spinner"
									}
								/>
								{fitStatus}
							</p>
							{fitMessages}
						</div>
						{checkAgain}
						<p id="pdf-panel-helper" className="muted">
							{pdfHelper}
						</p>
					</div>
					<div className="pdf-panel-action">
						<button
							className={fit?.fits ? "primary" : undefined}
							type="button"
							aria-describedby="pdf-panel-fit pdf-panel-helper"
							onClick={() => void save(true, true)}
						>
							Create PDF
						</button>
						{busy && savingFromPanel && <Progress>Saving...</Progress>}
					</div>
				</aside>
			</main>
		</>
	);
}
