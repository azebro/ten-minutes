import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../../src/client/App.js";

// jsdom 31 has no HTMLDialogElement.showModal; the acceptance tests cover the
// native modal behaviour, so emulate the open state here.
const dialogPrototype = HTMLDialogElement.prototype;
if (typeof dialogPrototype.showModal !== "function") {
	Object.defineProperty(dialogPrototype, "showModal", {
		writable: true,
		value(this: HTMLDialogElement) {
			this.setAttribute("open", "");
		},
	});
}

afterEach(() => {
	cleanup();
	window.history.replaceState(null, "", "/");
	vi.unstubAllGlobals();
});

const id = "e4783616-57e8-449f-9c1e-e13498cdc625";
const path = `/appointments/${id}`;
const textbox = () =>
	screen.getByRole("textbox", { name: /My main concern today/ });
const click = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));
const fitting = { fits: true, issues: [] };
const response = (text: string, revision = 1) =>
	Response.json({
		id,
		revision,
		sections: [text, "", "", "", "", ""],
		fit: text.trim()
			? fitting
			: { fits: false, issues: ["My main concern today is required."] },
	});

it.each([false, true])(
	"keeps editor Create PDF available during save and opens Review only on success (%s)",
	async (saved) => {
		history.replaceState(null, "", path);
		const pendingSave = Promise.withResolvers<Response>();
		const fit = {
			fits: false,
			issues: ["My main concern today: does not fit (7 of 6 lines)."],
		};
		const fetchDraft = vi.fn(async (url: string, req?: RequestInit) => {
			if (!req) return response("Original");
			if (url === "/api/fit") return Response.json({ clientSeq: 1, fit });
			if (req.method === "PUT") return pendingSave.promise;
			throw new Error(`Unexpected request: ${req.method} ${url}`);
		});
		vi.stubGlobal("fetch", fetchDraft);
		render(<App />);
		const field = await screen.findByRole("textbox", {
			name: /My main concern today/,
		});
		const text = Array(7).fill("Example line").join("\n");
		fireEvent.change(field, { target: { value: text } });
		const panel = within(
			screen.getByRole("complementary", { name: "Your printed page" }),
		);
		await panel.findByText("Does not fit");
		const action = panel.getByRole<HTMLButtonElement>("button", {
			name: "Create PDF",
			description: /Does not fit.*7 of 6 lines.*opens Review/,
		});
		fireEvent.click(action);
		expect(panel.getByRole("button", { name: "Create PDF" })).toBe(action);
		expect(action.disabled).toBe(false);
		fireEvent.click(action);
		const writes = fetchDraft.mock.calls.filter(
			([, req]) => req?.method === "PUT",
		);
		expect(writes).toHaveLength(1);
		const { clientSeq, sections } = JSON.parse(String(writes[0][1]?.body));
		expect(sections[0]).toBe(text);
		pendingSave.resolve(
			saved
				? Response.json({ revision: 2, clientSeq, fit })
				: new Response(null, { status: 500 }),
		);
		if (saved) {
			await screen.findByRole("heading", { name: "Review appointment notes" });
			expect(screen.queryByRole("complementary")).toBeNull();
		} else {
			expect((await screen.findByRole("alert")).textContent).toMatch(
				/Not saved/,
			);
			expect(field).toHaveProperty("value", text);
			expect(action.disabled).toBe(false);
		}
		expect(fetchDraft.mock.calls.some(([url]) => url.endsWith("/pdf"))).toBe(
			false,
		);
	},
);

it("names the start-page welcome card as a landmark region", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => Response.json([])),
	);
	render(<App />);
	const region = screen.getByRole("region", {
		name: "Appointment preparation",
	});
	expect(region.className).toContain("welcome");
});

it("welcomes patients without the template scaffold", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => Response.json([])),
	);
	render(<App />);
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
		"Ten Minutes",
	);
	expect(screen.getAllByRole("heading")[1].textContent).toBe(
		"Get ready for your GP appointment",
	);
	expect(screen.queryByText(/Golden Web|Count:/)).toBeNull();
	await screen.findByText("No saved appointments yet.");
});

it("lists a draft and opens its new copy, leaving the list available after a refused copy", async () => {
	const copyId = "14584347-6548-4c44-86ee-00f9e251a43e";
	const copied = await response("Saved concern", 0).json();
	const fetchDraft = vi
		.fn()
		.mockResolvedValueOnce(
			Response.json([{ id, createdAt: "2026-12-10T12:00:00.000Z" }]),
		)
		.mockResolvedValueOnce(Response.json({}, { status: 429 }))
		.mockResolvedValueOnce(Response.json({ ...copied, id: copyId }));
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	await screen.findByText("Created 10 Dec 2026");
	expect(screen.getByRole("link", { name: "Open" }).getAttribute("href")).toBe(
		path,
	);
	click("Copy appointment");
	const refusal = await screen.findByRole("alert");
	expect(refusal.textContent).toMatch(/Draft limit reached/);
	expect(refusal.closest("li")).toBe(
		screen.getByRole("button", { name: "Copy appointment" }).closest("li"),
	);
	expect(location.pathname).toBe("/");
	click("Copy appointment");
	expect(
		await screen.findByRole("textbox", { name: /My main concern today/ }),
	).toHaveProperty("value", "Saved concern");
	expect(location.pathname).toBe(`/appointments/${copyId}`);
	expect(fetchDraft).toHaveBeenLastCalledWith(`/api${path}/copy`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "{}",
	});
});

it("distinguishes a failed list from an empty list and lets the user retry", async () => {
	vi.stubGlobal(
		"fetch",
		vi
			.fn()
			.mockResolvedValueOnce(Response.json({}, { status: 500 }))
			.mockResolvedValueOnce(Response.json([])),
	);
	render(<App />);
	await screen.findByText("The list could not be loaded.");
	expect(screen.queryByText("No saved appointments yet.")).toBeNull();
	click("Try again");
	await screen.findByText("No saved appointments yet.");
});

it("reviews the committed concern without losing authored whitespace", async () => {
	const fetchDraft = vi.fn(async (url: string, request?: RequestInit) => {
		if (!request && url === "/api/appointments") return Response.json([]);
		const payload = request?.body ? JSON.parse(String(request.body)) : {};
		if (request?.method === "PUT" || url === "/api/fit") {
			return Response.json({
				revision: 1,
				clientSeq: payload.clientSeq,
				fit: fitting,
			});
		}
		return response("", 0);
	});
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	fireEvent.click(screen.getByRole("button", { name: "New appointment" }));
	const field = await screen.findByRole("textbox", {
		name: /My main concern today/,
	});
	fireEvent.change(field, { target: { value: "  first\nsecond  " } });
	fireEvent.click(screen.getByRole("button", { name: "Review" }));
	await screen.findByRole("button", { name: "Edit My main concern today" });
	const save = fetchDraft.mock.calls.find(
		([, request]) => request?.method === "PUT",
	);
	expect(JSON.parse(String(save?.[1]?.body)).sections).toEqual([
		"  first\nsecond  ",
		"",
		"",
		"",
		"",
		"",
	]);
	fireEvent.click(
		screen.getByRole("button", { name: "Edit My main concern today" }),
	);
	expect(
		screen.getByRole("textbox", { name: /My main concern today/ }),
	).toHaveProperty("value", "  first\nsecond  ");
});

it("associates the missing required concern with its field, not optional fields", async () => {
	history.replaceState(null, "", path);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => response("")),
	);
	render(<App />);
	await screen.findByRole("textbox", {
		name: "My main concern today (required)",
		description: /My main concern today is required\./,
	});
	expect(
		screen.getAllByRole("textbox", {
			description: /My main concern today is required\./,
		}),
	).toHaveLength(1);
});

it("edits and reviews all six sections in catalogue order", async () => {
	history.replaceState(null, "", path);
	const savedText = ["First", "", "", "", "Questions", ""];
	const lastTitle = "What I'd like to leave with";
	const lastText = "  A\nB\nC\nD\nE  ";
	const blocked = {
		fits: false,
		issues: [`${lastTitle}: does not fit (5 of 4 lines).`],
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, request?: RequestInit) => {
			if (!request)
				return Response.json({
					id,
					revision: 1,
					sections: savedText,
					fit: fitting,
				});
			const { sections, clientSeq } = JSON.parse(String(request.body));
			expect(url).toBe(request.method === "PUT" ? `/api${path}` : "/api/fit");
			expect(sections).toEqual(savedText.with(5, lastText));
			return Response.json({ revision: 2, clientSeq, fit: blocked });
		}),
	);
	render(<App />);
	await screen.findByRole("textbox", {
		name: "My main concern today (required)",
	});
	const fields = [
		"My main concern today (required)",
		"What's happening and since when",
		"What I've already tried",
		"Current medications",
		"Questions I want to ask",
		lastTitle,
	].map((name) => screen.getByRole("textbox", { name }));
	expect(screen.getAllByRole("textbox")).toEqual(fields);
	expect(fields[0]).toHaveProperty("required", true);
	expect(
		fields.slice(1).every((field) => !field.hasAttribute("required")),
	).toBe(true);
	fireEvent.change(fields[5], { target: { value: lastText } });
	await screen.findByText("Does not fit");
	expect(
		screen.getByRole("textbox", {
			name: lastTitle,
			description: /does not fit \(5 of 4 lines\)/,
		}),
	).toBe(fields[5]);
	expect(
		screen.queryByRole("textbox", {
			name: "Current medications",
			description: /does not fit/,
		}),
	).toBeNull();
	click("Review");
	await screen.findByRole("button", { name: `Edit ${lastTitle}` });
	expect(screen.getAllByText("Blank. Not included on the PDF.")).toHaveLength(
		3,
	);
	click(`Edit ${lastTitle}`);
	const reopened = screen.getByRole("textbox", { name: lastTitle });
	expect(reopened).toHaveProperty("value", lastText);
	expect(document.activeElement).toBe(reopened);
});

it("opens saved drafts by ID and surfaces a missing draft", async () => {
	const get = vi.fn(async (url: string) =>
		url === "/api/appointments"
			? Response.json([])
			: Response.json({}, { status: 404 }),
	);
	vi.stubGlobal("fetch", get);
	render(<App />);
	click("Open a saved draft");
	expect(
		screen.getByRole("textbox", {
			name: "Draft ID",
			description: "Enter a valid draft ID.",
		}),
	).toBe(screen.getByLabelText("Draft ID"));
	fireEvent.change(screen.getByLabelText("Draft ID"), {
		target: { value: id },
	});
	click("Open a saved draft");
	expect((await screen.findByRole("alert")).textContent).toMatch(
		/Appointment not found/,
	);
	expect(get).toHaveBeenCalledWith(`/api${path}`);
});

it("keeps every note when the delete confirmation is cancelled or escaped", async () => {
	const otherId = "14584347-6548-4c44-86ee-00f9e251a43e";
	const fetchList = vi.fn(async (_url: string, _init?: RequestInit) =>
		Response.json([
			{ id, createdAt: "2026-12-10T12:00:00.000Z" },
			{ id: otherId, createdAt: "2026-12-11T12:00:00.000Z" },
		]),
	);
	vi.stubGlobal("fetch", fetchList);
	render(<App />);
	await screen.findByText("Created 10 Dec 2026");
	expect(screen.queryByRole("dialog")).toBeNull();

	for (const dismiss of ["Cancel", "Escape"]) {
		const trigger = screen.getAllByRole("button", { name: "Delete" })[0];
		fireEvent.click(trigger);
		const dialog = await screen.findByRole("dialog", { name: /delete/i });
		expect(dialog.textContent).toMatch(/Created 10 Dec 2026/);
		expect(dialog.textContent).not.toMatch(/11 Dec 2026/);
		expect(dialog.textContent).toMatch(/deleted permanently/i);
		expect(dialog.textContent).toMatch(/copies made from it are not affected/i);
		expect(dialog.textContent).toMatch(
			/Downloaded PDFs and older backups may still hold a copy\./,
		);
		const cancel = screen.getByRole("button", { name: "Cancel" });
		expect(document.activeElement).toBe(cancel);
		if (dismiss === "Cancel") fireEvent.click(cancel);
		else fireEvent.keyDown(dialog, { key: "Escape" });
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(document.activeElement).toBe(trigger);
	}
	expect(
		fetchList.mock.calls.filter(([, init]) => init?.method === "DELETE"),
	).toEqual([]);
	expect(screen.getByText("Created 11 Dec 2026")).toBeDefined();
});

it("removes only the confirmed note after an explicit delete", async () => {
	const otherId = "14584347-6548-4c44-86ee-00f9e251a43e";
	const neighbour = { id: otherId, createdAt: "2026-12-11T12:00:00.000Z" };
	let loads = 0;
	const fetchMock = vi.fn(async (url: string, request?: RequestInit) => {
		if (request?.method === "DELETE")
			return new Response(null, { status: 204 });
		expect(url).toBe("/api/appointments");
		return Response.json(
			++loads === 1
				? [{ id, createdAt: "2026-12-10T12:00:00.000Z" }, neighbour]
				: [neighbour],
		);
	});
	vi.stubGlobal("fetch", fetchMock);
	render(<App />);
	await screen.findByText("Created 10 Dec 2026");
	fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
	fireEvent.click(
		await screen.findByRole("button", { name: "Delete permanently" }),
	);
	const message = await screen.findByText(
		"The appointment was deleted permanently.",
	);
	expect(message.getAttribute("role")).toBe("status");
	expect(fetchMock).toHaveBeenCalledWith(`/api/appointments/${id}`, {
		method: "DELETE",
		headers: { "Content-Type": "application/json" },
		body: "{}",
	});
	expect(screen.queryByRole("dialog")).toBeNull();
	await screen.findByText("Created 11 Dec 2026");
	expect(screen.queryByText("Created 10 Dec 2026")).toBeNull();
});

it("keeps the confirmation open and reports a refused delete", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (_url: string, request?: RequestInit) =>
			request?.method === "DELETE"
				? Response.json(
						{ error: "Draft limit reached. Try again later." },
						{ status: 429 },
					)
				: Response.json([{ id, createdAt: "2026-12-10T12:00:00.000Z" }]),
		),
	);
	render(<App />);
	await screen.findByText("Created 10 Dec 2026");
	fireEvent.click(screen.getByRole("button", { name: "Delete" }));
	const confirm = await screen.findByRole("button", {
		name: "Delete permanently",
	});
	fireEvent.click(confirm);
	expect((await screen.findByRole("alert")).textContent).toMatch(
		/limit reached/i,
	);
	expect(screen.getByRole("button", { name: "Delete permanently" })).toBe(
		confirm,
	);
});

it("opens the delete confirmation as a native modal dialog focused on Cancel", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json([{ id, createdAt: "2026-12-10T12:00:00.000Z" }]),
		),
	);
	render(<App />);
	fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
	const dialog = await screen.findByRole("dialog", {
		name: "Delete appointment",
	});
	expect(dialog.tagName).toBe("DIALOG");
	expect((dialog as HTMLDialogElement).open).toBe(true);
	expect(document.activeElement).toBe(
		screen.getByRole("button", { name: "Cancel" }),
	);
});

it("keeps focus inside while a deletion is in flight and focuses the heading once the list empties", async () => {
	const pending = Promise.withResolvers<Response>();
	const fetchList = vi.fn(async (_url: string, request?: RequestInit) =>
		request?.method === "DELETE"
			? pending.promise
			: Response.json([{ id, createdAt: "2026-12-10T12:00:00.000Z" }]),
	);
	vi.stubGlobal("fetch", fetchList);
	render(<App />);
	fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
	const dialog = await screen.findByRole("dialog");
	const cancel = screen.getByRole("button", { name: "Cancel" });
	const confirm = screen.getByRole("button", { name: "Delete permanently" });
	confirm.focus();
	fireEvent.click(confirm);
	fireEvent.keyDown(confirm, { key: "Tab" });
	expect(document.activeElement).toBe(cancel);
	fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
	expect(document.activeElement).toBe(confirm);
	fireEvent.click(cancel);
	fireEvent.click(confirm);
	expect(
		fetchList.mock.calls.filter(([, request]) => request?.method === "DELETE"),
	).toHaveLength(1);
	fireEvent.keyDown(dialog, { key: "Escape" });
	expect(screen.getByRole("dialog")).toBe(dialog);
	pending.resolve(new Response(null, { status: 204 }));
	const confirmation = await screen.findByText(
		"The appointment was deleted permanently.",
	);
	expect(screen.getByRole("status")).toBe(confirmation);
	expect(screen.getByText("No saved appointments yet.")).toBeDefined();
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(document.activeElement).toBe(
		screen.getByRole("heading", { name: "Saved appointments" }),
	);
});

it.each([0, 1])(
	"focuses the surviving row's Open link after deleting row %i",
	async (index) => {
		const otherId = "14584347-6548-4c44-86ee-00f9e251a43e";
		vi.stubGlobal(
			"fetch",
			vi.fn(async (_url: string, request?: RequestInit) =>
				request?.method === "DELETE"
					? new Response(null, { status: 204 })
					: Response.json([
							{ id, createdAt: "2026-12-10T12:00:00.000Z" },
							{ id: otherId, createdAt: "2026-12-11T12:00:00.000Z" },
						]),
			),
		);
		render(<App />);
		const openLinks = await screen.findAllByRole("link", { name: "Open" });
		expect(openLinks).toHaveLength(2);
		fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[index]);
		fireEvent.click(
			await screen.findByRole("button", { name: "Delete permanently" }),
		);
		expect(
			await screen.findByText("The appointment was deleted permanently."),
		).toBeDefined();
		expect(document.activeElement).toBe(openLinks[1 - index]);
	},
);

it("titles the start page", async () => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => Response.json([])),
	);
	render(<App />);
	await screen.findByText("No saved appointments yet.");
	expect(document.title).toBe("Ten Minutes: prepare for your GP appointment");
});

it("titles the editor and Review screens distinctly", async () => {
	history.replaceState(null, "", path);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => response("Saved")),
	);
	render(<App />);
	await screen.findByRole("textbox", { name: /My main concern today/ });
	expect(document.title).toBe("Your notes - Ten Minutes");
	click("Review");
	expect(
		await screen.findByRole("heading", { name: "Review appointment notes" }),
	).toBeDefined();
	expect(document.title).toBe("Review your page - Ten Minutes");
	click("Back to editing");
	expect(document.title).toBe("Your notes - Ten Minutes");
});

it("blocks blank and oversized content without replacing the editor buffer", async () => {
	history.replaceState(null, "", path);
	const get = vi.fn(async () => response(""));
	vi.stubGlobal("fetch", get);
	render(<App />);
	await screen.findByRole("textbox", { name: /My main concern today/ });
	click("Review");
	click("Create PDF");
	expect(screen.getByRole("alert").textContent).toMatch(
		/My main concern today is required/,
	);
	click("Edit My main concern today");
	const oversized = "é".repeat(4097);
	fireEvent.change(textbox(), { target: { value: oversized } });
	click("Save");
	expect(screen.getByRole("alert").textContent).toMatch(/Not saved.*Shorten/);
	expect(textbox()).toHaveProperty("value", oversized);
	expect(get).toHaveBeenCalledTimes(1);
});

it("ignores a late fit reply and retains text when a save is refused", async () => {
	history.replaceState(null, "", path);
	const delayed = Promise.withResolvers<Response>();
	const fetchDraft = vi.fn(async (url: string, request?: RequestInit) => {
		if (url === `/api${path}` && !request) return response("Stored");
		if (request?.method === "PUT") return Response.json({}, { status: 429 });
		const { clientSeq } = JSON.parse(String(request?.body));
		if (clientSeq === 1) return delayed.promise;
		return Response.json({
			clientSeq,
			fit: { fits: false, issues: ["Too many lines."] },
		});
	});
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	await screen.findByRole("textbox", { name: /My main concern today/ });
	fireEvent.change(textbox(), { target: { value: "Old edit" } });
	fireEvent.change(textbox(), { target: { value: "Current edit" } });
	await screen.findByText("Does not fit");
	await act(async () =>
		delayed.resolve(Response.json({ clientSeq: 1, fit: fitting })),
	);
	expect(screen.queryByText("Fits on one page")).toBeNull();
	click("Save");
	expect((await screen.findByRole("alert")).textContent).toMatch(/Not saved/);
	expect(textbox()).toHaveProperty("value", "Current edit");
});

it.each([false, true])(
	"keeps fit for the current optional edit after a save attempt (saved: %s)",
	async (saved) => {
		history.replaceState(null, "", path);
		const delayedFit = Promise.withResolvers<Response>();
		const title = "What I'd like to leave with";
		const text = "A\nB\nC\nD\nE";
		const issue = `${title}: does not fit (5 of 4 lines).`;
		const blocked = { fits: false, issues: [issue] };
		const fetchDraft = vi.fn(async (url: string, request?: RequestInit) => {
			if (url === "/api/fit") return delayedFit.promise;
			if (request?.method === "PUT") {
				const { clientSeq } = JSON.parse(String(request.body));
				return saved
					? Response.json({ revision: 2, clientSeq, fit: blocked })
					: Response.json({}, { status: 429 });
			}
			return response("Original");
		});
		vi.stubGlobal("fetch", fetchDraft);
		render(<App />);
		const field = await screen.findByRole("textbox", { name: title });
		fireEvent.change(field, { target: { value: text } });
		click("Save");
		await (saved
			? screen.findByText(/^Saved at /)
			: screen.findByRole("alert"));

		// Only the successful save supplies a newer, revision-bound decision.
		await act(async () =>
			delayedFit.resolve(
				Response.json({ clientSeq: 1, fit: saved ? fitting : blocked }),
			),
		);
		expect(screen.getByText("Does not fit")).toBeDefined();
		expect(
			screen.getByRole("textbox", { name: title, description: /5 of 4/ }),
		).toHaveProperty("value", text);
		if (!saved)
			expect(screen.getByRole("alert").textContent).toMatch(/Not saved/);
	},
);

it("retries a failed fit check for the current optional edit after a rejected save", async () => {
	history.replaceState(null, "", path);
	const delayedFit = Promise.withResolvers<Response>();
	const title = "Current medications";
	const text = "  Keep this note.  ";
	const fetchDraft = vi.fn(async (url: string, request?: RequestInit) => {
		if (!request) return response("Original");
		if (request.method === "PUT") return Response.json({}, { status: 429 });
		expect(url).toBe("/api/fit");
		const { clientSeq, sections } = JSON.parse(String(request.body));
		expect(sections).toEqual(["Original", "", "", text, "", ""]);
		return clientSeq === 1
			? delayedFit.promise
			: Response.json({ clientSeq, fit: fitting });
	});
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	const field = await screen.findByRole("textbox", { name: title });
	fireEvent.change(field, { target: { value: text } });
	click("Save");
	await screen.findByRole("alert");

	await act(async () =>
		delayedFit.resolve(new Response(null, { status: 503 })),
	);
	expect(screen.getByText("Fit not checked")).toBeDefined();
	expect(screen.queryByText("Checking fit...")).toBeNull();
	click("Check again");
	await screen.findByText("Fits on one page");
	expect(field).toHaveProperty("value", text);
	expect(screen.getByRole("alert").textContent).toMatch(/Not saved/);
	expect(
		fetchDraft.mock.calls.filter(([, req]) => req?.method === "PUT"),
	).toHaveLength(1);
});

it("requires another review after a second session replaces the revision", async () => {
	history.replaceState(null, "", path);
	const fetchDraft = vi
		.fn()
		.mockResolvedValueOnce(response("Original"))
		.mockResolvedValueOnce(
			Response.json({ error: "This review is out of date." }, { status: 409 }),
		)
		.mockResolvedValueOnce(response("Replacement", 2))
		.mockResolvedValueOnce(Response.json({}, { status: 500 }));
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	await screen.findByRole("textbox", { name: /My main concern today/ });
	click("Review");
	click("Create PDF");
	const stale = await screen.findByRole("alert");
	expect(stale.textContent).toBe("This review is out of date.");
	const recovery = screen.getByRole("button", { name: "Review again" });
	expect(stale.closest(".tone-info")).toBe(recovery.closest(".banner"));
	expect(document.activeElement).not.toBe(recovery);
	expect(screen.queryByRole("button", { name: "Create PDF" })).toBeNull();
	expect(screen.queryByText("Does not fit")).toBeNull();
	click("Review again");
	await screen.findByText("Replacement");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(document.activeElement).toBe(
		screen.getByRole("heading", { name: "Review appointment notes" }),
	);
	click("Create PDF");
	expect((await screen.findByRole("alert")).textContent).toMatch(
		/could not be created/,
	);
	for (const [call, revision] of [
		[1, 1],
		[3, 2],
	]) {
		expect(JSON.parse(fetchDraft.mock.calls[call][1].body)).toEqual({
			revision,
		});
	}
});

it("updates review fit when export rejects an optional section", async () => {
	history.replaceState(null, "", path);
	const title = "What I'd like to leave with";
	const text = "A\nB\nC\nD\nE";
	const issue = `${title}: does not fit (5 of 4 lines).`;
	const fetchDraft = vi
		.fn()
		.mockResolvedValueOnce(
			Response.json({
				id,
				revision: 1,
				sections: ["Concern", "", "", "", "", text],
				fit: fitting,
			}),
		)
		.mockResolvedValueOnce(Response.json({ error: issue }, { status: 422 }));
	vi.stubGlobal("fetch", fetchDraft);
	render(<App />);
	await screen.findByText("Fits on one page");
	click("Review");
	click("Create PDF");

	const refusal = await screen.findByText(issue);
	const warning = screen.getByText("Does not fit").closest('[role="status"]');
	expect(warning?.classList.contains("tone-warning")).toBe(true);
	expect(refusal.closest(".banner")).toBe(warning);
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByText("Fits on one page")).toBeNull();
	expect(screen.queryByRole("button", { name: "Review again" })).toBeNull();
	const createPdf = screen.getByRole("button", { name: "Create PDF" });
	createPdf.focus();
	fireEvent.click(createPdf);
	expect(fetchDraft).toHaveBeenCalledTimes(2);
	expect(document.activeElement).toBe(createPdf);
	click(`Edit ${title}`);
	expect(screen.getByRole("textbox", { name: title })).toHaveProperty(
		"value",
		text,
	);
});
