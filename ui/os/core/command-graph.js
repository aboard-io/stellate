// MADE by tools/atlas-vendor.mjs from ui/lib/command-graph (Zoom Atlas, MIT). Do not change it here.
window.S88CommandGraph = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// ui/lib/command-graph/faults.js
	/** @typedef {import('./index.js').Fault} Fault */
	/** @param {string} code @param {string} at @param {string} found @param {string} wanted @param {string} repair
	* @param {unknown} [cause] @returns {Fault} */
	const fault = (code, at, found, wanted, repair, cause) => ({
		code,
		at,
		found,
		wanted,
		repair,
		...cause === void 0 ? {} : { cause }
	});
	/** One fault as text, for a person or a log @param {Fault} f */
	const words$1 = (f) => `${f.code}  ${f.at}  ${f.found}\n  Wanted: ${f.wanted}\n  Write:  ${f.repair}`;
	var FaultError = class extends Error {
		/** @param {readonly Fault[]} faults */
		constructor(faults) {
			super(faults.map(words$1).join("\n"));
			/** @override @type {string} */ this.name = "FaultError";
			/** @readonly @type {readonly Fault[]} */ this.faults = faults;
		}
	};
	/** the name that was probably meant, or '' @param {string} name @param {Iterable<string, unknown, unknown>} names */
	function near(name, names) {
		let best = "", least = Math.max(2, Math.floor(name.length / 3)) + 1;
		for (const n of names) {
			const d = steps(name.toLowerCase(), n.toLowerCase());
			if (d < least) {
				best = n;
				least = d;
			}
		}
		return best;
	}
	/** how many letters must change to make one word of the other @param {string} a @param {string} b */
	function steps(a, b) {
		let row = [...Array(b.length + 1).keys()];
		for (let i = 1; i <= a.length; ++i) {
			let left = i;
			row = row.map((up, j) => left = j ? Math.min(
				up + 1,
				left + 1,
				/** @type {number} */
				row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
			) : i);
		}
		return row.at(-1);
	}
	/** what somebody threw, in words @param {unknown} e */
	const told = (e) => e instanceof Error ? e.message || e.name : String(e);
	// ui/lib/command-graph/json.js
	/** @typedef {import('./index.js').Schema} Schema */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').JsonObject} JsonObject */
	/** what has been through here, and is shared from then on @type {WeakSet<object>} */ const known = /* @__PURE__ */ new WeakSet();
	/** an object with names, and no list @param {unknown} v @returns {v is { readonly [key: string]: unknown }} */
	const named = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
	/** @param {object} v @returns {object | null} */
	const above = (v) => Object.getPrototypeOf(v);
	/** A frozen copy, which shares what is known already. It throws a sentence when something in it is not plain
	* @param {unknown} v @param {string} [at] @param {object[]} [up] @returns {Json} */
	function plain(v, at = "it", up = []) {
		if (v === null || typeof v === "string" || typeof v === "boolean") return v;
		if (typeof v === "number") {
			if (Number.isFinite(v)) return v;
			throw Error(`${at} is ${v}. Give a number that JSON has`);
		}
		if (typeof v !== "object") throw Error(`${at} is ${what(v)}. Give plain JSON: text, numbers, true, false, null, lists and objects`);
		if (known.has(v)) return v;
		if (up.includes(v)) throw Error(`${at} has itself in it. Give a tree, with ids in place of the way back`);
		const way = [...up, v];
		/** @type {Json[] | JsonObject} */ let out;
		if (!named(v)) out = Array.from(v, (q, i) => plain(q === void 0 ? null : q, `${at}[${i}]`, way));
		else {
			const p = above(v);
			if (p !== null && Object.getPrototypeOf(p) !== null) throw Error(`${at} is a ${v.constructor?.name || "made thing"}. Give a plain object with what is in it`);
			out = {};
			for (const k of Object.keys(v)) {
				if (v[k] === void 0) continue;
				Object.defineProperty(out, k, {
					value: plain(v[k], `${at}.${k}`, way),
					enumerable: true
				});
			}
		}
		Object.freeze(out);
		known.add(out);
		return out;
	}
	/** (Array.isArray alone makes a list of `any`) @param {unknown} v @returns {v is readonly unknown[]} */
	const list = (v) => Array.isArray(v);
	/** the same, whatever the order of the names @param {unknown} a @param {unknown} b @returns {boolean} */
	function same(a, b) {
		if (Object.is(a, b)) return true;
		if (list(a)) return list(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
		if (!named(a) || !named(b)) return false;
		const k = Object.keys(a);
		return k.length === Object.keys(b).length && k.every((q) => Object.hasOwn(b, q) && same(a[q], b[q]));
	}
	/** @param {unknown} v */
	const what = (v) => v === null ? "null" : Array.isArray(v) ? "a list" : v === void 0 ? "nothing" : typeof v === "string" ? `the text ${JSON.stringify(v.length > 40 ? v.slice(0, 40) + "…" : v)}` : typeof v === "object" ? "an object" : typeof v === "function" ? "a function" : String(v);
	const KINDS$1 = {
		object: "an object",
		array: "a list",
		string: "text",
		number: "a number",
		integer: "a whole number",
		boolean: "true or false",
		null: "null"
	};
	/** @param {Schema} s */
	const kind = (s) => s.enum ? "one of " + s.enum.map((v) => JSON.stringify(v)).join(", ") : s.type ? KINDS$1[s.type] : "something";
	/** What is wrong with a value, as a sentence that says what to give, or ''.
	* @param {Schema | undefined} s @param {unknown} v @param {string} [at] @returns {string} */
	function wrong(s, v, at = "") {
		if (!s) return "";
		const me = at ? `"${at}"` : "The input", wants = `${me} is ${what(v)}. Give ${kind(s)}`;
		if (s.enum) return s.enum.some((q) => same(q, v)) ? "" : wants;
		switch (s.type) {
			case void 0: return "";
			case "null": return v === null ? "" : wants;
			case "boolean": return typeof v === "boolean" ? "" : wants;
			case "string":
				if (typeof v !== "string") return wants;
				if (v.length < (s.minLength ?? 0)) return `${me} is too short. Give at least ${letters(s.minLength || 0)}`;
				if (v.length > (s.maxLength ?? 1e400)) return `${me} is ${letters(v.length)} long. Give at most ${s.maxLength}`;
				return "";
			case "number":
			case "integer": {
				if (typeof v !== "number" || !Number.isFinite(v) || s.type === "integer" && !Number.isInteger(v)) return wants;
				const low = s.minimum ?? -1e400, over = s.exclusiveMinimum ?? -1e400, high = s.maximum ?? 1e400;
				if (v >= low && v > over && v <= high) return "";
				const from = over >= low && over > -1e400 ? `over ${over}` : low > -1e400 ? `from ${low}` : "";
				return `${me} is ${v}. Give ${kind(s)} ${[from, high < 1e400 ? `${from ? "to" : "up to"} ${high}` : ""].filter(Boolean).join(" ")}`;
			}
			case "array":
				if (!list(v)) return wants;
				if (v.length < (s.minItems ?? 0)) return `${me} has ${v.length} in it. Give at least ${s.minItems}`;
				if (v.length > (s.maxItems ?? 1e400)) return `${me} has ${v.length} in it. Give at most ${s.maxItems}`;
				for (let i = 0; i < v.length; ++i) {
					const w = wrong(s.items, v[i], `${at || "the list"}[${i}]`);
					if (w) return w;
				}
				return "";
			default: {
				if (!named(v)) return wants;
				const names = Object.keys(s.properties || {}), dot = at ? at + "." : "";
				for (const k of s.required || []) if (v[k] === void 0) return `"${dot}${k}" is missing. Give ${kind(s.properties?.[k] || {})}`;
				for (const k of Object.keys(v)) {
					if (!Object.hasOwn(s.properties || {}, k)) {
						if (s.additionalProperties === true) continue;
						const n = near(k, names);
						return `There is no "${dot}${k}". ` + (n ? `Write "${n}"` : names.length ? `It takes ${names.join(", ")}` : "It takes nothing");
					}
					const w = wrong(s.properties?.[k], v[k], dot + k);
					if (w) return w;
				}
				return "";
			}
		}
	}
	const letters = (n) => n === 1 ? "1 letter" : n + " letters";
	/** what is left out gets its default @param {Schema | undefined} s @param {Json | undefined} v @returns {Json | undefined} */
	function filled(s, v) {
		if (v === void 0) return s?.default;
		if (!s?.properties || !named(v)) return v;
		/** @type {Record<string, Json | undefined>} */ const out = { ...v };
		for (const [k, q] of Object.entries(s.properties)) {
			const n = filled(q, v[k]);
			if (n !== void 0) out[k] = n;
		}
		return out;
	}
	/** Numbers from 0 to 1 that look like chance, and are the same for the same seed (mulberry32) @param {number} seed */
	const chance = (seed) => () => {
		let t = seed = seed + 0x6d2b79f5 | 0;
		t = Math.imul(t ^ t >>> 15, t | 1);
		t ^= t + Math.imul(t ^ t >>> 7, t | 61);
		return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
	};
	/** The least and the most that a number may be, where the schema says. Of whole numbers the least is one that it may be; of others what it must be
	* over is only the edge @param {Schema} s @returns {[least: number | undefined, most: number | undefined]} */
	function range(s) {
		const over = s.exclusiveMinimum, whole = s.type === "integer", l = [s.minimum, over].filter((n) => n !== void 0).map((n) => !whole ? n : n === over ? Math.floor(n) + 1 : Math.ceil(n));
		return [l.length ? Math.max(...l) : void 0, whole && s.maximum !== void 0 ? Math.floor(s.maximum) : s.maximum];
	}
	/** Input that a schema takes, by chance. word: a text for a name
	* @param {Schema | undefined} s @param {() => number} rnd @param {(name: string) => string} [word] @param {string} [name]
	* @returns {Json} */
	function made$1(s, rnd, word = () => "x", name = "") {
		if (!s) return {};
		if (s.enum) return s.enum[Math.floor(rnd() * s.enum.length)] ?? null;
		const count = (a, b) => a + Math.floor(rnd() * (b - a + 1));
		switch (s.type) {
			case "null":
			case void 0: return null;
			case "boolean": return rnd() < .5;
			case "string": return word(name).slice(0, s.maxLength ?? 400).padEnd(s.minLength ?? 0, "x");
			case "array": {
				const n = count(s.minItems ?? 0, Math.min(s.maxItems ?? 4, (s.minItems ?? 0) + 4));
				return Array.from({ length: n }, () => made$1(s.items, rnd, word, name));
			}
			case "number":
			case "integer": {
				const [least, most] = range(s), lo = least ?? Math.min(-1e3, (most ?? 0) - 1e3), hi = most ?? Math.max(1e3, lo + 1e3);
				const x = hi - rnd() * (hi - lo);
				return s.type === "integer" ? Math.min(hi, Math.max(lo, Math.round(x))) : x;
			}
			default: {
				const o = {};
				for (const [k, q] of Object.entries(s.properties || {})) if (s.required?.includes(k) || rnd() < .5) o[k] = made$1(q, rnd, word, k);
				return o;
			}
		}
	}
	/** A deeply frozen copy of plain objects and lists, sharing what is already frozen here. Cycles are kept safely.
	* @template T @param {T} v @returns {T} */
	const frozen = (v) => iced(v, /* @__PURE__ */ new WeakMap());
	/** @param {unknown} v @param {WeakMap<object, unknown>} seen @returns {unknown} */
	function iced(v, seen) {
		if (!v || typeof v !== "object" || known.has(v)) return v;
		if (seen.has(v)) return seen.get(v);
		if (list(v)) {
			/** @type {unknown[]} */ const out = [];
			seen.set(v, out);
			for (let i = 0; i < v.length; ++i) out[i] = iced(v[i], seen);
			Object.freeze(out);
			known.add(out);
			return out;
		}
		const p = above(v);
		if (p !== null && Object.getPrototypeOf(p) !== null) return v;
		const out = {};
		seen.set(v, out);
		for (const [k, q] of Object.entries(v)) Object.defineProperty(out, k, {
			value: iced(q, seen),
			enumerable: true
		});
		Object.freeze(out);
		known.add(out);
		return out;
	}
	// ui/lib/command-graph/map.js
	/** @import { CommandMap, CommandMapOptions, CommandMapSource, Json, JsonObject, MapField, MapItem, MapPlacement, Schema } from './index.js' */
	/** @param {Schema | undefined} s */
	const single = (s) => !!(s && (s.enum || s.type && s.type !== "object"));
	/** A scalar input is one field called value. Lists and nested objects travel intact.
	* @param {Schema | undefined} input @param {JsonObject} bind @returns {MapField[]} */
	function fieldsOf(input, bind) {
		if (!input) return [];
		const one = single(input);
		return Object.entries(one ? { value: input } : input.properties || {}).filter(([name]) => !Object.hasOwn(bind, name)).map(([name, s]) => ({
			name,
			label: s.description || name,
			required: (one || !!input.required?.includes(name)) && s.default === void 0,
			...s.default === void 0 ? {} : { value: s.default },
			...s.enum ? {
				kind: "choice",
				choices: s.enum.map((value) => ({
					value,
					label: typeof value === "string" ? value : JSON.stringify(value)
				}))
			} : s.type === "number" || s.type === "integer" ? {
				kind: "number",
				...s.minimum === void 0 ? {} : { min: s.minimum },
				...s.maximum === void 0 ? {} : { max: s.maximum },
				...s.type === "integer" ? { step: 1 } : {}
			} : { kind: s.type === "string" ? "text" : s.type === "boolean" ? "boolean" : "json" }
		}));
	}
	/** @param {MapField} field @param {Json | undefined} value */
	function issue(field, value) {
		if (value === void 0) return field.required ? "Give " + field.label : "";
		if (field.kind === "json") return "";
		if (field.kind === "choice") return wrong({ enum: (field.choices || []).map((c) => c.value) }, value, field.name);
		if (field.kind === "number") return wrong({
			type: "number",
			...field.min === void 0 ? {} : { minimum: field.min },
			...field.max === void 0 ? {} : { maximum: field.max }
		}, value, field.name);
		return wrong({ type: field.kind === "text" ? "string" : "boolean" }, value, field.name);
	}
	/** Check whether an actor's role(s) may access a command declaring `roles`.
	* Commands without `roles` (or empty `roles`) are unrestricted. Passing no `actor` applies no filter.
	* A wildcard actor `'*'` matches any role.
	* @param {readonly string[] | undefined} roles @param {string | readonly string[] | undefined} actor @returns {boolean} */
	function roleAllowed(roles, actor) {
		if (!roles?.length || actor === void 0) return true;
		const held = typeof actor === "string" ? [actor] : actor;
		if (held.includes("*")) return true;
		return roles.some((r) => held.includes(r));
	}
	/** @param {CommandMapSource} source @param {CommandMapOptions} [options] @returns {CommandMap} */
	function createCommandMap(source, { placements, actor } = {}) {
		/** @param {string} [only] */
		function current(only) {
			const commands = source.registry.commands;
			/** @type {readonly MapPlacement[]} */
			const places = typeof placements === "function" ? placements() : placements ?? (only === void 0 ? [...new Set(Array.from(commands.values(), (e) => e.id))] : commands.get(only)?.id === only ? [only] : []).map((id) => ({
				key: id,
				command: id
			}));
			const seen = /* @__PURE__ */ new Set();
			return places.flatMap((p) => {
				const e = commands.get(p.command);
				if (!e || e.command.touch === "inner") return [];
				if (!p.key || seen.has(p.key)) throw Error("Expected a unique placement key, got " + p.key);
				seen.add(p.key);
				if (!roleAllowed(e.command.roles, actor)) return [];
				if (only !== void 0 && p.key !== only) return [];
				const scalar = single(e.command.input);
				const bind = p.bind || {}, fields = p.fields ?? source.fields?.(e.id, bind) ?? fieldsOf(e.command.input, bind);
				if (new Set(fields.map((f) => f.name)).size !== fields.length || fields.some((f) => Object.hasOwn(bind, f.name))) throw Error("Duplicate or bound field in " + p.key);
				const base = {
					key: p.key,
					command: e.id,
					group: p.group ?? e.owner,
					bind,
					fields,
					label: p.label ?? e.command.label ?? e.command.doc,
					tip: p.tip ?? e.command.doc,
					...e.command.roles?.length ? { roles: [...e.command.roles] } : {},
					...p.meta === void 0 ? {} : { meta: p.meta }
				};
				/** @param {JsonObject} values */
				function check(values) {
					const extra = Object.keys(values).find((k) => !fields.some((f) => f.name === k));
					if (extra !== void 0) return { why: "Cannot set " + extra + " here" };
					const entries = [];
					for (const f of fields) {
						const value = Object.hasOwn(values, f.name) ? values[f.name] : f.value;
						const why = issue(f, value);
						if (why) return { why };
						if (value !== void 0) entries.push([f.name, value]);
					}
					/** @type {JsonObject} */
					const args = {
						...bind,
						...Object.fromEntries(entries)
					};
					const input = scalar ? args["value"] : args;
					const can = source.can(base.command, input);
					return {
						input,
						why: can === true ? "" : can
					};
				}
				return [{
					base,
					check
				}];
			});
		}
		return {
			...source.history && { history: source.history },
			read() {
				return current().map(({ base, check }) => {
					const { why } = check({}), on = source.pressed?.(base.command, base.bind);
					return plain({
						...base,
						enabled: !why,
						why,
						...typeof on === "boolean" ? { pressed: on } : {}
					});
				});
			},
			run(key, values = {}, options) {
				if (typeof key !== "string" || !key) return {
					ok: false,
					why: "Give a placement key"
				};
				const [which] = current(key);
				if (!which) return {
					ok: false,
					why: "No public placement " + key
				};
				if (!named(values)) return {
					ok: false,
					why: "Give fields by name"
				};
				const { input, why } = which.check(values);
				return why ? {
					ok: false,
					why
				} : source.run(which.base.command, input, options);
			},
			subscribe(fn) {
				return source.on?.(() => fn()) ?? source.heard?.(() => fn()) ?? (() => {});
			}
		};
	}
	/** A view shares the map's history and subscriptions. Recheck membership on every
	* invocation so a stale control cannot fire after leaving this view.
	* @param {CommandMap} map @param {readonly string[] | ((item: MapItem) => boolean)} select
	* @returns {CommandMap} */
	function selectCommands(map, select) {
		/** @param {MapItem} item */
		const chosen = (item) => typeof select === "function" ? select(item) : select.includes(item.key);
		return {
			...map.history && { history: map.history },
			read: () => map.read().filter(chosen),
			run(key, values, options) {
				const item = map.read().find((i) => i.key === key);
				if (!item || !chosen(item)) return {
					ok: false,
					why: "Placement is not in this view: " + key
				};
				return map.run(key, values, options);
			},
			subscribe: (fn) => map.subscribe(fn)
		};
	}
	// ui/lib/command-graph/compiler.js
	/** @import { MapViewPlan, MapCompiler, CompiledMap, CommandMapSource, CommandMapOptions, CommandMap, Preview } from './index.js' */
	/** Compile the stable destinations once, and the controls against current evidence
	* on every read or action. A host adapter may supply its own surface factory.
	* @param {CommandMapSource | ((options: CommandMapOptions) => CommandMap)} source
	* @param {MapCompiler} spec
	* @returns {CompiledMap} */
	function compileMap(source, { project, views }) {
		const options = { placements: project };
		const map = typeof source === "function" ? source(options) : createCommandMap(source, options);
		const plan = views ?? [...new Set(map.read().map((i) => i.group))].map((group) => ({
			key: group || "commands",
			label: group || "Commands",
			groups: [group]
		}));
		const keys = /* @__PURE__ */ new Set();
		const viewPlan = plan.map((v) => {
			if (!v.key || keys.has(v.key)) throw Error("Expected a unique view key, got " + v.key);
			keys.add(v.key);
			return Object.freeze({
				...v,
				...v.groups && { groups: Object.freeze([...v.groups]) }
			});
		});
		return {
			viewPlan: Object.freeze(viewPlan),
			...map.history && { history: map.history },
			read: () => map.read(),
			run: (key, values, how) => map.run(key, values, how),
			subscribe: (fn) => map.subscribe(fn)
		};
	}
	/** Run one build at a time, skipping obsolete work on both sides of await.
	* Publication is synchronous. A host can enqueue the result at its next safe
	* boundary. Cancellation invalidates pending work without undoing the last good result.
	* @template Input, Output
	* @param {{build(input: Input): Output | Promise<Output>, publish(output: Output, input: Input): void,
	*   failed(error: unknown, input: Input): void}} hooks
	* @returns {Preview<Input>} */
	function createPreview({ build, publish, failed }) {
		let version = 0;
		let tail = Promise.resolve();
		return {
			request(input) {
				const id = ++version;
				const run = async () => {
					if (id !== version) return;
					try {
						const output = await build(input);
						if (id === version) publish(output, input);
					} catch (error) {
						if (id === version) failed(error, input);
					}
				};
				tail = tail.then(run, run);
				return tail;
			},
			cancel() {
				++version;
			},
			settled: () => tail
		};
	}
	// ui/lib/command-graph/registry.js
	/** @typedef {import('./index.js').AnyCommand} Command */
	/** @typedef {import('./index.js').AnyEffect} Effect */
	/** @typedef {import('./index.js').Fault} Fault */
	/** the library's own plug-in has no name, and so its commands have no prefix
	* @template [K=unknown]
	* @typedef {import('./index.js').AnyPart & { needs?: readonly string[], replaces?: readonly string[], kinds?: Record<string, K> }} Part */
	/** @typedef {import('./index.js').Setting} Setting */
	/** @typedef {import('./index.js').JsonObject} JsonObject */
	/** local: its keys are for when what it shows has the focus. They are in no list of all keys, and in nobody's way.
	* passing: its state is where one is, and not what one has made. To undo gives back what was made, and leaves one where one is
	* @typedef {{ id: string, owner: string, name: string, command: Command, keys: readonly string[] }} Entry */
	const TOUCH = [
		"bar",
		"more",
		"tap",
		"view",
		"inner"
	];
	const COMMAND = [
		"doc",
		"label",
		"pressed",
		"input",
		"keys",
		"touch",
		"replaces",
		"roles",
		"can",
		"does",
		"words",
		"examples",
		"needs",
		"next",
		"spares",
		"goes"
	];
	const EFFECT = [
		"doc",
		"input",
		"does"
	];
	const SETTING = [
		"doc",
		"type",
		"default",
		"choices",
		"least",
		"most",
		"address"
	];
	const SETTING_TYPES = [
		"boolean",
		"number",
		"text",
		"choice"
	];
	const SAFE_NAME = /^[a-zA-Z0-9._-]+$/;
	/** @param {string} owner @param {string} name */
	const full = (owner, name) => owner ? owner + ":" + name : name;
	/** @param {string} id */
	const last = (id) => id.slice(id.indexOf(":") + 1);
	/** @template [K=unknown] @param {readonly Part<K>[]} parts in order @param {Record<string, string | readonly string[] | null>} [wanted] a person's
	* own keys, from a command to its key */
	function register(parts, wanted = {}) {
		/** @type {Fault[]} */ const faults = [];
		const bad = (code, at, found, want, repair) => {
			faults.push(fault(code, at, found, want, repair));
		};
		/** @type {Map<string, Entry>} */ const commands = /* @__PURE__ */ new Map();
		/** @type {Map<string, Effect>} */ const effects = /* @__PURE__ */ new Map();
		/** @type {Map<string, { owner: string, kind: K }>} */ const kinds = /* @__PURE__ */ new Map();
		/** @type {Map<string, Setting>} */ const settings = /* @__PURE__ */ new Map();
		/** @type {Map<string, JsonObject>} */ const states = /* @__PURE__ */ new Map();
		/** what was taken over, so that its own plug-in still finds it by its short name @type {Map<string, string>} */
		const owners = /* @__PURE__ */ new Map();
		for (const p of parts) {
			const at = p.name || "the library", takes = new Set(p.replaces || []), used = /* @__PURE__ */ new Set();
			if (states.has(p.name)) {
				if (!takes.has(p.name)) {
					bad("plugin.twice", at, `there are two plug-ins with the name ${at}`, "one of each name", `another name, or replaces: ['${p.name}'] in the later one`);
					continue;
				}
				used.add(p.name);
				for (const m of [
					commands,
					effects,
					kinds,
					settings
				]) for (const id of [...m.keys()]) if (id.startsWith(p.name + ":") || owners.get(id) === p.name) m.delete(id);
			}
			for (const n of p.needs || []) if (!states.has(n)) bad("plugin.needs", at + " needs", `${n} does not come before it`, "every plug-in that it needs, earlier in the list", `use: [${n.split("/").pop()}, ${p.name.split("/").pop()}]`);
			try {
				const s = plain(p.state ?? {}, "state");
				if (!named(s)) throw Error("state is no object");
				states.set(p.name, s);
			} catch (e) {
				states.set(p.name, {});
				bad("plugin.state", at + " state", told(e), "plain JSON", "a state of text, numbers, lists and objects");
			}
			for (const [name, s] of Object.entries(p.settings || {})) {
				const place = `${at} settings.${name}`;
				if (!SAFE_NAME.test(name)) bad("setting.name", place, `"${name}" has letters a name cannot have`, "letters, digits, dots, dashes or underscores", `'${last(name).replace(/[^a-zA-Z0-9._-]/g, "") || "mine"}'`);
				if (!s || typeof s !== "object") {
					bad("setting.option", place, "it is not an object", "a setting", `{ doc: '…', type: 'boolean', default: false }`);
					continue;
				}
				for (const k of Object.keys(s)) if (!SETTING.includes(k)) bad("setting.option", place, `"${k}" is not something a setting has`, SETTING.join(", "), near(k, SETTING) || "leave it out");
				if (typeof s.doc !== "string" || !s.doc) bad("setting.doc", place, "it does not say what it is for", "a sentence", `doc: 'Says …'`);
				if (!SETTING_TYPES.includes(s.type)) {
					bad("setting.type", place, `type is ${JSON.stringify(s.type)}`, SETTING_TYPES.join(", "), `type: '${near(String(s.type), SETTING_TYPES) || "text"}'`);
					continue;
				}
				if (s.address !== void 0 && typeof s.address !== "boolean") bad("setting.address", place, "address is not true or false", "true or false", "address: true");
				if (s.type === "choice") {
					if (!list(s.choices) || !s.choices.length || !s.choices.every((c) => typeof c === "string")) bad("setting.choices", place, "choices is missing or not a list of text", "a non-empty list of text", `choices: ['a', 'b']`);
					else if (typeof s.default !== "string" || !s.choices.includes(s.default)) bad("setting.default", place, `default is ${JSON.stringify(s.default)}`, "one of " + s.choices.join(", "), `default: '${s.choices[0]}'`);
				} else if (s.type === "number") {
					if (s.least !== void 0 && (typeof s.least !== "number" || !Number.isFinite(s.least))) bad("setting.range", place, "least is not a number", "a number", "least: 0");
					if (s.most !== void 0 && (typeof s.most !== "number" || !Number.isFinite(s.most))) bad("setting.range", place, "most is not a number", "a number", "most: 10");
					if (typeof s.least === "number" && typeof s.most === "number" && s.least > s.most) bad("setting.range", place, `least (${s.least}) is over most (${s.most})`, "least at most most", `least: ${s.most}, most: ${s.least}`);
					if (typeof s.default !== "number" || !Number.isFinite(s.default) || s.default < (s.least ?? -1e400) || s.default > (s.most ?? 1e400)) bad("setting.default", place, `default is ${JSON.stringify(s.default)}`, "a number in range", `default: ${s.least ?? 0}`);
				} else {
					const want = s.type === "boolean" ? "boolean" : "string";
					if (typeof s.default !== want) bad("setting.default", place, `default is ${typeof s.default}`, s.type, s.type === "boolean" ? "default: false" : `default: ''`);
				}
				settings.set(full(p.name, name), s);
			}
			for (const [name, c] of Object.entries(p.commands || {})) {
				const id = full(p.name, name), place = `${at} commands.${name}`;
				if (!SAFE_NAME.test(name)) bad("command.name", place, name.includes(":") ? `"${name}" has a colon` : `"${name}" has letters a command name cannot have`, "letters, digits, dots, dashes or underscores", `'${last(name).replace(/[^a-zA-Z0-9._-]/g, "") || "do"}'`);
				if (!c || typeof c.does !== "function") bad("command.does", place, "it has no does()", "what is done, as a function", "does: ctx => ({ set: { … } })");
				if (!c?.doc) bad("command.doc", place, "it does not say what it does", "a sentence", `doc: 'Says that …'`);
				if (c?.label !== void 0 && (typeof c.label !== "string" || !c.label.trim() || c.label.length > 40)) bad("command.label", place, `label is ${JSON.stringify(c.label)?.slice(0, 60)}`, "one or two words, 40 letters at most", `label: 'Export'`);
				if (c?.pressed !== void 0 && typeof c.pressed !== "function") bad("command.pressed", place, "pressed is not a function", "whether it is on, as a function", "pressed: ctx => ctx.state.on");
				if (c?.touch && !TOUCH.includes(c.touch)) bad("command.touch", place, `touch is "${c.touch}"`, TOUCH.join(", "), `touch: '${near(c.touch, TOUCH) || "more"}'`);
				for (const k of Object.keys(c || {})) if (!COMMAND.includes(k)) bad("command.option", place, `"${k}" is not something a command has`, COMMAND.join(", "), near(k, COMMAND) || "leave it out");
				const help = { ...c };
				for (const k of ["needs", "next"]) if (help[k] !== void 0 && typeof help[k] !== "function") bad("command." + k, place, `${k} is not a function`, "a function that gives a list", k === "needs" ? `needs: ctx => [['open', {}]]` : `next: ctx => [{ command: 'close', why: '…' }]`);
				for (const k of ["words", "spares"]) if (help[k] !== void 0 && !(Array.isArray(help[k]) && help[k].every((w) => typeof w === "string"))) bad("command." + k, place, `${k} is not a list of text`, "a list of text", `${k}: ['…']`);
				if (help["roles"] !== void 0 && !(Array.isArray(help["roles"]) && help["roles"].every((r) => typeof r === "string" && r.trim().length > 0))) bad("command.roles", place, "roles is not a list of non-empty role names", "a list of non-empty role names", `roles: ['editor']`);
				if (c?.examples !== void 0 && !list(c.examples)) bad("command.examples", place, "examples is not a list", "a list", `examples: [{ say: '…', args: {} }]`);
				else for (const x of c?.examples || []) {
					const why = typeof x?.say !== "string" || !x.say ? "it does not say what it is for" : wrong(c.input || { type: "object" }, x.args ?? {});
					if (why) bad("command.examples", place, why, "an input that the command takes, and what it is for", `examples: [{ say: '…', args: {} }]`);
				}
				const said = c?.replaces, taken = said && commands.has(said) ? said : [...takes].find((t) => t !== p.name && last(t) === name && commands.has(t));
				if (said && !taken) {
					const n = near(said, commands.keys());
					bad("command.replaces", place, `there is no command ${said}`, "the whole name of one that is there", n ? `replaces: '${n}'` : "leave it out");
				}
				const e = {
					id: taken || id,
					owner: p.name,
					name,
					command: c,
					keys: []
				};
				if (taken) {
					used.add(taken);
					commands.set(taken, e);
					owners.set(taken, p.name);
				}
				if (commands.has(id) && !takes.has(id)) bad("command.twice", place, `${id} is there already`, "one command of each name", `another name, or replaces: ['${id}']`);
				else commands.set(id, taken ? {
					...e,
					id: taken
				} : e);
			}
			for (const [name, e] of Object.entries(p.effects || {})) {
				const place = `${at} effects.${name}`;
				if (!e || typeof e.does !== "function") bad("effect.does", place, "it has no does()", "what is asked, as a function", "does: (input, { signal }) => fetch(…)");
				for (const k of Object.keys(e || {})) if (!EFFECT.includes(k)) bad("effect.option", place, `"${k}" is not something an effect has`, EFFECT.join(", "), near(k, EFFECT) || "leave it out");
				effects.set(full(p.name, name), e);
			}
			for (const [name, k] of Object.entries(p.kinds || {})) {
				const was = kinds.get(name), t = was && [full(was.owner, name), name].find((q) => takes.has(q));
				if (was && was.owner !== p.name && !t) {
					bad("kind.twice", `${at} kinds.${name}`, `${was.owner || "the library"} has the kind ${name} too`, "one owner of each kind", `another name, or replaces: ['${full(was.owner, name)}']`);
					continue;
				}
				if (t) used.add(t);
				kinds.set(name, {
					owner: p.name,
					kind: k
				});
				owners.set(name, p.name);
			}
			for (const t of takes) if (!used.has(t)) {
				const n = near(t, [...commands.keys(), ...kinds.keys()]);
				bad("plugin.replaces", at + " replaces", `there is no ${t} that something here takes the place of`, "the name of a thing that is there, and one of its own with the same short name", n ? `'${n}'` : "leave it out");
			}
		}
		/** @type {Map<string, string>} */ const keys = /* @__PURE__ */ new Map();
		const seen = /* @__PURE__ */ new Set(), apart = new Map(parts.filter((p) => p.local).map((p) => [p.name, /* @__PURE__ */ new Map()]));
		const keyList = (k) => k == null ? [] : typeof k === "string" ? [k] : [...k];
		for (const id of Object.keys(wanted)) if (!commands.has(id)) {
			const n = near(id, commands.keys());
			bad("keys.command", `keys['${id}']`, `there is no command ${id}`, "the name of a command", n ? `'${n}'` : "leave it out");
		}
		for (const own of [true, false]) for (const e of commands.values()) {
			if (Object.hasOwn(wanted, e.id) !== own || seen.has(e.id)) continue;
			seen.add(e.id);
			const got = [], mine = apart.get(e.owner) || keys;
			for (const k of keyList(own ? wanted[e.id] : e.command?.keys)) {
				const was = mine.get(k);
				if (was && !own && Object.hasOwn(wanted, was)) continue;
				if (was) bad("key.twice", `${e.owner || "the library"} commands.${e.name}.keys`, `${k} is the key of ${was} too`, "one command for a key", `another key, or keys: { '${e.id}': null } in the options`);
				else {
					mine.set(k, e.id);
					got.push(k);
				}
			}
			for (const q of commands.values()) if (q.id === e.id) q.keys = Object.freeze(got);
		}
		if (faults.length) throw new FaultError(faults);
		/** a command, by what it is called in a plug-in, or by its whole name @param {string} name @param {string} [from]
		* @returns {Entry | null} */
		const find = (name, from = "") => from && commands.get(full(from, name)) || commands.get(name) || null;
		return {
			commands,
			effects,
			kinds,
			settings,
			states,
			keys,
			find
		};
	}
	/** a part as it is written: its types come from what is in it (index.d.ts) @template T @param {T} p @returns {T} */
	const part = (p) => p;
	// ui/lib/command-graph/tongue.js
	/** @typedef {(s: TemplateStringsArray, ...v: unknown[]) => string} Tongue */
	/** @param {() => Record<string, string> | undefined} [words] asked each time, for they may change @returns {Tongue} */
	const tongue = (words) => (s, ...v) => {
		let i = 0;
		const k = s.join("{}");
		return (words?.()?.[k] ?? k).replace(/\{(\d*)\}/g, (_, n) => String(v[n ? Number(n) : i++]));
	};
	// ui/lib/command-graph/engine.js
	/** @typedef {import('./index.js').LogLine} LogLine */
	/** @typedef {import('./index.js').Ran} Ran */
	/** @typedef {import('./index.js').Fault} Fault */
	/** @typedef {import('./registry.js').Entry} Entry */
	/** @typedef {import('./index.js').Asked} Asked */
	/** @typedef {import('./index.js').HelpSource} HelpSource */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').JsonObject} JsonObject */
	/** the library's own state is under '' @typedef {Readonly<Record<string, JsonObject>>} Slices */
	/** @typedef {import('./index.js').Call} Call */
	/** what steps came to that went by the world outside, by their numbers @typedef {Readonly<Record<string, Json>>} Did */
	/** what it was done to @typedef {Readonly<Record<string, unknown>>} Saw */
	/** saw: what it was done to, when it is done again. did: what each step came to, by its number, of those that went by the world outside
	* @typedef {{ command: string, args: Json | undefined, at: number, saw?: Saw | undefined, did?: Did | undefined }} Doing */
	/** an effect to begin, or one that has begun: stop ends it, and fn is what it does
	* @typedef {import('./index.js').Waits} Later
	* @typedef {Later & { stop: AbortController, fn?: Effect['does'] | undefined }} Waiting
	* @typedef {import('./index.js').AnyEffect} Effect */
	/** @typedef {{ slices: Slices, say: string[], later: Later[], ran: Call[], n: number, call: Partial<Doing>, looked: boolean, did: Record<string, Json> | null }} Work */
	/** how many were passed over by an undo, and what each step of it came to @typedef {{ over: number, each: (Did | null)[] }} Turned */
	/** @typedef {import('./index.js').Change} Change */
	/** how it all stands @typedef {{ slices: Slices, past: Step[], future: Step[], begun: number, at: number, waiting: Iterable<[number, Later & { stop?: AbortController, fn?: Effect['does'] | undefined }]> }} Stand */
	/** what the engine that goes on from here takes over
	* @typedef {Stand & { log?: LogLine[], marks?: { line: number, was: Stand }[], faults?: Fault[], hears?: Set<(e: Change) => void>, askers?: Set<(q: Asked) => void> }} Hand */
	/** the engine that goes on from here @typedef {{ take: (id: number, got: Got, cause?: unknown, when?: number, did?: Did) => boolean, waits?: (n: number) => boolean }} Heir */
	/** what an effect gave @typedef {{ answer: Json, why?: undefined } | { why: string }} Got */
	/** what one press of undo takes back @typedef {{ group?: string, calls: Doing[], back: Call[] }} Step */
	/** of a line of a log, which may come from anywhere @param {Json | undefined} v @returns {Did | undefined} */
	const came = (v) => named(v) ? v : void 0;
	/** the same of an undo @param {Json | undefined} v @returns {Turned | undefined} */
	const turned = (v) => named(v) && typeof v["over"] === "number" && list(v["each"]) ? {
		over: v["over"],
		each: v["each"].map((q) => came(q) ?? null)
	} : void 0;
	const DONE = [
		"set",
		"run",
		"say",
		"later",
		"back"
	];
	const LATER = [
		"effect",
		"input",
		"key",
		"done",
		"failed"
	];
	const NONE = Object.freeze({});
	const MOST$2 = 1e3;
	const LINES$1 = 2e3;
	/** (no Error: a proof is refused a million times, and nobody reads where) */ var Refused = class {
		/** @type {string} */ message;
		constructor(why) {
			this.message = why;
		}
	};
	/** @param {string} why @returns {never} */
	const refuse = (why) => {
		throw new Refused(why);
	};
	/** @param {string} part @param {Json | undefined} before @param {Json | undefined} after @param {string} at @param {import('./index.js').FieldDiff[]} out */
	function diffSlice(part, before, after, at, out) {
		if (same(before, after)) return;
		if (named(before) && named(after)) {
			for (const k of /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(after)])) diffSlice(part, before[k], after[k], `${at}/${k.replace(/~/g, "~0").replace(/\//g, "~1")}`, out);
			return;
		}
		out.push({
			part,
			path: at || "/",
			before,
			after
		});
	}
	/** @template [Kind=unknown]
	* @typedef {{ parts: readonly import('./registry.js').Part<Kind>[], thing?: (id: string) => unknown, data?: unknown, now?: () => number,
	*   things?: () => Iterable<unknown>, t?: import('./tongue.js').Tongue, keys?: Record<string, string | readonly string[] | null>, history?: import('./index.js').History,
	*   sees?: (own: JsonObject | undefined) => Readonly<Record<string, unknown>>, keeps?: readonly string[], world?: (slices: Slices) => unknown, moves?: Record<string, readonly string[]>, setting?: (own: JsonObject | undefined, name: string) => unknown,
	*   derive?: (before: Slices, after: Slices) => readonly Call[], from?: { hand(): Hand } | null, log?: number, refuse?: (own: JsonObject | undefined, command: string) => string, fault?: (f: Fault) => void, check?: boolean, still?: boolean }} Options */
	/** @template [Kind=unknown] @param {Options<Kind>} o
	* sees: what every command may see of the library's own state. keeps: what of it is as it was when something is done again.
	* world: what is outside, for a command to look at and not to change, such as a map on a page. What a command came to that went by it is in the
	* log beside it, and is not worked out again. moves: going about. Each says all that the ones named after it said, so of a row of them the
	* last is enough. setting: what a setting is now. refuse: why nothing but some commands can be done now. check: each
	* command is done twice and taken back, on the side, and what differs is a fault. still: effects are not begun (replay). from: the
	* engine that this one goes on from, with other plug-ins: its state, its history, its log and what it waits for.
	* log: the most lines that are kept, 2,000 when nothing is said. Infinity keeps all */
	function createEngine(o) {
		const reg = register(o.parts, o.keys), clock = o.now || Date.now, t = o.t || tongue();
		const old = o.from?.hand();
		const shapeOf = (v) => v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
		const kept = (n, s) => {
			const was = old?.slices[n];
			if (!was) return s;
			if (n === "") return was;
			const a = Object.keys(s).sort(), b = Object.keys(was).sort();
			if (a.length !== b.length || a.some((k, i) => k !== b[i])) return s;
			for (const k of a) if (s[k] !== null && was[k] !== null && shapeOf(s[k]) !== shapeOf(was[k])) return s;
			return was;
		};
		/** @type {Slices} */ let slices = Object.freeze(Object.fromEntries([...reg.states].map(([n, s]) => [n, kept(n, s)])));
		/** @type {Step[]} */ let past = old?.past ?? [];
		/** @type {Step[]} */ let future = old?.future ?? [];
		/** @type {LogLine[]} */ const log = old?.log ?? [];
		const most = Math.max(4, o.log ?? LINES$1), moves = o.moves || {};
		/** how everything stood at some lines of the log, the oldest first. It is cut at one of these, and so can be played again from there
		* @type {{ line: number, was: Stand }[]} */ let marks = old?.marks ?? [];
		/** @type {Fault[]} */ const faults = old?.faults ?? [];
		/** effects that have begun @type {Map<number, Waiting>} */ const waiting = /* @__PURE__ */ new Map();
		for (const [n, l] of old?.waiting ?? []) {
			const eff = reg.effects.get(full(l.owner, l.effect));
			if (!!eff && (!l.fn || eff.does === l.fn) && [l.done, l.failed].every((c) => c === void 0 || reg.find(c, l.owner))) waiting.set(n, {
				...l,
				stop: l.stop || new AbortController()
			});
		}
		/** the engine that goes on from here @type {Heir | null} */ let heir = null;
		/** @type {Set<(e: Change) => void>} */ const hears = old?.hears ?? /* @__PURE__ */ new Set();
		/** @type {Change[]} */ const news = [];
		/** those who are told of all that was asked for from outside, refused or done @type {Set<(q: import('./index.js').Asked) => void>} */ const askers = old?.askers ?? /* @__PURE__ */ new Set();
		let begun = old?.begun ?? 0, at = old?.at ?? 0, asking = false, telling = false, shut = false;
		const tick = () => at = Math.max(at, clock());
		const blame = (f) => {
			faults.push(Object.freeze(f));
			if (faults.length > 500) faults.shift();
			o.fault?.(f);
		};
		/** a command is wrong, not what it was given: the plug-in's maker is told, and a person hears that it could not be done
		* @param {Entry} e @param {string} code @param {string} found @param {string} want @param {string} repair @param {unknown} [cause]
		* @returns {never} */
		const wrongly = (e, code, found, want, repair, cause) => {
			const f = fault(code, `${e.owner || "the library"} commands.${e.name}`, found, want, repair, cause);
			if (!quiet) blame(f);
			return refuse(t`${e.id} could not be done: ${found}`);
		};
		/** (what is only asked leaves no faults) */ let quiet = false;
		/** @param {Partial<Doing>} [call] @returns {Work} */
		const fresh = (call = {}) => ({
			slices,
			say: [],
			later: [],
			ran: [],
			n: 0,
			call,
			looked: false,
			did: null
		});
		/** @param {string} owner @param {Work} w @param {number} now */
		function context(owner, w, now) {
			const own = w.slices[""];
			return Object.freeze({
				...o.sees?.(own),
				...w.call.saw,
				state: w.slices[owner] ?? NONE,
				now,
				get world() {
					w.looked = true;
					return o.world?.(w.slices) ?? null;
				},
				setting: (n) => o.setting ? o.setting(own, reg.settings.has(full(owner, n)) ? full(owner, n) : n) : void 0,
				thing: (id) => {
					const t = o.thing?.(id);
					return t == null ? null : frozen(t);
				},
				things: () => o.things?.() ?? []
			});
		}
		/** the command and what it takes, or why not @param {string} name @param {unknown} given @param {string} from @param {boolean} inner */
		function read(name, given, from, inner) {
			const e = reg.find(name, from);
			if (!e || !inner && e.command.touch === "inner") {
				const n = near(name, [...reg.commands.values()].filter((q) => inner || q.command.touch !== "inner").map((q) => q.id));
				if (e) return refuse(t`${name} is run by other commands only. Run the one that leads to it`);
				return refuse(t`There is no command ${name}. ` + (n ? t`Did you mean ${n}?` : t`See its commands for all of them`));
			}
			/** @type {Json} */ let args;
			try {
				args = plain(given ?? {}, "the input");
			} catch (x) {
				return refuse(`${e.id}: ${told(x)}`);
			}
			const s = e.command.input;
			if (s) args = plain(filled(s, args));
			const why = s ? wrong(s, args) : e.command.touch === "inner" ? "" : wrong({ type: "object" }, args);
			return why ? refuse(`${e.id}: ${why}`) : {
				e,
				args
			};
		}
		/** does one command on the side. Gives how to take it back
		* @param {string} name @param {unknown} given @param {string} from @param {boolean} inner @param {Work} w @param {number} now @returns {Call[]} */
		function step(name, given, from, inner, w, now) {
			if (++w.n > MOST$2) return refuse(t`${name} runs other commands without end. Let it stop`);
			const { e, args } = read(name, given, from, inner), { command, owner } = e;
			const ctx = context(owner, w, now), n = w.n, was1 = w.call.did?.[n];
			w.looked = false;
			/** @type {unknown} */ let can = true;
			if (!was1) try {
				can = command.can ? command.can(ctx, args) : true;
			} catch (x) {
				wrongly(e, "command.throws", `can() threw "${told(x)}"`, "true, or why not", "return true or a sentence", x);
			}
			if (can !== true) {
				if (typeof can !== "string" || !can) return wrongly(e, "command.can", `can() gave ${JSON.stringify(can) ?? "nothing"}`, "true, or why not, in words", `|| 'say here why not'`);
				return refuse(can);
			}
			const does = () => {
				try {
					return command.does(ctx, args);
				} catch (x) {
					return wrongly(e, "command.throws", `does() threw "${told(x)}"`, "what is to change", "ask in can() what must be so. The state is frozen: give back a new one in `set`", x);
				}
			};
			const gave = was1 || does();
			if (gave instanceof Promise || named(gave) && typeof gave["then"] === "function") {
				Promise.resolve(gave).then(null, () => {});
				wrongly(e, "command.waits", "does() gave a promise", "an answer at once", `later: [{ effect: 'load', done: 'loaded' }], and the waiting in effects.load`);
			}
			if (!named(gave)) return wrongly(e, "command.done", "does() gave " + (JSON.stringify(gave) ?? "nothing"), "an object", "return {}");
			/** @type {import('./index.js').AnyDone} */ const d = gave;
			w.ran.push([e.id, args]);
			for (const k of Object.keys(d)) if (!DONE.includes(k)) wrongly(e, "command.done", `"${k}" is not something a command gives back`, DONE.join(", "), near(k, DONE) || "leave it out");
			if (o.check && !quiet && !was1 && !same(JSON.parse(JSON.stringify(d)), JSON.parse(JSON.stringify(does())))) wrongly(e, "command.pure", "does() gave two answers to one question", "the same answer each time", "use ctx.now for the time, and no chance");
			if (w.looked) try {
				(w.did ||= {})[n] = plain(d, "what it gave");
			} catch (x) {
				wrongly(e, "command.done", told(x), "plain JSON", "an id in place of a thing", x);
			}
			if (d.set !== void 0) {
				const was = w.slices[owner] ?? {}, names = Object.keys(reg.states.get(owner) || {});
				/** @type {JsonObject} */ let set;
				try {
					const s = plain(d.set, "set");
					set = named(s) ? s : {};
				} catch (x) {
					return wrongly(e, "command.set", told(x), "plain JSON", "numbers, text, lists and objects", x);
				}
				for (const k of Object.keys(set)) if (!names.includes(k)) wrongly(e, "command.set", `there is no "${k}" in its state`, names.join(", ") || "a state", near(k, names) || `state: { ${k}: … } in the plug-in`);
				if (Object.keys(set).some((k) => !same(was[k], set[k]))) w.slices = {
					...w.slices,
					[owner]: Object.freeze(Object.fromEntries(names.map((k) => [k, Object.hasOwn(set, k) && !same(was[k], set[k]) ? set[k] : was[k]])))
				};
			}
			if (d.say !== void 0) {
				if (typeof d.say !== "string") wrongly(e, "command.say", "say is not text", "words", `say: 'Done'`);
				if (d.say) w.say.push(d.say);
			}
			for (const l of d.later || []) {
				const x = reg.effects.get(full(owner, l?.effect));
				if (!x) return wrongly(e, "command.later", `there is no effect "${l?.effect}"`, "the name of one of its effects", near(String(l?.effect), Object.keys(partOf(owner)?.effects || {})) || `effects: { ${l?.effect}: { doc, does } }`);
				for (const k of Object.keys(l)) if (!LATER.includes(k)) wrongly(e, "command.later", `"${k}" is not something an effect is begun with`, LATER.join(", "), near(k, LATER) || "leave it out");
				for (const k of [l.done, l.failed]) if (k !== void 0 && !reg.find(k, owner)) wrongly(e, "command.later", `there is no command "${k}" to take the answer`, "the name of a command", near(k, [...reg.commands.keys()].map((q) => q.replace(owner + ":", ""))) || `commands: { ${k}: … }`);
				/** @type {Json} */ let input = null;
				try {
					input = plain(l.input === void 0 ? null : l.input, "input");
				} catch (z) {
					wrongly(e, "command.later", told(z), "plain JSON", "input: { id: … }", z);
				}
				const why = wrong(x.input, input);
				if (why) wrongly(e, "command.later", `the effect ${l.effect} does not take it: ${why}`, "what its input says", "input: { … }");
				w.later.push({
					owner,
					effect: l.effect,
					input,
					key: l.key,
					done: l.done,
					failed: l.failed
				});
			}
			/** @type {Call[]} */ let under = [];
			for (const c of d.run || []) {
				if (!Array.isArray(c) || typeof c[0] !== "string") wrongly(e, "command.run", `run has ${JSON.stringify(c)}`, "commands, each with what it takes", `run: [['choose', { id: 'a' }]]`);
				under = [...step(c[0], c[1], owner, true, w, now), ...under];
			}
			if (d.back === void 0) return under;
			/** @type {Call[]} */ const back = [];
			for (const c of d.back) {
				const q = Array.isArray(c) && typeof c[0] === "string" ? reg.find(c[0], owner) : null;
				if (!q) return wrongly(e, "command.back", `there is no command ${JSON.stringify(c?.[0])}`, "commands that take it back", `back: [['${e.name}', { … }]]`);
				try {
					back.push([q.id, plain(c[1] ?? {}, "back")]);
				} catch (x) {
					wrongly(e, "command.back", told(x), "plain JSON", "an id in place of a thing", x);
				}
			}
			return back;
		}
		const partOf = (owner) => [...o.parts].reverse().find((p) => p.name === owner);
		/** several commands on the side, all or none. Each may have a time of its own
		* @param {readonly Doing[]} calls @param {boolean} inner @param {boolean} [undo] */
		function work(calls, inner, undo = false) {
			if (asking) throw Error("A command was run from inside can() or does(). Give it back in `run`");
			asking = true;
			const w = fresh();
			try {
				/** @type {Call[]} */ let back = [];
				/** what each came to that went by the world outside @type {(Did | null)[]} */ const did = [];
				for (const c of calls) {
					w.call = c;
					w.n = 0;
					w.did = null;
					const before = w.slices;
					back = [...step(c.command, c.args, "", inner, w, c.at), ...back];
					if (o.derive && !undo && before !== w.slices) {
						/** @type {readonly Call[]} */ let more;
						const seen = Object.freeze(w.slices);
						try {
							more = o.derive(before, seen);
						} catch (x) {
							return refuse(t`The rule failed: ${told(x)}`);
						}
						if (!list(more)) return refuse(t`The rule must give a list of commands`);
						for (const call of more) {
							if (!list(call) || typeof call[0] !== "string") return refuse(t`The rule must give a list of commands`);
							back = [...step(call[0], call[1], "", true, w, c.at), ...back];
						}
						if (o.check && o.still && !quiet && seen !== w.slices) {
							const end = w.slices, next = o.derive(seen, Object.freeze(end)), on = {
								...w,
								say: [],
								later: []
							};
							let more = false;
							try {
								for (const [command, args] of next) step(command, args, "", true, on, c.at);
								more = !same(on.slices, end);
							} catch (x) {
								if (!(x instanceof Refused)) throw x;
								more = true;
							}
							if (more) blame(fault("derive.once", "derive", `what it did asks for ${next.map((q) => q[0]).join(", ")} by the same rule, which runs once`, "all that follows from a change, in one list", "give those commands in the same list"));
						}
					}
					did.push(w.did || c.did || null);
				}
				return {
					w,
					back,
					why: "",
					did
				};
			} catch (x) {
				if (x instanceof Refused) return {
					w: null,
					back: [],
					why: x.message,
					did: []
				};
				throw x;
			} finally {
				asking = false;
			}
		}
		/** @template T @param {() => T} f @returns {T} */
		const quietly = (f) => {
			const was = quiet;
			quiet = true;
			try {
				return f();
			} finally {
				quiet = was;
			}
		};
		/** how it all stands: what another engine needs to go on from here @returns {Stand} */
		const stands = () => ({
			slices,
			past,
			future,
			begun,
			at,
			waiting: [...waiting].map(([n, { stop, fn, ...l }]) => [n, l])
		});
		/** @param {LogLine} line what is about to be done, and is not done yet */
		function write(line) {
			const last = marks.at(-1);
			if (!last || log.length - last.line >= most / 4) marks.push({
				line: log.length,
				was: stands()
			});
			else if ("command" in line) for (let q = log.at(-1); log.length > last.line && q && "command" in q && moves[line.command]?.includes(q.command); q = log.at(-1)) log.pop();
			log.push(Object.freeze(line));
			if (log.length <= most) return;
			const n = (marks.find((m) => m.line >= log.length - most) ?? marks.at(-1))?.line ?? 0;
			log.splice(0, n);
			marks = marks.filter((m) => m.line >= n).map((m) => ({
				...m,
				line: m.line - n
			}));
		}
		/** the state is now this @param {Work} w @param {Pick<Change, 'command' | 'effect' | 'args'>} what */
		function commit(w, what) {
			const was = slices;
			slices = Object.freeze(w.slices);
			for (const l of w.later) begin(l);
			news.push({
				...what,
				was,
				now: slices,
				said: w.say.join(". ")
			});
			if (telling) return;
			telling = true;
			try {
				for (let e = news.shift(); e; e = news.shift()) for (const f of [...hears]) try {
					f(e);
				} catch (x) {
					blame(fault("listener.throws", "on", told(x), "a listener that does not throw", "catch it there", x));
				}
			} finally {
				telling = false;
			}
		}
		/** @param {Later} l */
		function begin(l) {
			const id = ++begun, stop = new AbortController();
			if (l.key !== void 0) {
				for (const [n, q] of waiting) if (q.owner === l.owner && q.key === l.key) {
					waiting.delete(n);
					q.stop.abort();
				}
			}
			const x = reg.effects.get(full(l.owner, l.effect));
			waiting.set(id, {
				...l,
				stop,
				fn: x?.does
			});
			if (o.still || !x) return;
			Promise.resolve().then(() => stop.signal.aborted ? null : x.does(l.input, {
				signal: stop.signal,
				data: o.data
			})).then((a) => {
				/** @type {Json} */ let answer;
				try {
					answer = plain(a === void 0 ? null : a, "the answer");
				} catch (z) {
					settle(id, { why: told(z) }, z);
					return;
				}
				settle(id, { answer });
			}, (z) => settle(id, { why: told(z) }, z));
		}
		/** an answer has come. One that nobody waits for any more is dropped
		* @param {number} id @param {Got} got @param {unknown} [cause] @param {number} [when] @param {Did} [did] @returns {boolean} */
		function settle(id, got, cause, when, did) {
			if (heir) return heir.take(id, got, cause, when, did);
			const l = waiting.get(id);
			if (!l || shut) return false;
			const now = when ?? tick();
			const name = got.why === void 0 ? l.done : l.failed, args = got.why === void 0 ? {
				input: l.input,
				answer: got.answer
			} : {
				input: l.input,
				why: got.why
			};
			const command = name === void 0 ? "" : /** @type {Entry} */ reg.find(name, l.owner).id;
			const { w, back, why } = name === void 0 ? {
				w: null,
				back: [],
				why: ""
			} : work([{
				command,
				args,
				at: now,
				did
			}], true);
			write({
				at: now,
				effect: full(l.owner, l.effect),
				id,
				input: l.input,
				...l.key === void 0 ? {} : { key: l.key },
				...got.why === void 0 ? { answer: got.answer } : { why: got.why },
				...(w?.did || did) && { did: w?.did || did }
			});
			waiting.delete(id);
			if (name === void 0) {
				if (got.why !== void 0) blame(fault("effect.failed", `${l.owner || "the library"} effects.${l.effect}`, got.why, "an answer", `failed: '…', the command that tells a person`, cause));
				commit(fresh(), { effect: l.effect });
				return true;
			}
			if (!w) {
				blame(fault("effect.answer", `${l.owner || "the library"} effects.${l.effect}`, `${command} did not take the answer: ${why}`, "a command that takes every answer", `let can() of ${command} be true`));
				return true;
			}
			if (back.length) keep({
				calls: [{
					command,
					args: plain(args),
					at: now,
					...(w.did || did) && { did: w.did || did }
				}],
				back
			});
			commit(w, {
				command,
				effect: l.effect
			});
			return true;
		}
		/** @param {Step} s */
		function keep(s) {
			const top = past.at(-1);
			future = [];
			if (s.group !== void 0 && top?.group === s.group) past = [...past.slice(0, -1), {
				group: s.group,
				calls: [...top.calls, ...s.calls],
				back: [...s.back, ...top.back]
			}];
			else past = [...past, s].slice(-200);
		}
		/** (a drag that goes on after an undo is another one) @param {Step} s @returns {Step} */
		const closed = ({ calls, back }) => ({
			calls,
			back
		});
		/** One step back or on. What cannot be done any more, such as a change that a failure took back already, is passed over
		* @param {boolean} back @param {number} now @param {Turned} [did] from the log: how many were passed over, and what each came to */
		function turn(back, now, did) {
			const l = back ? past : future, none = back ? t`There is nothing to take back` : t`There is nothing to do again`;
			let first = "";
			for (let i = l.length - 1 - (did?.over || 0); i >= 0; --i) {
				const s = l[i];
				const { w, back: b, why, did: each } = work(back ? s.back.map(([command, args], j) => ({
					command,
					args,
					at: now,
					did: did?.each[j] ?? void 0
				})) : s.calls, true, back);
				if (w) return {
					w,
					i,
					s,
					b,
					why: "",
					did: each.some(Boolean) && back ? {
						over: l.length - 1 - i,
						each
					} : null
				};
				first ||= why;
			}
			return {
				w: null,
				i: -1,
				s: null,
				b: [],
				did: null,
				why: first ? `${none}: ${first}` : none
			};
		}
		const lent = o.history;
		/** @param {'undo' | 'redo'} name @param {number} now @param {Turned} [was] @returns {Ran} */
		function history(name, now, was) {
			const back = name === "undo";
			if (lent) {
				if (!(back ? lent.canUndo : lent.canRedo)) return {
					ok: false,
					why: back ? t`There is nothing to take back` : t`There is nothing to do again`
				};
				lent[name]();
				return { ok: true };
			}
			const { w, i, s, b, why, did } = turn(back, now, was);
			if (!w || !s) return {
				ok: false,
				why
			};
			write({
				at: now,
				command: name,
				...did && { did }
			});
			if (back) {
				past = past.slice(0, i);
				future = [...future, closed(s)];
			} else {
				future = future.slice(0, i);
				past = [...past, {
					calls: s.calls,
					back: b
				}];
			}
			const said = back ? t`Taken back` : t`Done again`;
			w.say = [said];
			commit(w, { command: name });
			return {
				ok: true,
				said
			};
		}
		/** @param {string} command @param {Json | undefined} args @param {{ group?: string | undefined, inner?: boolean, at?: number, did?: Did | undefined, over?: Turned | undefined }} q @returns {Ran} */
		function run(command, args, q = {}) {
			if (shut) return {
				ok: false,
				why: t`This is closed`
			};
			const now = q.at ?? tick(), no = o.refuse?.(slices[""], command);
			if (no && !q.inner) return {
				ok: false,
				why: no
			};
			if (command === "undo" || command === "redo") return history(command, now, q.over);
			const saw = o.keeps && Object.fromEntries(o.keeps.map((k) => [k, o.sees?.(slices[""])[k]]));
			const { w, back, why } = work([{
				command,
				args,
				at: now,
				did: q.did
			}], !!q.inner), did = w?.did || q.did;
			if (!w) return {
				ok: false,
				why
			};
			const { e, args: read1 } = read(command, args, "", true);
			/** @type {{ at: number, command: string, args?: Json, group?: string, inner?: true, did?: Json }} */ const line = {
				at: now,
				command: e.id
			};
			if (!named(read1) || Object.keys(read1).length) line.args = read1;
			if (q.group !== void 0) line.group = q.group;
			if (q.inner) line.inner = true;
			if (did) line.did = did;
			if (!did || !moves[e.id] || w.slices !== slices) write(line);
			if (o.check) proven(e, w, back, now);
			if (back.length && !lent) keep({
				...q.group === void 0 ? {} : { group: q.group },
				calls: [{
					command: e.id,
					args: read1,
					at: now,
					...saw && { saw },
					...did && { did }
				}],
				back
			});
			const said = w.say.join(". ");
			commit(w, {
				command: e.id,
				args: read1
			});
			return said ? {
				ok: true,
				said
			} : { ok: true };
		}
		/** with `check`: taken back at once, on the side, it must give the state that was @param {Entry} e @param {Work} w @param {Call[]} back @param {number} now */
		function proven(e, w, back, now) {
			if (!back.length) return;
			const was = slices, at1 = `${e.owner || "the library"} commands.${e.name}`;
			slices = w.slices;
			const r = work(back.map(([command, args]) => ({
				command,
				args,
				at: now
			})), true, true);
			slices = was;
			const differs = r.w ? Object.keys(was).filter((k) => !partOf(k)?.passing && !same(
				was[k],
				/** @type {Work} */
				r.w.slices[k]
			)) : [];
			if (!r.w) blame(fault("command.back", at1, `it cannot be taken back: ${r.why}`, "commands that can be done after it", "back: [[…]]"));
			else if (differs.length) blame(fault("command.back", at1, `taking it back leaves another state in ${differs.map((k) => k || "the library").join(", ")}`, "the state that was", "give the old value to the command that sets it"));
		}
		/** true, or why not. All of it is tried on the side, with what it runs, and nothing is changed
		* @param {string} command @param {Json} [args] @returns {true | string} */
		function can(command, args) {
			const no = o.refuse?.(slices[""], command);
			if (no) return no;
			const now = Math.max(at, clock());
			if (command === "undo" || command === "redo") {
				if (lent) return (command === "undo" ? lent.canUndo : lent.canRedo) || (command === "undo" ? t`There is nothing to take back` : t`There is nothing to do again`);
				return quietly(() => turn(command === "undo", now)).why || true;
			}
			return quietly(() => work([{
				command,
				args,
				at: now
			}], false)).why || true;
		}
		/** Speculatively execute a command without mutating state, history, log, effects, or listeners.
		* Reports whether it would succeed, exact field-level state diffs, nested calls, scheduled effects,
		* undoability, and which zero-argument public commands would become enabled or disabled.
		* @param {string} command @param {Json} [args] @returns {import('./index.js').Foretold} */
		function preview(command, args) {
			/** @param {string} why @returns {import('./index.js').Foretold} */
			const denied = (why) => ({
				ok: false,
				why,
				slices,
				changes: [],
				calls: [],
				later: [],
				canUndo: false,
				enabled: [],
				disabled: []
			});
			if (shut) return denied(t`This is closed`);
			const no = o.refuse?.(slices[""], command);
			if (no) return denied(no);
			const now = Math.max(at, clock());
			/** @type {{ w: Work | null, back: Call[], why: string }} */ let res;
			if (command === "undo" || command === "redo") {
				if (lent) return denied(t`Cannot preview external undo history`);
				const turned1 = quietly(() => turn(command === "undo", now));
				res = {
					w: turned1.w,
					back: turned1.b,
					why: turned1.why
				};
			} else res = quietly(() => work([{
				command,
				args,
				at: now
			}], false));
			if (!res.w) return denied(res.why);
			const nextSlices = Object.freeze(res.w.slices);
			/** @type {import('./index.js').FieldDiff[]} */ const changes = [];
			for (const k of /* @__PURE__ */ new Set([...Object.keys(slices), ...Object.keys(nextSlices)])) diffSlice(k, slices[k], nextSlices[k], "", changes);
			const later = res.w.later.map((l) => ({
				...l,
				effect: full(l.owner, l.effect),
				done: l.done === void 0 ? void 0 : reg.find(l.done, l.owner)?.id,
				failed: l.failed === void 0 ? void 0 : reg.find(l.failed, l.owner)?.id
			}));
			const pubs = [...new Map([...reg.commands.values()].filter((q) => q.command.touch !== "inner" && !q.command.input?.required?.length).map((q) => [q.id, q])).keys()];
			const afterView = api.from(nextSlices);
			/** @type {string[]} */ const enabled = [];
			/** @type {string[]} */ const disabled = [];
			for (const id of pubs) {
				const beforeOk = can(id, {}) === true;
				const afterOk = afterView.can(id, {}) === true;
				if (!beforeOk && afterOk) enabled.push(id);
				else if (beforeOk && !afterOk) disabled.push(id);
			}
			const said = res.w.say.join(". ");
			return {
				ok: true,
				...said ? { said } : {},
				slices: nextSlices,
				changes,
				calls: res.w.ran,
				later,
				canUndo: res.back.length > 0,
				enabled,
				disabled
			};
		}
		const api = {
			run: (command, args = void 0, q = {}) => {
				const was = slices, r = run(command, args, q.group === void 0 ? {} : { group: q.group });
				const what = Object.freeze({
					command: reg.find(command, "")?.id ?? command,
					...args == null ? {} : { args },
					...r,
					changed: slices !== was,
					back: command === "undo"
				});
				for (const f of [...askers]) try {
					f(what);
				} catch (x) {
					blame(fault("listener.throws", "heard", told(x), "a listener that does not throw", "catch it there", x));
				}
				return r;
			},
			/** for the library alone: also what only commands run @param {string} command @param {Json} [args] */
			inner: (command, args) => run(command, args, { inner: true }),
			can,
			preview,
			/** whether it is on, or null for what is not on or off @param {string} command @returns {boolean | null} */
			pressed(command) {
				const e = reg.find(command, "");
				if (!e?.command.pressed) return null;
				try {
					return e.command.pressed(context(e.owner, fresh(), Math.max(at, clock()))) === true;
				} catch (x) {
					blame(fault("command.throws", `${e.owner || "the library"} commands.${e.name}`, `pressed() threw "${told(x)}"`, "true or false", "return a boolean", x));
					return false;
				}
			},
			history: lent || Object.freeze({
				get canUndo() {
					return can("undo") === true;
				},
				get canRedo() {
					return can("redo") === true;
				},
				undo() {
					run("undo", {});
				},
				redo() {
					run("redo", {});
				}
			}),
			get slices() {
				return slices;
			},
			/** the state as a plug-in sees it @param {string} owner */
			slice: (owner) => slices[owner],
			/** what a plug-in is told, outside a command @param {string} owner */
			context: (owner) => context(owner, fresh(), Math.max(at, clock())),
			registry: reg,
			log,
			faults,
			blame,
			/** how many steps can be taken back, at most @returns {{ past: number, future: number }} */
			get steps() {
				return {
					past: past.length,
					future: future.length
				};
			},
			get waiting() {
				return waiting.size;
			},
			/** @param {(e: Change) => void} f */
			on(f) {
				hears.add(f);
				return () => {
					hears.delete(f);
				};
			},
			/** All that is asked for from outside, refused or done: for help (help.js), which learns as much from what did not work
			* @param {(q: Asked) => void} f */
			heard(f) {
				askers.add(f);
				return () => {
					askers.delete(f);
				};
			},
			parts: o.parts,
			/** the engine as it would answer in another state, on the side @param {Slices} at @returns {HelpSource} */
			from(at) {
				const there = (f) => {
					const was = slices;
					slices = at;
					try {
						return f();
					} finally {
						slices = was;
					}
				};
				return {
					registry: reg,
					parts: o.parts,
					slices: at,
					context: (owner) => there(() => api.context(owner)),
					can: (c, a) => there(() => can(c, a)),
					preview: (c, a) => there(() => preview(c, a)),
					aside: (c, a) => {
						const to = quietly(() => api.after(at, c, a)).to;
						return to ? api.from(to) : null;
					}
				};
			},
			/** where one command leads, on the side, or null @param {string} command @param {Json} [args] @returns {HelpSource | null} */
			aside: (command, args) => api.from(slices).aside?.(command, args) ?? null,
			/** for a replay: the answer to an effect, by its number @param {Extract<LogLine, { effect: string }>} line */
			answer: (line) => settle(line.id, line.why !== void 0 ? { why: line.why } : { answer: line.answer ?? null }, void 0, line.at, came(line.did)),
			/** for a replay @param {Extract<LogLine, { command: string }>} line */
			again(line) {
				at = Math.max(at, line.at);
				return run(line.command, line.args, {
					group: line.group,
					inner: !!line.inner,
					at: line.at,
					did: came(line.did),
					over: turned(line.did)
				});
			},
			/** how it all stood before the first line of the log */
			get base() {
				return marks[0]?.was ?? stands();
			},
			/** One command from any state, on the side: where it leads, what it begins, or why not. It is what a proof walks by
			* (graph.js). Nothing here is changed, but a command that is wrong is a fault
			* @param {Slices} from @param {string} command @param {Json} [args] @param {boolean} [inner]
			* @returns {{ why: string, to?: Slices, later?: Later[] }} */
			after(from, command, args, inner = false) {
				const was = slices, no = !inner && o.refuse?.(from[""], command) || "";
				if (no) return { why: no };
				slices = from;
				try {
					const { w, back, why } = work([{
						command,
						args,
						at: 0
					}], inner);
					if (!w) return { why };
					const e = o.check ? reg.find(command, "") : null;
					if (e) proven(e, w, back, 0);
					return {
						why,
						to: Object.freeze(w.slices),
						later: w.later.map((l) => ({
							...l,
							effect: full(l.owner, l.effect),
							done: l.done === void 0 ? void 0 : reg.find(l.done, l.owner)?.id,
							failed: l.failed === void 0 ? void 0 : reg.find(l.failed, l.owner)?.id
						}))
					};
				} finally {
					slices = was;
				}
			},
			/** for the engine that goes on from here: all that it needs. This one is closed by `close(engine)` then */
			hand: /** @returns {Hand} */ () => ({
				slices,
				past,
				future,
				log,
				marks,
				faults,
				hears,
				askers,
				begun,
				at,
				waiting
			}),
			/** an answer that another began to wait for */ take: settle,
			/** whether this engine took over an in-flight effect @param {number} n */ waits: (n) => waiting.has(n),
			/** @param {Heir | null} [other] the engine that goes on from here, with those who listen, and with what is waited for */
			close(other = null) {
				shut = true;
				heir = other;
				if (!other) {
					for (const q of waiting.values()) q.stop.abort();
					hears.clear();
					askers.clear();
				} else for (const [n, q] of waiting) if (!other.waits?.(n)) q.stop.abort();
				waiting.clear();
			}
		};
		return api;
	}
	/** Plays a log again, with nothing asked: the effects have their answers from it. It throws when a line cannot be done
	* @param {Parameters<typeof createEngine>[0]} o @param {readonly LogLine[]} log
	* @param {Stand | null} [base] how it all stood before the first line, as `base` of the engine gives it. Without it, as at the start */
	function replay(o, log, base) {
		const e = createEngine({
			...o,
			still: true,
			...base ? { from: { hand: () => base } } : {}
		});
		for (const [i, line] of log.entries()) if ("effect" in line) {
			if (!e.answer(line)) throw Error(`line ${i}: nothing waits for the answer ${line.id} of ${line.effect}`);
		} else {
			const r = e.again(line);
			if (!r.ok) throw Error(`line ${i}: ${line.command} was done and now is not: ${r.why}`);
		}
		return e;
	}
	/** Preview the full effect of running a command on an engine without mutating state.
	* @template {readonly import('./index.js').AnyPart[]} P
	* @param {{ preview(command: string, args?: Json): import('./index.js').Foretold<P> }} engine
	* @param {string} command @param {Json} [args] @returns {import('./index.js').Foretold<P>} */
	const foretell = (engine, command, args) => engine.preview(command, args);
	// ui/lib/command-graph/invariants.js
	/** @typedef {import('./index.js').TraceStep} TraceStep */
	/** @typedef {import('./index.js').TraceRule} TraceRule */
	/** @typedef {import('./index.js').TraceResult} TraceResult */
	/** Follow one rule along a trace, as far as its first violation.
	* @param {TraceRule} rule @param {readonly TraceStep[]} trace */
	function follow$1(rule, trace) {
		let observed = false, approved = false;
		/** @type {number | undefined} */ let pending = void 0;
		/** @type {number | undefined} */ let broke = void 0;
		for (const [i, move] of trace.entries()) {
			if (rule.kind === "before") {
				if (move.by === rule.by) approved = true;
				if (move.to === rule.step && !approved) broke = i;
			} else if (rule.kind === "never") {
				if (observed && move.to === rule.forbidden) broke = i;
			} else {
				if (pending !== void 0 && rule.targets.includes(move.to)) pending = void 0;
				if (rule.kind === "within" && pending !== void 0 && i - pending >= rule.within) broke = i;
				else if (move.to === rule.step) pending ??= i;
			}
			if (broke !== void 0) break;
			if (move.to === rule.step) observed = true;
		}
		return {
			observed,
			approved,
			pending,
			broke
		};
	}
	/** Evaluate one temporal rule over an ordered trace of visited nodes/states.
	* A partial trace (`ended = false`) leaves open deadlines as `'pending'`; a finished trace
	* (`ended = true`) marks still-open deadlines as `'violation'`. The oldest pending deadline
	* survives loops through its origin step.
	* @param {TraceRule} rule @param {readonly TraceStep[]} trace @param {boolean} [ended] @returns {TraceResult} */
	function checkTrace(rule, trace, ended = false) {
		const { observed, pending, broke } = follow$1(rule, trace);
		const status = broke !== void 0 || pending !== void 0 && ended ? "violation" : pending !== void 0 ? "pending" : observed ? "observed" : "untested";
		const index = broke ?? trace.length - 1;
		return {
			status,
			index,
			witness: status === "violation" ? trace.slice(0, index + 1).map(({ to, by }) => ({
				to,
				...by !== void 0 ? { by } : {}
			})) : []
		};
	}
	/** What a rule still remembers of a trace. Two traces that end in the same state and stand the same
	* have the same future, so `explore` may treat them as one; otherwise it must visit both.
	* @param {TraceRule} rule @param {readonly TraceStep[]} trace @returns {boolean | number} */
	function standing(rule, trace) {
		const { observed, approved, pending } = follow$1(rule, trace);
		if (rule.kind === "before") return approved;
		if (rule.kind === "never") return observed;
		if (pending === void 0) return false;
		return rule.kind === "within" ? trace.length - pending : true;
	}
	/** Evaluate a list of temporal rules over a trace, attaching each rule's `id` if present.
	* @param {readonly TraceRule[]} rules @param {readonly TraceStep[]} trace @param {boolean} [ended]
	* @returns {(TraceResult & { id?: string })[]} */
	function auditTrace(rules, trace, ended = false) {
		return rules.map((rule) => ({
			...rule.id !== void 0 ? { id: rule.id } : {},
			...checkTrace(rule, trace, ended)
		}));
	}
	// ui/lib/command-graph/graph.js
	/** @typedef {import('./index.js').WalkOptions} Options */
	/** @typedef {import('./index.js').Step} Step */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').Schema} Schema */
	/** @typedef {import('./index.js').Waits} Waits */
	/** @typedef {import('./engine.js').Slices} Slices */
	/** @typedef {readonly import('./registry.js').Part[]} Parts */
	/** @typedef {{ slices: Slices, waits: readonly Waits[] }} State what is so, and the effects that have not answered yet */
	/** @typedef {{ to?: State, why?: string, broken?: string }} Went */
	const TRIES = 200;
	const NEAR = 24;
	const STUCK = 50;
	/** Inputs that a schema has: each choice, each number of a short range, and where there are too many the least and the most, with and without
	* what may be left out @param {Schema | undefined} s @param {(name: string) => readonly (string | number)[] | undefined} named what somebody said to try for a name
	* @param {(name: string) => void} some told of what has more than is tried here @param {string} [name] @returns {Generator<Json>} */
	function* every(s, named, some, name = "") {
		if (s?.enum) yield* s.enum;
		else if (s?.type === "boolean") yield* [false, true];
		else if (s?.type === "string") {
			const l = named(name)?.filter((v) => typeof v === "string");
			if (!l) some(name);
			yield* l ?? WORDS;
		} else if (s?.type === "number" || s?.type === "integer") {
			const l = named(name)?.filter((v) => typeof v === "number"), [least, most] = range(s), over = s.exclusiveMinimum;
			let lo = least ?? Math.min(0, (most ?? 1) - 1);
			const hi = most ?? Math.max(1, lo + 1), n = hi - lo + 1;
			if (s.type === "number" && over !== void 0 && lo <= over) lo = over + (hi - over) / 2;
			if (l?.length) yield* l;
			else if (s.type === "integer" && least !== void 0 && most !== void 0 && n <= NEAR) yield* [...Array(n).keys()].map((i) => lo + i);
			else {
				if (lo !== hi) some(name);
				yield* /* @__PURE__ */ new Set([lo, hi]);
			}
		} else if (s?.type === "array") {
			if (s.maxItems !== 0 && s.maxItems !== 1) some(name);
			yield [];
			for (const q of every(s.items, named, some, name)) yield [q];
		} else if (s?.type === "object" || !s) {
			const l = Object.entries(s?.properties || {});
			/** @param {number} i @param {{ readonly [k: string]: Json }} got @returns {Generator<Json>} */
			const from = function* (i, got) {
				const at = l[i];
				if (!at) {
					yield got;
					return;
				}
				const [k, q] = at;
				if (!s?.required?.includes(k)) yield* from(i + 1, got);
				for (const v of every(q, named, some, k)) yield* from(i + 1, {
					...got,
					[k]: v
				});
			};
			yield* from(0, {});
		} else yield null;
	}
	const WORDS = ["a", "b"];
	/** An engine with nothing outside it: where it begins, what can be tried, and where that leads
	* @param {Parts} parts @param {Options} o */
	function model(parts, o) {
		/** @type {string[]} */ const faults = [];
		const e = createEngine({
			...o.engine,
			parts,
			check: true,
			still: true,
			fault: (f) => faults.push(`${f.at}: ${f.found}`)
		});
		const named = (n) => o.words?.[n] ?? o.word?.(n), word = (n) => (named(n) ?? WORDS).filter((v) => typeof v === "string");
		const commands = [...new Set(e.registry.commands.values())].filter((q) => q.command.touch !== "inner" && (o.only ? o.only(q.id) : q.owner !== ""));
		/** what must be so, and is not @param {State} s */
		const wrongIn = (s) => {
			try {
				const r = o.always?.(s.slices, s.waits);
				return r === void 0 || r === true ? "" : r || "what must always be so is not";
			} catch (x) {
				return String(x);
			}
		};
		const nodeOf = o.node ?? ((s) => JSON.stringify(s));
		/** @param {readonly import('./index.js').TraceStep[]} trace @param {boolean} ended */
		const traceWrong = (trace, ended) => {
			for (const rule of o.trace || []) if (checkTrace(rule, trace, ended).status === "violation") return `trace invariant violated (${rule.id || rule.kind})`;
			return "";
		};
		/** @param {State} s @param {Step} c @returns {Went} */
		function go(s, c) {
			if (c.outside) return next(s, s.waits, c.outside, c.args, true);
			const l = c.effect === void 0 ? null : s.waits[c.wait ?? 0], rest = l ? s.waits.filter((q) => q !== l) : s.waits;
			if (c.effect !== void 0 && l?.effect !== c.effect) return { why: "Nothing waits for that" };
			return next(s, rest, l ? c.why === void 0 ? l.done : l.failed : c.command, l ? c.why === void 0 ? {
				input: l.input,
				answer: c.answer ?? null
			} : {
				input: l.input,
				why: c.why
			} : c.args, !!l);
		}
		/** @param {State} s @param {readonly Waits[]} rest what waits still @param {string | undefined} name @param {Json | undefined} args @param {boolean} told by the world, which cannot be refused @returns {Went} */
		function next(s, rest, name, args, told) {
			faults.length = 0;
			const r = name === void 0 ? {
				to: s.slices,
				why: ""
			} : e.after(s.slices, name, args, told);
			if (faults[0]) return { broken: faults[0] };
			if (r.why || !r.to) return told ? { broken: `${name} did not take an answer: ${r.why}` } : { why: r.why };
			const later = r.later ?? [], to = {
				slices: r.to,
				waits: [...rest.filter((q) => !later.some((n) => n.key !== void 0 && n.key === q.key && n.owner === q.owner)), ...later]
			};
			const broken = wrongIn(to);
			return broken ? {
				to,
				broken
			} : { to };
		}
		/** what the world may answer, and what it may say of itself @param {State} s @returns {Step[]} */
		const answers = (s) => [...(o.outside?.(s.slices) || []).map(([outside, args = {}]) => ({
			outside,
			args
		})), ...s.waits.flatMap((q, wait) => [...(o.answers?.[q.effect] ?? [null]).map((answer) => ({
			effect: q.effect,
			wait,
			answer
		})), {
			effect: q.effect,
			wait,
			why: "failed"
		}])];
		return {
			start: {
				slices: e.slices,
				waits: []
			},
			commands,
			named,
			word,
			go,
			answers,
			wrongIn,
			nodeOf,
			traceWrong
		};
	}
	/** Every state, from the first one out, so that what is found is found by the shortest way
	* @param {Parts} parts @param {Options} [o] @returns {import('./index.js').Graph} */
	function explore(parts, o = {}) {
		const m = model(parts, o), most = o.most ?? 5e3, first = m.wrongIn(m.start);
		/** @type {{ state: State, by: Step | null, up: number }[]} */ const states = [{
			state: m.start,
			by: null,
			up: -1
		}];
		/** @type {(Step & { from: number, to: number })[]} */ const steps = [], able = /* @__PURE__ */ new Set();
		const key = (s, trace) => JSON.stringify([
			o.see ? o.see(s.slices) : s.slices,
			s.waits,
			...(o.trace ?? []).map((q) => standing(q, trace))
		]);
		const seen = /* @__PURE__ */ new Map([[key(m.start, [{ to: m.nodeOf(m.start.slices) }]), 0]]);
		/** inputs of which only some were tried @type {Set<string>} */ const some = /* @__PURE__ */ new Set();
		let whole = true, refused = 0;
		const calls = m.commands.flatMap((q) => {
			const l = [...every(q.command.input, m.named, (name) => {
				some.add(`${q.id} ${name}`);
			}).take(201)];
			if (l.length > TRIES) some.add(q.id);
			if (some.size) whole = false;
			return l.slice(0, TRIES).map((args) => ({
				command: q.id,
				args
			}));
		});
		const way = (i) => {
			const l = [];
			for (let at = states[i]; at?.by; at = states[at.up]) l.unshift(at.by);
			return l;
		};
		/** @param {number} i @returns {import('./index.js').TraceStep[]} */
		const traceOf = (i) => {
			/** @type {import('./index.js').TraceStep[]} */ const l = [];
			for (let at = states[i]; at; at = at.up >= 0 ? states[at.up] : void 0) {
				const by = at.by ? at.by.command ?? at.by.effect ?? at.by.outside : void 0;
				l.unshift({
					to: m.nodeOf(at.state.slices),
					...by !== void 0 ? { by } : {}
				});
			}
			return l;
		};
		const graph = (broken) => {
			const leads = new Set(steps.flatMap((q) => q.from === q.to ? [] : [q.from]));
			return {
				states: states.map((s, i) => ({
					id: i,
					state: s.state.slices,
					waits: s.state.waits.length,
					by: s.by
				})),
				steps,
				refused,
				whole: whole && !broken,
				some: [...some],
				broken,
				never: m.commands.map((q) => q.id).filter((id) => !able.has(id)),
				stuck: broken || !whole ? [] : states.flatMap((_, i) => leads.has(i) ? [] : [i])
			};
		};
		const startBroken = first || (o.trace?.length ? m.traceWrong([{ to: m.nodeOf(m.start.slices) }], false) : "");
		if (startBroken) return graph({
			why: startBroken,
			way: []
		});
		for (const [i, { state }] of states.entries()) for (const c of [...calls, ...m.answers(state)]) {
			const r = m.go(state, c);
			if (r.broken) return graph({
				why: r.broken,
				way: [...way(i), c]
			});
			if (!r.to) {
				++refused;
				continue;
			}
			/** @type {import('./index.js').TraceStep[]} */ let trace = [];
			if (o.trace?.length) {
				const s1 = c;
				const by = s1.command ?? s1.effect ?? s1.outside;
				trace = [...traceOf(i), {
					to: m.nodeOf(r.to.slices),
					...by !== void 0 ? { by } : {}
				}];
				const tb = m.traceWrong(trace, false);
				if (tb) return graph({
					why: tb,
					way: [...way(i), c]
				});
			}
			if (c.command) able.add(c.command);
			const k = key(r.to, trace);
			let to = seen.get(k);
			if (to === void 0) {
				if (states.length >= most) {
					whole = false;
					continue;
				}
				seen.set(k, to = states.length);
				states.push({
					state: r.to,
					by: c,
					up: i
				});
			}
			steps.push({
				from: i,
				to,
				...c
			});
		}
		if (o.trace?.length && whole) {
			const leads = new Set(steps.flatMap((q) => q.from === q.to ? [] : [q.from]));
			for (let i = 0; i < states.length; ++i) {
				if (leads.has(i)) continue;
				const tb = m.traceWrong(traceOf(i), true);
				if (tb) return graph({
					why: tb,
					way: way(i)
				});
			}
		}
		return graph(null);
	}
	/** Ways with one step less, with the answer to an earlier effect, or without two steps that need each other
	* @param {readonly Step[]} l @returns {Generator<Step[]>} */
	function* smaller(l) {
		for (let i = l.length; i--;) yield l.toSpliced(i, 1);
		for (const [i, c] of [...l.entries()].reverse()) if (c.wait) yield l.with(i, {
			...c,
			wait: c.wait - 1
		});
		for (let i = l.length; i--;) for (let j = i; j--;) {
			const less = l.toSpliced(i, 1).toSpliced(j, 1);
			yield less;
			yield less.map((c, n) => n >= j && c.wait ? {
				...c,
				wait: c.wait - 1
			} : c);
		}
	}
	/** Far, by chance, where there are too many states to try all. The same seed goes the same way, and each of the `walks` has the next seed
	* @param {Parts} parts @param {Options & { seed?: number, steps?: number, walks?: number }} [o] @returns {import('./index.js').Fuzzed} */
	function fuzz(parts, o = {}) {
		const m = model(parts, o), { seed = 1, steps = 1e3, walks = 1 } = o;
		let refused = 0;
		/** what breaks when these are done one after another, and those that are refused are left out @param {readonly Step[]} l */
		const breaks = (l) => {
			let q = m.start;
			/** @type {import('./index.js').TraceStep[]} */ const tr = o.trace?.length ? [{ to: m.nodeOf(q.slices) }] : [];
			if (o.trace?.length) {
				const tb = m.traceWrong(tr, false);
				if (tb) return tb;
			}
			for (const c of l) {
				const r = m.go(q, c);
				if (r.broken) return r.broken;
				if (r.to) {
					q = r.to;
					if (o.trace?.length) {
						const by = c.command ?? c.effect ?? c.outside;
						tr.push({
							to: m.nodeOf(q.slices),
							...by !== void 0 ? { by } : {}
						});
						const tb = m.traceWrong(tr, false);
						if (tb) return tb;
					}
				}
			}
			return "";
		};
		const first = breaks([]);
		if (first) return {
			tried: 0,
			refused: 0,
			broken: {
				why: first,
				way: []
			}
		};
		for (let w = 0; w < walks; ++w) {
			const rnd = chance(seed + w);
			/** @template T @param {readonly T[]} l */
			const one = (l) => l[Math.floor(rnd() * l.length)];
			let s = m.start, row = 0;
			/** @type {Step[]} */ let way = [];
			/** @type {import('./index.js').TraceStep[]} */ let trace = [{ to: m.nodeOf(s.slices) }];
			for (let n = 0; n < steps; ++n) {
				const waits = m.answers(s);
				if (!m.commands.length && !waits.length) break;
				const q = !m.commands.length || waits.length && rnd() < .4 ? null : one(m.commands);
				const c = q ? {
					command: q.id,
					args: made$1(q.command.input, rnd, (name) => one(m.word(name)) ?? "x")
				} : one(waits);
				if (!c) break;
				const r = m.go(s, c);
				let broken = r.broken || "";
				if (!broken && r.to && o.trace?.length) {
					const by = c.command ?? c.effect ?? c.outside;
					trace.push({
						to: m.nodeOf(r.to.slices),
						...by !== void 0 ? { by } : {}
					});
					broken = m.traceWrong(trace, false);
				}
				if (!broken) {
					if (r.to) {
						s = r.to;
						way.push(c);
						row = 0;
						continue;
					}
					++refused;
					if (++row >= STUCK) {
						s = m.start;
						way = [];
						row = 0;
						trace = trace.slice(0, 1);
					}
					continue;
				}
				way.push(c);
				for (let i = way.length - 2; i >= 0; --i) {
					const less = way.toSpliced(i, 1);
					if (breaks(less)) way = less;
				}
				for (let less = smaller(way).find(breaks); less; less = smaller(way).find(breaks)) way = less;
				return {
					tried: w * steps + n + 1,
					refused,
					broken: {
						why: breaks(way),
						way
					}
				};
			}
		}
		return {
			tried: walks * steps,
			refused,
			broken: null
		};
	}
	/** A graph as things for an atlas: each state feeds those that it leads to (flow.js) @param {ReturnType<typeof explore>} g */
	const asItems = (g) => g.states.map((s) => ({
		id: String(s.id),
		kind: "state",
		name: s.by ? (s.by.command ?? s.by.effect ?? s.by.outside ?? "").replace(/^.*:/, "") : "start",
		note: s.by ? Object.values(s.by.args || {}).join(", ") || (s.by.why ?? "") : "",
		data: {
			state: s.state,
			to: [...new Set(g.steps.filter((q) => q.from === s.id && q.to !== s.id).map((q) => String(q.to)))]
		}
	}));
	// ui/lib/command-graph/help.js
	/** @typedef {import('./index.js').Asked} Asked */
	/** @typedef {import('./index.js').Hint} Hint */
	/** @typedef {import('./index.js').HelpSource} Source */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').AnyCommand} Command */
	/** @typedef {import('./index.js').AnyExample} Example */
	/** @typedef {{ id: string, owner: string, name: string, command: Command, keys?: readonly string[] }} Entry */
	/** @typedef {import('./index.js').Call} Call */
	const MOST$1 = 500;
	const ROW = 3;
	const FAR = 300;
	const PATIENCE = 3;
	/** words that say nothing of what is wanted */
	const EMPTY = new Set("a an the to of in on at it is i me my this that and or for with how do can want would like please some".split(" "));
	/** @param {string} s */
	const words = (s) => (s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\p{N}#]+/gu) || []).map((w) => w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
	/** how near two words are: 1 the same, 0 not at all @param {string} a wanted @param {string} b @param {boolean} [slip] a slip of the pen is forgiven */
	const like = (a, b, slip) => a === b ? 1 : a.length > 2 && b.startsWith(a) ? .7 : b.length > 3 && a.startsWith(b) ? .6 : slip && a.length > 3 && b.length > 3 && near(a, [b]) ? .4 : 0;
	/** how many texts and numbers are in it @param {readonly unknown[]} l @returns {number} */
	const given = (l) => l.reduce((n, v) => n + (v && typeof v === "object" ? given(Object.values(v)) : v === void 0 ? 0 : 1), 0);
	/** an example is checked against the schema of its command when that is registered, and so is plain @param {Example | undefined} x @returns {Json} */
	const argsOf = (x) => x?.args ?? {};
	/** @param {Source} e an engine, or anything else that has commands of this shape
	* @param {{ start?: (ctx: import('./index.js').AnyContext) => readonly Hint[], t?: import('./tongue.js').Tongue }} [o] start: what to offer when nothing was done yet */
	function createHelp(e, o = {}) {
		const t = o.t || tongue();
		/** the words of each command, read once @type {WeakMap<Command, { id: string[], say: [string[], number][], examples: { x: Example, says: string[] }[] }>} */ const read = /* @__PURE__ */ new WeakMap();
		/** @type {Asked[]} */ const asked = [];
		/** hints that somebody does not want to see again @type {Hint[]} */ const quiet = [];
		/** what had been made when each hint that stands was first given, and how much is made by now @type {Map<string, number>} */ let given0 = /* @__PURE__ */ new Map();
		let made0 = 0;
		const stop = e.heard?.((q) => {
			asked.push(q);
			if (q.ok && q.changed && !q.back && !entry(q.command)?.command.goes) ++made0;
			if (asked.length > MOST$1) asked.shift();
		});
		/** @returns {Entry[]} */
		const all = () => [...new Map([...e.registry.commands.values()].filter((q) => q.command.touch !== "inner").map((q) => [q.id, q])).values()];
		const entry = (id, from = "") => e.registry.commands.get(full(from, id)) || e.registry.commands.get(id);
		/** hints of one command, by whole names, and only those that can be done now
		* @param {readonly Hint[] | undefined} l @param {string} from @param {Source} at @returns {Hint[]} */
		const sound = (l, from, at) => (l || []).flatMap((h) => {
			const q = entry(h.command, from);
			if (!q) return [];
			const args = h.args ?? {};
			return (h.ask?.length ? true : at.can(q.id, args)) === true ? [{
				...h,
				command: q.id,
				args,
				label: q.command.label || q.command.doc
			}] : [];
		});
		/** the calls that a command says would make it possible @param {Entry} q @param {Json} args @param {Source} at @returns {Call[]} */
		const needs = (q, args, at) => (q.command.needs?.(at.context(q.owner), args) || []).map(([c, a]) => [entry(c, q.owner)?.id ?? c, a ?? {}]);
		/** What to do first so that this can be done: [] when it can be done now, null when no way was found. What the command says itself is
		* tried first, and then what the engine can try on the side, the shortest way
		* @param {string} id @param {Json} [args] @param {Source} [at] @returns {Call[] | null} */
		function way(id, args = {}, at = e) {
			const q = entry(id);
			if (!q) return null;
			if (at.can(q.id, args) === true) return [];
			/** @param {Source} s @param {Entry} c @param {Json} a @param {number} deep @returns {Call[] | null} */
			const said = (s, c, a, deep) => {
				if (s.can(c.id, a) === true) return [];
				if (!deep) return null;
				/** @type {Call[]} */ const l = [];
				for (const [n, b = {}] of needs(c, a, s)) {
					const need = entry(n), before = need && said(s, need, b, deep - 1);
					if (!before) return null;
					l.push(...before, [n, b]);
					for (const [x, y] of [...before, [n, b]]) if (s.aside) {
						const to = s.aside(x, y);
						if (!to) return null;
						s = to;
					}
				}
				return l.length && (!s.aside || s.can(c.id, a) === true) ? l : null;
			};
			const told = said(at, q, args, 4);
			if (told || !at.aside) return told;
			/** @type {{ s: Source, way: Call[] }[]} */ const l = [{
				s: at,
				way: []
			}], seen = /* @__PURE__ */ new Set([JSON.stringify(at.slices)]);
			const calls = all().filter((c) => c.id !== q.id && !["undo", "redo"].includes(c.id)).flatMap((c) => c.command.input?.required?.length ? (c.command.examples || []).map((x) => [c.id, argsOf(x)]) : [[c.id, {}]]);
			for (const { s, way } of l) for (const c of calls) {
				if (seen.size > FAR) return null;
				const to = s.aside?.(c[0], c[1]), k = to && JSON.stringify(to.slices);
				if (!to || seen.has(k)) continue;
				if (to.can(q.id, args) === true) return [...way, c];
				seen.add(k);
				l.push({
					s: to,
					way: [...way, c]
				});
			}
			return null;
		}
		/** Commands by what a person calls it, best first @param {string} text @param {{ most?: number }} [q] */
		function find(text, { most = 8 } = {}) {
			const want = words(text).filter((w, _, l) => !EMPTY.has(w) || l.length === 1);
			if (!want.length) return [];
			const l = all().map((q) => {
				const had = read.get(q.command);
				if (had) return {
					q,
					...had
				};
				const c = q.command, id = words(q.id), examples = (c.examples || []).map((x) => ({
					x,
					says: words(x.say)
				}));
				const say = [
					[id, 10],
					[words(c.label || ""), 10],
					[(c.words || []).flatMap(words), 9],
					[words(c.doc), 4],
					[examples.flatMap((x) => x.says), 6],
					[Object.entries(c.input?.properties || {}).flatMap(([k, s]) => [
						...words(k),
						...words(s.description || ""),
						...(s.enum || []).flatMap((v) => words(String(v)))
					]), 3]
				];
				read.set(c, {
					id,
					say,
					examples
				});
				return {
					q,
					id,
					say,
					examples
				};
			});
			const best = (w, say, slip = false) => Math.max(0, ...say.map(([l, n]) => n * Math.max(0, ...l.map((v) => like(w, v, slip)))));
			const slips = new Set(want.filter((w) => !l.some((x) => best(w, x.say) > 0)));
			return l.map((x) => {
				const got = want.map((w) => best(w, x.say, slips.has(w))), hits = got.filter(Boolean).length;
				const example = x.examples.map((y) => ({
					x: y.x,
					n: want.filter((w) => y.says.some((v) => like(w, v, slips.has(w)))).length
				})).sort((a, b) => b.n - a.n)[0]?.x;
				return {
					q: x.q,
					hits,
					example,
					score: got.reduce((a, b) => a + b, 0) * hits / want.length + (x.id.join() === want.join() ? 20 : 0) - x.id.length / 10
				};
			}).filter((x) => x.hits && x.score > 1).sort((a, b) => b.score - a.score).slice(0, most).map(({ q, example }) => ({
				id: q.id,
				label: q.command.label || q.command.doc,
				doc: q.command.doc,
				...example && { example }
			}));
		}
		/** All that there is to say of one: what it takes, with an example, and whether it can be done now, and if not, why and what to do first
		* @param {string} id @param {Json} [args] @returns {import('./index.js').About | null} */
		function about(id, args) {
			const q = entry(id);
			if (!q) return null;
			const c = q.command, s = c.input, example = c.examples?.[0], a = args ?? argsOf(example), can = e.can(q.id, a);
			const takes = Object.entries(s?.properties || {}).map(([name, p]) => ({
				name,
				needed: !!s?.required?.includes(name),
				says: p.description || "",
				takes: p.enum ? p.enum.map(String).join(", ") : [
					p.type || "any",
					p.minimum === void 0 ? "" : t`from ${p.minimum}`,
					p.maximum === void 0 ? "" : t`to ${p.maximum}`
				].filter(Boolean).join(" "),
				...p.default !== void 0 && { otherwise: p.default }
			}));
			return {
				id: q.id,
				label: c.label || c.doc,
				doc: c.doc,
				keys: q.keys || [],
				takes,
				examples: c.examples || [],
				can: can === true,
				...can !== true && {
					why: can,
					way: way(q.id, a)
				}
			};
		}
		/** What to do now, best first, each with why: how to get to what was refused just now, what goes with what was done, then what the parts
		* see in how it all stands. Only what can be done, and what was done just now only where its own `next` says it again. peek: nobody reads it, so it is not passed over either
		* @param {{ most?: number, peek?: boolean }} [q] @returns {Hint[]} */
		function next({ most = 3, peek = false } = {}) {
			const last = asked.at(-1), done = asked.findLast((q) => q.ok && !q.back), l = [];
			if (last && !last.ok) {
				const first = way(last.command, last.args)?.[0], q = entry(last.command);
				if (first) l.push(...sound([{
					command: first[0],
					args: first[1] ?? {},
					why: t`Then ${q?.command.label || last.command} can be done`
				}], "", e));
				if (!q) for (const x of find(last.command.replace(/[.:]/g, " "), { most: 2 })) l.push({
					command: x.id,
					args: argsOf(x.example),
					ask: entry(x.id)?.command.input?.required || [],
					label: x.label,
					why: t`There is no command ${last.command}`
				});
			}
			const row = repeats(asked).at(-1);
			if (row && row.end === asked.length) for (const c of row.instead) {
				const q = entry(c);
				if (q) l.push({
					command: q.id,
					args: {},
					ask: q.command.input?.required || [],
					label: q.command.label || q.command.doc,
					why: t`It does ${row.times} of those at once`
				});
			}
			const q = done && entry(done.command);
			const own = q ? sound(q.command.next?.(e.context(q.owner), done.args ?? {}), q.owner, e) : [];
			if (q) l.push(...own);
			else l.push(...sound(o.start?.(e.context("")), "", e));
			for (const p of [...e.parts || []].sort((a, b) => Number(b.name === q?.owner) - Number(a.name === q?.owner))) l.push(...sound(p.hints?.(e.context(p.name)), p.name, e));
			const is = (a, b) => a.command === b.command && same(JSON.parse(JSON.stringify(a.args ?? {})), JSON.parse(JSON.stringify(b.args ?? {})));
			const good = l.filter((h, i) => (own.includes(h) || !(done && is(h, done))) && !quiet.some((x) => is(h, x)) && l.findIndex((x) => is(h, x)) === i);
			const key = (h) => h.command + JSON.stringify(h.args ?? {}), standing = new Map(good.map((h) => [key(h), given0.get(key(h))]));
			given0 = new Map([...standing].flatMap(([k, v]) => v === void 0 ? [] : [[k, v]]));
			const out = good.filter((h) => made0 - (standing.get(key(h)) ?? made0) < PATIENCE).slice(0, most);
			if (!peek) {
				for (const h of out) if (!given0.has(key(h))) given0.set(key(h), made0);
			}
			return out;
		}
		/** the same again and again, with nothing between but going about @param {readonly Asked[]} l */
		function repeats(l) {
			const out = [];
			let command = "", times = 0, end = 0;
			const close = () => {
				if (times >= ROW) out.push({
					command,
					times,
					end,
					instead: all().filter((q) => q.command.spares?.some((s) => (entry(s, q.owner)?.id ?? s) === command)).map((q) => q.id)
				});
			};
			for (const [i, q] of l.entries()) {
				if (!q.ok || entry(q.command)?.command.goes) continue;
				if (q.command !== command) {
					close();
					command = q.command;
					times = 0;
				}
				++times;
				end = i + 1;
			}
			close();
			return out;
		}
		/** Where the work went: of all that was asked, what made something, what only went somewhere, what was refused, did nothing or was taken
		* back, how much had to be given, and what would have spared it @param {readonly Asked[]} [l] @returns {import('./index.js').Friction} */
		function friction(l = asked) {
			const goes = (q) => !!entry(q.command)?.command.goes, back = l.filter((q) => q.ok && q.back).length;
			const made = l.filter((q) => q.ok && !q.back && !goes(q) && q.changed).length, went = l.filter((q) => q.ok && goes(q)).length, refused = l.filter((q) => !q.ok);
			const why = {};
			for (const q of refused) {
				const k = `${q.command}: ${q.why || t`no reason was given`}`;
				why[k] = (why[k] || 0) + 1;
			}
			return {
				asked: l.length,
				made,
				went,
				refused: refused.length,
				nothing: l.length - made - went - refused.length - back,
				back,
				given: given(l.map((q) => q.args)),
				why,
				again: repeats(l).map(({ end: _, ...q }) => q).sort((a, b) => b.times - a.times)
			};
		}
		return {
			find,
			about,
			way,
			next,
			friction,
			asked,
			/** not this one again */ hush: (h) => {
				quiet.push(h);
			},
			/** the next one begins at nothing */ clear: () => {
				asked.length = 0;
				given0.clear();
			},
			close: () => {
				stop?.();
			}
		};
	}
	/** Is the help right? In every state that the commands bring about: each hint has a why and can be done somewhere where it is given, what a command needs does make it
	* possible, and each example can be done somewhere @param {readonly import('./index.js').AnyPart[]} parts @param {import('./index.js').WalkOptions} [o] @returns {{ whole: boolean, wrong: string[] }} */
	function vouch(parts, o = {}) {
		const g = explore(parts, o), e = createEngine({
			...o.engine,
			parts,
			still: true
		}), wrong = /* @__PURE__ */ new Set(), shown = /* @__PURE__ */ new Set(), hints = /* @__PURE__ */ new Map();
		if (g.broken) return {
			whole: false,
			wrong: [g.broken.why]
		};
		const all = [...new Map([...e.registry.commands.values()].map((q) => [q.id, q])).values()].filter((q) => q.command.touch !== "inner");
		const check = (at, from, owner, l) => {
			for (const h of l || []) {
				const q = e.registry.find(h.command, owner);
				if (!q) {
					wrong.add(`${from} has a hint to ${h.command}, which is no command`);
					continue;
				}
				if (!h.why) wrong.add(`${from} does not say why ${q.id}`);
				const can = h.ask?.length ? true : at.can(q.id, h.args ?? {}), k = `${from} has a hint to ${q.id} ${JSON.stringify(h.args ?? {})}`;
				if (hints.get(k) !== true) hints.set(k, can);
			}
		};
		for (const s of g.states) {
			const at = e.from(s.state);
			for (const p of parts) check(at, p.name, p.name, p.hints?.(at.context(p.name)));
			for (const q of all) for (const x of q.command.examples || []) {
				if (at.can(q.id, argsOf(x)) === true) {
					shown.add(q.id + x.say);
					continue;
				}
				/** @type {Source | null} */ let to = at;
				const l = q.command.needs?.(at.context(q.owner), x.args) || [];
				for (const [c, a] of l) to = to?.aside?.(e.registry.find(c, q.owner)?.id ?? c, a) ?? null;
				if (l.length && to?.can(q.id, argsOf(x)) !== true) wrong.add(`${q.id} needs ${l.map((c) => c[0]).join(", ")}, and then it cannot be done`);
			}
		}
		for (const c of g.steps) {
			const q = c.command && e.registry.find(c.command, "");
			if (q) {
				const s = g.states[c.to];
				if (!s) continue;
				const at = e.from(s.state);
				check(at, q.id, q.owner, q.command.next?.(at.context(q.owner), c.args ?? {}));
			}
		}
		for (const q of all) for (const x of q.command.examples || []) if (!shown.has(q.id + x.say)) wrong.add(`${q.id} has an example that can be done in no state: ${x.say}`);
		for (const [k, can] of hints) if (can !== true) wrong.add(`${k} that can never be done: ${can}`);
		return {
			whole: g.whole,
			wrong: [...wrong]
		};
	}
	// ui/lib/command-graph/clusters.js
	/** @typedef {{ id: string }} ClusterVertex */
	/** @typedef {{ from: string, to: string, weight?: number }} ClusterEdge */
	/** @typedef {{ id: number, vertices: string[], internalEdges: number, externalEdges: number }} Cluster */
	/** @typedef {{ clusters: Cluster[], membership: Record<string, number>, cutEdges: number, totalEdges: number, modularity: number }} ClusterResult */
	/**
	* Find weakly connected components of an undirected/directed graph.
	* @param {readonly (string | ClusterVertex)[]} vertices
	* @param {readonly ClusterEdge[]} edges
	* @returns {string[][]}
	*/
	function connectedComponents(vertices, edges) {
		const ids = vertices.map((v) => typeof v === "string" ? v : v.id);
		/** @type {Map<string, string[]>} */ const adj = new Map(ids.map((id) => [id, []]));
		for (const e of edges) {
			if (!adj.has(e.from) || !adj.has(e.to)) continue;
			adj.get(e.from)?.push(e.to);
			adj.get(e.to)?.push(e.from);
		}
		/** @type {Set<string>} */ const seen = /* @__PURE__ */ new Set();
		/** @type {string[][]} */ const groups = [];
		for (const id of ids) {
			if (seen.has(id)) continue;
			/** @type {string[]} */ const comp = [];
			const stack = [id];
			seen.add(id);
			while (stack.length > 0) {
				const cur = stack.pop();
				comp.push(cur);
				for (const next of adj.get(cur) ?? []) if (!seen.has(next)) {
					seen.add(next);
					stack.push(next);
				}
			}
			comp.sort();
			groups.push(comp);
		}
		groups.sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? ""));
		return groups;
	}
	/** A smaller difference than this is rounding, and moves nothing. */
	const EPSILON = 1e-9;
	/** @param {ArrayLike<number>} list @param {number} i */
	const num = (list, i) => list[i];
	/**
	* Louvain community detection: each vertex joins the neighboring group that raises modularity most, then every
	* group becomes one vertex and the same is done again. When no group moves, single vertices are tried once more from
	* where they are now, until none of those moves either. Vertices are visited in index order and ties go to the lowest
	* group, so the same graph always gives the same groups.
	* @param {readonly Map<number, number>[]} links weight to each neighbor, in both directions, without self-links
	* @param {number} maxIterations passes over the vertices at each level
	* @returns {number[]} the group of each vertex
	*/
	function louvain(links, maxIterations) {
		const degrees = links.map((nbrs) => [...nbrs.values()].reduce((a, b) => a + b, 0));
		const twoM = degrees.reduce((a, b) => a + b, 0);
		const alone = links.map((_, i) => i);
		if (twoM <= 0) return alone;
		let adj = links;
		let degree = degrees;
		/** where each vertex of this level begins */ let group = alone;
		/** the vertex of this level that each vertex of the graph is in */ let member = alone;
		for (;;) {
			group = [...group];
			/** @type {number[]} */ const total = adj.map(() => 0);
			group.forEach((c, i) => {
				total[c] = num(total, c) + num(degree, i);
			});
			const at = group;
			let moved = false;
			for (let iter = 0; iter < maxIterations; iter++) {
				let changed = false;
				adj.forEach((nbrs, i) => {
					const own = num(at, i);
					const k = num(degree, i);
					/** @type {Map<number, number>} */ const pull = /* @__PURE__ */ new Map([[own, 0]]);
					for (const [j, w] of nbrs) pull.set(num(at, j), (pull.get(num(at, j)) ?? 0) + w);
					total[own] = num(total, own) - k;
					const gain = (c) => (pull.get(c) ?? 0) - k * num(total, c) / twoM;
					let best = own;
					let most = gain(own);
					for (const c of [...pull.keys()].sort((a, b) => a - b)) {
						const g = gain(c);
						if (g > most + EPSILON) {
							most = g;
							best = c;
						}
					}
					total[best] = num(total, best) + k;
					if (best !== own) {
						at[i] = best;
						changed = true;
					}
				});
				if (!changed) break;
				moved = true;
			}
			if (!moved) {
				if (adj === links) return group;
				adj = links;
				degree = degrees;
				group = member;
				member = alone;
				continue;
			}
			/** @type {Map<number, number>} */ const index = /* @__PURE__ */ new Map();
			for (const c of group) if (!index.has(c)) index.set(c, index.size);
			const next = group.map((c) => index.get(c));
			/** @type {Map<number, number>[]} */ const joined = Array.from(index, () => /* @__PURE__ */ new Map());
			/** @type {number[]} */ const sums = Array.from(index, () => 0);
			adj.forEach((nbrs, i) => {
				const a = num(next, i);
				const row = joined[a];
				sums[a] = num(sums, a) + num(degree, i);
				for (const [j, w] of nbrs) {
					const b = num(next, j);
					if (a !== b) row.set(b, (row.get(b) ?? 0) + w);
				}
			});
			member = member.map((c) => num(next, c));
			adj = joined;
			degree = sums;
			group = joined.map((_, i) => i);
		}
	}
	/**
	* Cluster a Map deterministically by modularity (Louvain; zero random seed, reproducible output whatever the order
	* of vertices and edges). Every cluster is connected. Edges without a positive weight are counted but pull nothing together.
	* @param {readonly (string | ClusterVertex)[]} vertices
	* @param {readonly ClusterEdge[]} edges
	* @param {{ maxIterations?: number }} [opts] passes over the vertices at each level (20)
	* @returns {ClusterResult}
	*/
	function clusterMap(vertices, edges, opts = {}) {
		const maxIterations = opts.maxIterations ?? 20;
		const ids = [...new Set(vertices.map((v) => typeof v === "string" ? v : v.id))].sort();
		const at = new Map(ids.map((id, i) => [id, i]));
		/** @type {Map<number, number>[]} */ const links = ids.map(() => /* @__PURE__ */ new Map());
		/** @type {ClusterEdge[]} */ const pulling = [];
		let totalWeight = 0;
		let totalEdges = 0;
		for (const e of edges) {
			const a = at.get(e.from);
			const b = at.get(e.to);
			if (a === b || a === void 0 || b === void 0) continue;
			const w = e.weight ?? 1;
			totalWeight += w;
			totalEdges++;
			if (!(w > 0)) continue;
			links[a]?.set(b, (links[a]?.get(b) ?? 0) + w);
			links[b]?.set(a, (links[b]?.get(a) ?? 0) + w);
			pulling.push(e);
		}
		const group = louvain(links, maxIterations);
		const groupOf = (id) => group[at.get(id)];
		const ordered = connectedComponents(ids, pulling.filter((e) => groupOf(e.from) === groupOf(e.to)));
		/** @type {Record<string, number>} */ const membership = {};
		/** @type {Cluster[]} */ const clusters = ordered.map((verts, idx) => {
			for (const v of verts) membership[v] = idx;
			return {
				id: idx,
				vertices: verts,
				internalEdges: 0,
				externalEdges: 0
			};
		});
		let cutEdges = 0;
		/** @type {Map<number, number>} */ const degreeSum = /* @__PURE__ */ new Map();
		/** @type {Map<number, number>} */ const innerWeight = /* @__PURE__ */ new Map();
		for (const e of edges) {
			if (e.from === e.to || !at.has(e.from) || !at.has(e.to)) continue;
			const ca = membership[e.from];
			const cb = membership[e.to];
			const w = e.weight ?? 1;
			degreeSum.set(ca, (degreeSum.get(ca) ?? 0) + w);
			degreeSum.set(cb, (degreeSum.get(cb) ?? 0) + w);
			if (ca === cb) {
				/** @type {Cluster} */ clusters[ca].internalEdges++;
				innerWeight.set(ca, (innerWeight.get(ca) ?? 0) + w);
			} else {
				cutEdges++;
				/** @type {Cluster} */ clusters[ca].externalEdges++;
				/** @type {Cluster} */ clusters[cb].externalEdges++;
			}
		}
		let modularity = 0;
		if (totalWeight > 0) {
			const twoM = 2 * totalWeight;
			for (const c of clusters) {
				const inC = innerWeight.get(c.id) ?? 0;
				const degC = degreeSum.get(c.id) ?? 0;
				modularity += inC / totalWeight - (degC / twoM) ** 2;
			}
		}
		return {
			clusters,
			membership,
			cutEdges,
			totalEdges,
			modularity: Math.round(modularity * 1e4) / 1e4
		};
	}
	// ui/lib/command-graph/sweep.js
	/** @typedef {import('./index.js').AnyPart} Part */
	/** @typedef {import('./index.js').Call} Call */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').Schema} Schema */
	/** @typedef {import('./index.js').HelpSource} HelpSource */
	/** @typedef {import('./index.js').SweepOptions} SweepOptions */
	/** @typedef {import('./index.js').SweepDefect} SweepDefect */
	/** @typedef {import('./index.js').SweepReport} SweepReport */
	const SAMPLES = 4;
	const SAMPLE_WORDS = ["a", "b"];
	/** Generate a small bounded list of valid candidate arguments for a schema.
	* @param {Schema | undefined} s @param {(name: string) => readonly (string | number)[] | undefined} named @param {string} [name] @returns {Json[]} */
	function sampleArgs(s, named, name = "") {
		if (!s) return [{}];
		if (s.enum?.length) return [...s.enum.slice(0, SAMPLES)];
		if (s.type === "boolean") return [true, false];
		if (s.type === "string") {
			const l = named(name)?.filter((v) => typeof v === "string");
			return l?.length ? l.slice(0, SAMPLES) : [...SAMPLE_WORDS];
		}
		if (s.type === "number" || s.type === "integer") {
			const l = named(name)?.filter((v) => typeof v === "number");
			if (l?.length) return l.slice(0, SAMPLES);
			const [least, most] = range(s);
			const over = s.exclusiveMinimum;
			let lo = least ?? Math.min(0, (most ?? 1) - 1);
			const hi = most ?? Math.max(1, lo + 1);
			if (s.type === "number" && over !== void 0 && lo <= over) lo = over + (hi - over) / 2;
			return lo === hi ? [lo] : [lo, hi];
		}
		if (s.type === "array") {
			const inner = sampleArgs(s.items, named, name)[0];
			return inner === void 0 ? [[]] : [[inner], []];
		}
		if (s.type === "object") {
			const props = Object.entries(s.properties || {});
			const req = new Set(s.required || []);
			if (!req.size) return [{}];
			/** @type {Record<string, Json>} */ const base = {};
			for (const [k, prop] of props) {
				if (!req.has(k)) continue;
				base[k] = prop.default !== void 0 ? prop.default : sampleArgs(prop, named, k)[0] ?? null;
			}
			return [base];
		}
		return [null];
	}
	/** What a command is tried with: its examples, nothing where nothing is required, and where neither is there some inputs that its schema has
	* @param {Pick<import('./index.js').Command, 'examples' | 'input'>} command @param {(name: string) => readonly (string | number)[] | undefined} [named] @returns {Json[]} */
	function argsFor(command, named = () => void 0) {
		/** @type {Json[]} */ const out = [];
		for (const ex of command.examples || []) out.push(ex.args ?? {});
		if ((!command.input || command.input.type === "object" && !command.input.required?.length) && !out.some((a) => same(a, {}))) out.unshift({});
		if (!out.length) out.push(...sampleArgs(command.input, named));
		return out;
	}
	/** Reach every reachable public command using bounded BFS and `needs()` prerequisite chaining.
	* Accepts either a list of `Part`s (runs a clean checked engine) or a live `Engine` / `HelpSource`
	* (non-mutating, explored strictly through `aside()`).
	* @param {readonly Part[] | HelpSource} target
	* @param {SweepOptions} [options] @returns {SweepReport} */
	function sweep(target, options = {}) {
		const { words, only, maxStates = 500, maxDepth = 12, actor, engine } = options;
		/** @type {string[]} */ const engineFaults = [];
		const owned = Array.isArray(target) ? createEngine({
			...engine,
			parts: target,
			still: true,
			check: true,
			fault: (f) => engineFaults.push(`${f.at}: ${f.found}`)
		}) : null;
		const root = owned ? owned.from(owned.slices) : target;
		const named = (n) => words?.[n];
		const entries = [...new Map([...root.registry.commands.values()].filter((q) => q.command.touch !== "inner" && !["undo", "redo"].includes(q.id) && roleAllowed(q.command.roles, actor) && (!only || only(q.id))).map((q) => [q.id, q])).values()];
		const byId = new Map(entries.map((q) => [q.id, q]));
		const candidates = new Map(entries.map((q) => [q.id, argsFor(q.command, named)]));
		/** @type {Set<string>} */ const reached = /* @__PURE__ */ new Set();
		/** @type {Set<string>} */ const hadEffect = /* @__PURE__ */ new Set();
		/** @type {Map<string, Call[]>} */ const silentWay = /* @__PURE__ */ new Map();
		/** @type {SweepDefect[]} */ const defects = [];
		/** @type {Set<string>} */ const defectKeys = /* @__PURE__ */ new Set();
		/** @param {SweepDefect} d */
		const record = (d) => {
			const key = `${d.command}\0${d.kind}\0${d.why}`;
			if (!defectKeys.has(key)) {
				defectKeys.add(key);
				defects.push(d);
			}
		};
		/** @type {{ src: HelpSource, way: Call[] }[]} */
		const queue = [{
			src: root,
			way: []
		}];
		/** @type {Set<string>} */ const seen = /* @__PURE__ */ new Set([JSON.stringify(root.slices ?? {})]);
		/** Try running one call from a state, recording defects and returning the next state if it succeeded.
		* @param {HelpSource} src @param {Call[]} way @param {typeof entries[number]} q @param {Json} args */
		function attempt(src, way, q, args) {
			engineFaults.length = 0;
			if (owned) owned.after(src.slices, q.id, args, false);
			if (engineFaults[0]) {
				record({
					command: q.id,
					kind: "crash",
					why: engineFaults[0],
					way: [...way, [q.id, args]]
				});
				return null;
			}
			/** @type {true | string} */ let ok;
			try {
				ok = src.can(q.id, args);
			} catch (err) {
				record({
					command: q.id,
					kind: "crash",
					why: String(err),
					way: [...way, [q.id, args]]
				});
				return null;
			}
			if (engineFaults[0]) {
				record({
					command: q.id,
					kind: "crash",
					why: engineFaults[0],
					way: [...way, [q.id, args]]
				});
				return null;
			}
			if (ok !== true) return null;
			engineFaults.length = 0;
			/** @type {HelpSource | null} */ let next = null;
			try {
				next = src.aside?.(q.id, args) ?? null;
			} catch (err) {
				record({
					command: q.id,
					kind: "crash",
					why: String(err),
					way: [...way, [q.id, args]]
				});
				return null;
			}
			if (engineFaults[0]) {
				record({
					command: q.id,
					kind: "crash",
					why: engineFaults[0],
					way: [...way, [q.id, args]]
				});
				return null;
			}
			if (!next) {
				record({
					command: q.id,
					kind: "offered-refused",
					why: `${q.id} reported can() === true but refused to run`,
					way: [...way, [q.id, args]]
				});
				return null;
			}
			reached.add(q.id);
			if (q.command.goes || !same(src.slices, next.slices)) hadEffect.add(q.id);
			else if (!hadEffect.has(q.id)) {
				const p = src.preview?.(q.id, args);
				if (!!(p?.ok && (p.said || p.later.length || p.changes.length))) hadEffect.add(q.id);
				else if (!silentWay.has(q.id)) silentWay.set(q.id, [...way, [q.id, args]]);
			}
			return next;
		}
		/** Follow declared `needs()` prerequisites recursively up to `depth` to unlock an unreached command.
		* @param {HelpSource} src @param {Call[]} way @param {typeof entries[number]} q @param {Json} args @param {number} depth @returns {{ src: HelpSource, way: Call[] } | null} */
		function unlock(src, way, q, args, depth) {
			if (depth <= 0) return null;
			/** @type {readonly Call[]} */ let needed = [];
			try {
				needed = q.command.needs?.(src.context(q.owner), args) || [];
			} catch (err) {
				record({
					command: q.id,
					kind: "crash",
					why: `needs() threw: ${String(err)}`,
					way
				});
				return null;
			}
			if (!needed.length) return null;
			let cur = src;
			let curWay = way;
			for (const [rawId, rawArgs = {}] of needed) {
				const id = cur.registry.commands.get(full(q.owner, rawId))?.id ?? rawId;
				const entry = byId.get(id) ?? cur.registry.commands.get(id);
				if (!entry) return null;
				if (cur.can(entry.id, rawArgs) !== true) {
					const pre = unlock(cur, curWay, entry, rawArgs, depth - 1);
					if (!pre) return null;
					cur = pre.src;
					curWay = pre.way;
				}
				const next = cur.aside?.(entry.id, rawArgs) ?? null;
				if (!next) return null;
				cur = next;
				curWay = [...curWay, [entry.id, rawArgs]];
				if (byId.has(entry.id)) reached.add(entry.id);
			}
			return {
				src: cur,
				way: curWay
			};
		}
		for (let i = 0; i < queue.length; ++i) {
			const item = queue[i];
			if (item.way.length >= maxDepth) continue;
			for (const q of entries) {
				const list = candidates.get(q.id) ?? [{}];
				for (const args of list) {
					let next = attempt(item.src, item.way, q, args);
					let nextWay = [...item.way, [q.id, args]];
					if (!next && !reached.has(q.id) && q.command.needs) {
						const unlocked = unlock(item.src, item.way, q, args, 4);
						if (unlocked) {
							next = attempt(unlocked.src, unlocked.way, q, args);
							nextWay = [...unlocked.way, [q.id, args]];
						}
					}
					if (!next) continue;
					const key = JSON.stringify(next.slices ?? {});
					if (!seen.has(key) && seen.size < maxStates) {
						seen.add(key);
						queue.push({
							src: next,
							way: nextWay
						});
					}
				}
			}
		}
		for (const [id, way] of silentWay) if (!hadEffect.has(id)) record({
			command: id,
			kind: "silent",
			why: `${id} succeeded without changing state, saying anything, or starting an effect`,
			way
		});
		const allIds = entries.map((q) => q.id);
		return {
			total: allIds.length,
			reached: allIds.filter((id) => reached.has(id)),
			unreached: allIds.filter((id) => !reached.has(id)),
			defects,
			statesVisited: seen.size
		};
	}
	// ui/lib/command-graph/paths.js
	/** @import { Call, FindPathsOptions, Goal, GoalPath, GoalPathsOptions, HelpSource, JsonObject, PathEdge, Route } from './index.js' */
	const ANY$1 = "*";
	const STOP = new Set("a an and any are as at be been being but by can could did do does doing done for from get gets getting go going got had has have having here how i if in into is it its just let like make makes me more most my need needs no not now of on one or our out over please should show so some still than that the their them then there these they thing things this those to too up us want was we were what when where which who whom whose why will with would you your".split(" "));
	/** @type {Record<string, string>} */
	const DEFAULT_SYNONYMS = {
		sign: "approv",
		accept: "approv",
		signoff: "approv",
		ok: "approv",
		okay: "approv",
		finish: "complet",
		close: "complet",
		ship: "releas",
		launch: "releas",
		live: "releas",
		bin: "cancel",
		drop: "cancel",
		reject: "declin",
		refus: "declin"
	};
	/** @param {string} w @returns {string} */
	function stem(w) {
		let s = w.toLowerCase().replace(/['’]s$/, "");
		if (s.length > 4) s = s.replace(/ies$/, "y").replace(/(ations?|ments?|ings?|edly|ed|als?|ers?|es|s|e)$/, (end, _g, at) => at >= 3 ? "" : end);
		if (s.length > 3) s = s.replace(/([^aeiouls])\1$/, "$1").replace(/([a-z]{3})ll$/, "$1l").replace(/e$/, "");
		return s;
	}
	/** @param {string} text @param {Record<string, string>} synonyms */
	function tokens(text, synonyms) {
		const raw = text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
		return [...new Set(raw.filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w))).map((w) => {
			const st = stem(w);
			return synonyms[st] ?? st;
		}))];
	}
	/** Count role handoffs and blocked edges along a candidate route.
	* @template {PathEdge} E
	* @param {readonly E[]} edges @param {string | readonly string[] | undefined} actor */
	function summarizeRoute(edges, actor) {
		let handoffs = 0;
		/** @type {string[] | null} */ let prevRoles = null;
		/** @type {string[]} */ const blocked = [];
		for (const e of edges) {
			const allowed = roleAllowed(e.roles, actor);
			if (e.can === false || !e.auto && !e.anyone && !allowed) blocked.push(e.id);
			if (e.auto) continue;
			const cur = e.anyone ? [ANY$1] : e.roles ? [...e.roles] : [];
			if (cur.length) {
				if (prevRoles && prevRoles.length && !cur.some((r) => prevRoles?.includes(r))) handoffs++;
				prevRoles = cur;
			}
		}
		return {
			handoffs,
			blocked
		};
	}
	/** Find up to `most` shortest simple paths through a directed graph of command/transition edges.
	* Supports vertex goals, vertex sets, or custom edge/destination predicates, custom weights,
	* and optional actor role filtering (`allowHandoffs: false`).
	* @template {PathEdge} [E=PathEdge]
	* @param {readonly E[]} edges @param {FindPathsOptions<E>} options @returns {Route<E>[]} */
	function findPaths(edges, options) {
		const { from, goal, most = 1, maxSteps = 32, actor, allowHandoffs = true, nonEmpty = false, weight } = options;
		if (most <= 0) return [];
		const isGoalFn = typeof goal === "function";
		const goalSet = isGoalFn ? null : new Set(typeof goal === "string" ? [goal] : goal);
		if (!isGoalFn && !nonEmpty && goalSet?.has(from)) return [{
			vertices: [from],
			edges: [],
			cost: 0,
			handoffs: 0,
			blocked: []
		}];
		/** @type {Map<string, { edge: E, index: number }[]>} */ const out = /* @__PURE__ */ new Map();
		for (const edge of edges) {
			if (!allowHandoffs && !edge.auto && !edge.anyone && !roleAllowed(edge.roles, actor)) continue;
			const list = out.get(edge.from);
			if (list) list.push({
				edge,
				index: list.length
			});
			else out.set(edge.from, [{
				edge,
				index: 0
			}]);
		}
		/** @param {E} edge @param {number} index */
		const edgeCost = (edge, index) => {
			const c = weight ? weight(edge, index) : edge.weight ?? 1;
			return Number.isFinite(c) && c >= 0 ? c : 1;
		};
		/** @param {E} edge */
		const matches = (edge) => isGoalFn ? goal(edge, edge.to) : Boolean(goalSet?.has(edge.to));
		if (most === 1) {
			/** @type {Map<string, { d: number, vertices: string[], edges: E[] }>} */
			const best = /* @__PURE__ */ new Map([[from, {
				d: 0,
				vertices: [from],
				edges: []
			}]]);
			const open = [from];
			/** @type {{ d: number, vertices: string[], edges: E[] } | null} */ let found = null;
			while (open.length) {
				open.sort((a, b) => (best.get(a)?.d ?? 1e400) - (best.get(b)?.d ?? 1e400));
				const at = open.shift();
				const here = best.get(at);
				if (found && here.d >= found.d) break;
				if (here.edges.length >= maxSteps) continue;
				for (const { edge, index } of out.get(at) ?? []) {
					const d = here.d + edgeCost(edge, index);
					const nextEdges = [...here.edges, edge];
					const nextVertices = [...here.vertices, edge.to];
					if (matches(edge)) {
						if (!found || d < found.d) found = {
							d,
							vertices: nextVertices,
							edges: nextEdges
						};
						continue;
					}
					const had = best.get(edge.to);
					if (had && had.d <= d) continue;
					best.set(edge.to, {
						d,
						vertices: nextVertices,
						edges: nextEdges
					});
					if (!open.includes(edge.to)) open.push(edge.to);
				}
			}
			if (!found) return [];
			const { handoffs, blocked } = summarizeRoute(found.edges, actor);
			return [{
				vertices: found.vertices,
				edges: found.edges,
				cost: found.d,
				handoffs,
				blocked
			}];
		}
		/** @type {{ d: number, at: string, vertices: string[], edges: E[], seen: Set<string> }[]} */
		const queue = [{
			d: 0,
			at: from,
			vertices: [from],
			edges: [],
			seen: /* @__PURE__ */ new Set([from])
		}];
		/** @type {Route<E>[]} */ const routes = [];
		/** @type {Set<string>} */ const emitted = /* @__PURE__ */ new Set();
		const MAX_POP = Math.max(4e3, most * 400);
		let popped = 0;
		while (queue.length && routes.length < most && ++popped <= MAX_POP) {
			queue.sort((a, b) => a.d - b.d || a.edges.length - b.edges.length);
			const cur = queue.shift();
			if (cur.edges.length >= maxSteps) continue;
			for (const { edge, index } of out.get(cur.at) ?? []) {
				const d = cur.d + edgeCost(edge, index);
				const nextEdges = [...cur.edges, edge];
				const nextVertices = [...cur.vertices, edge.to];
				if (matches(edge)) {
					const sig = nextEdges.map((e) => e.id).join("\0");
					if (!emitted.has(sig)) {
						emitted.add(sig);
						const { handoffs, blocked } = summarizeRoute(nextEdges, actor);
						routes.push({
							vertices: nextVertices,
							edges: nextEdges,
							cost: d,
							handoffs,
							blocked
						});
					}
					continue;
				}
				if (cur.seen.has(edge.to)) continue;
				const seen = new Set(cur.seen);
				seen.add(edge.to);
				queue.push({
					d,
					at: edge.to,
					vertices: nextVertices,
					edges: nextEdges,
					seen
				});
			}
		}
		return routes.sort((a, b) => a.cost - b.cost || a.edges.length - b.edges.length).slice(0, most);
	}
	/** Search a live Engine / HelpSource for up to `most` shortest valid command paths reaching a Goal predicate.
	* Uses `aside()` so the source engine is never mutated.
	* @param {HelpSource} source @param {Goal | ((slices: Readonly<Record<string, JsonObject>>) => boolean)} goal
	* @param {GoalPathsOptions} [options] @returns {GoalPath[]} */
	function goalPaths(source, goal, options = {}) {
		const done = typeof goal === "function" ? goal : goal.done;
		if (!done) return [];
		const { most = 3, maxStates = 500, maxDepth = 12, actor, weight, calls: more = [] } = options;
		const startSlices = source.slices ?? {};
		if (done(startSlices)) return [{
			steps: [],
			cost: 0,
			slices: startSlices
		}];
		if (!source.aside) return [];
		const entries = [...new Map([...source.registry.commands.values()].filter((q) => q.command.touch !== "inner" && !["undo", "redo"].includes(q.id) && roleAllowed(q.command.roles, actor)).map((q) => [q.id, q])).values()];
		const shown = entries.flatMap((q) => argsFor(q.command).map((args) => [q.id, args])), ids = new Set(entries.map((q) => q.id));
		const calls = [...new Map([...shown, ...more.filter((c) => ids.has(c[0]))].map((c) => [JSON.stringify([c[0], c[1] ?? {}]), c])).values()];
		/** whether a way that was found is this one with idle steps left out @param {readonly Call[]} steps */
		const idle = (steps) => {
			const l = steps.map((c) => JSON.stringify(c));
			return found.some((f) => {
				let n = 0;
				for (const c of l) if (c === JSON.stringify(f.steps[n])) ++n;
				return n === f.steps.length;
			});
		};
		/** @typedef {{ cost: number, src: HelpSource, steps: Call[], been: readonly string[], done: boolean }} Way */
		const start = JSON.stringify(startSlices);
		/** @type {Way[]} */ const queue = [{
			cost: 0,
			src: source,
			steps: [],
			been: [start],
			done: false
		}];
		/** how often each state was gone on from: as often as there are ways to find, because two ways can meet and part again */
		/** @type {Map<string, number>} */ const seen = /* @__PURE__ */ new Map();
		/** @type {GoalPath[]} */ const found = [];
		const take = (w) => {
			if (!idle(w.steps)) found.push({
				steps: w.steps,
				cost: w.cost,
				slices: w.src.slices ?? {}
			});
		};
		while (queue.length && found.length < most) {
			queue.sort((a, b) => a.cost - b.cost || Number(b.done) - Number(a.done) || a.steps.length - b.steps.length);
			const cur = queue.shift();
			if (cur.done) {
				take(cur);
				continue;
			}
			const at = cur.been.at(-1) ?? start, times = seen.get(at) ?? 0;
			if (times >= most || !times && seen.size >= maxStates) continue;
			seen.set(at, times + 1);
			if (cur.steps.length >= maxDepth) continue;
			for (const c of calls) {
				const to = cur.src.aside?.(c[0], c[1]);
				if (!to) continue;
				const nextSlices = to.slices ?? {};
				const stepCost = weight ? weight(c) : 1;
				const cost = cur.cost + (Number.isFinite(stepCost) && stepCost >= 0 ? stepCost : 1), steps = [...cur.steps, c];
				if (done(nextSlices)) {
					if (weight) queue.push({
						cost,
						src: to,
						steps,
						been: cur.been,
						done: true
					});
					else {
						take({
							cost,
							src: to,
							steps,
							been: cur.been,
							done: true
						});
						if (found.length >= most) break;
					}
					continue;
				}
				const key = JSON.stringify(nextSlices);
				if (cur.been.includes(key) || (seen.get(key) ?? 0) >= most) continue;
				queue.push({
					cost,
					src: to,
					steps,
					been: [...cur.been, key],
					done: false
				});
			}
		}
		return found.sort((a, b) => a.cost - b.cost || a.steps.length - b.steps.length);
	}
	/** Rank declared Goals against a natural-language query using stemming and synonyms.
	* @template {Goal} [G=Goal]
	* @param {readonly G[]} goals @param {string} query @param {{ most?: number, synonyms?: Record<string, string> }} [options]
	* @returns {{ goal: G, score: number }[]} */
	function matchGoals(goals, query, options = {}) {
		const { most = 8, synonyms = DEFAULT_SYNONYMS } = options;
		const merged = synonyms === DEFAULT_SYNONYMS ? DEFAULT_SYNONYMS : {
			...DEFAULT_SYNONYMS,
			...synonyms
		};
		const asked = tokens(query, merged);
		if (!asked.length) return [];
		/** @type {{ goal: G, score: number }[]} */ const scored = [];
		for (const [i, goal] of goals.entries()) {
			const nameTokens = tokens(goal.name, merged);
			const idTokens = tokens(goal.id, merged);
			const wordTokens = (goal.words ?? []).flatMap((w) => tokens(w, merged));
			const hitsOf = (bag) => bag.filter((t) => asked.includes(t)).length;
			const nameHit = hitsOf(nameTokens), idHit = hitsOf(idTokens), wordHit = hitsOf(wordTokens);
			const nameScore = nameTokens.length ? nameHit ? nameHit + nameHit / nameTokens.length + .3 : 0 : 0;
			const idScore = idTokens.length ? idHit ? idHit + idHit / idTokens.length : 0 : 0;
			const wordScore = wordTokens.length ? wordHit ? wordHit + wordHit / wordTokens.length + .1 : 0 : 0;
			const score = Math.max(nameScore, idScore, wordScore) - i * .001;
			if (score > 0) scored.push({
				goal,
				score
			});
		}
		return scored.sort((a, b) => b.score - a.score).slice(0, most);
	}
	// ui/lib/command-graph/insight.js
	/** @import { Call, Detour, Drift, EngineOptions, Goal, Graph, JsonObject, Link, Logged, MeasureGraph, Outline, Regrouped, Step } from './index.js' */
	/** @typedef {Readonly<Record<string, JsonObject>>} Slices */
	const TURNS = /* @__PURE__ */ new Set(["undo", "redo"]);
	const nameOf = (s) => s.command ?? s.effect ?? s.outside ?? "";
	const groupOf = (id) => id.split(":")[0] ?? id;
	const isDone = (goals, state) => goals.some((g) => g.done?.(state));
	const byWeight = (a, b) => b.weight - a.weight || a.from.localeCompare(b.from) || a.to.localeCompare(b.to);
	/** An explored graph in the form that `measure`, `components` and `findPaths` read, with Goals and roles marked on it.
	* `node` folds states that mean the same into one vertex. Leave it out to find traps exactly: a folded vertex can hide one.
	* @param {Graph} graph
	* @param {{ node?: (state: Slices) => string, goals?: readonly Goal[], roles?: (command: string) => readonly string[] | undefined }} [o]
	* @returns {MeasureGraph} */
	function structure(graph, { node, goals = [], roles } = {}) {
		const label = graph.states.map((s) => node ? node(s.state) : String(s.id));
		/** @type {Map<string, { id: string, entry: boolean, goal: boolean }>} */ const vertices = /* @__PURE__ */ new Map();
		for (const [i, s] of graph.states.entries()) {
			const id = label[i] ?? "", had = vertices.get(id);
			vertices.set(id, {
				id,
				entry: i === 0 || !!had?.entry,
				goal: isDone(goals, s.state) || !!had?.goal
			});
		}
		/** @type {Map<string, import('./index.js').MeasureEdge>} */ const edges = /* @__PURE__ */ new Map();
		for (const s of graph.steps) {
			const from = label[s.from] ?? "", to = label[s.to] ?? "", id = `${from} -> ${to}: ${nameOf(s)}`;
			const may = s.command === void 0 ? void 0 : roles?.(s.command);
			if (from !== to && !edges.has(id)) edges.set(id, {
				id,
				from,
				to,
				auto: s.command === void 0,
				actor: s.command !== void 0,
				...may?.length && { roles: may }
			});
		}
		return {
			vertices: [...vertices.values()],
			edges: [...edges.values()]
		};
	}
	/** States from which no Goal can be reached any more, by any Path that does not undo. @param {Graph} graph @param {readonly Goal[]} goals @returns {number[]} */
	function traps(graph, goals) {
		/** @type {number[][]} */ const into = graph.states.map(() => []);
		for (const s of graph.steps) into[s.to]?.push(s.from);
		const able = new Set(graph.states.flatMap((s) => isDone(goals, s.state) ? [s.id] : []));
		for (const id of able) for (const from of into[id] ?? []) able.add(from);
		return graph.states.flatMap((s) => able.has(s.id) ? [] : [s.id]);
	}
	/** The Path with the fewest commands from the start to a state that passes. What the world answers costs nothing.
	* @param {Graph} graph @param {(state: Slices) => boolean | undefined} done @returns {Step[] | null} */
	function wayTo(graph, done) {
		/** @type {(Step & { from: number, to: number })[][]} */ const out = graph.states.map(() => []);
		for (const s of graph.steps) out[s.from]?.push(s);
		/** @type {Map<number, { cost: number, step: (Step & { from: number, to: number }) | null }>} */ const best = /* @__PURE__ */ new Map([[0, {
			cost: 0,
			step: null
		}]]);
		/** the states at this cost. `on` has those that are one command further */ let here = [0];
		while (here.length) {
			/** @type {number[]} */ const on = [];
			for (const id of here) {
				const at = best.get(id);
				if (!at) continue;
				if (done(graph.states[id]?.state)) {
					/** @type {Step[]} */ const way = [];
					for (let b = at; b.step; b = best.get(b.step.from)) {
						const { from: _, to: __, ...step } = b.step;
						way.unshift(step);
					}
					return way;
				}
				for (const step of out[id] ?? []) {
					const cost = at.cost + (step.command === void 0 ? 0 : 1), had = best.get(step.to);
					if (had && had.cost <= cost) continue;
					best.set(step.to, {
						cost,
						step
					});
					(cost === at.cost ? here : on).push(step.to);
				}
			}
			here = on;
		}
		return null;
	}
	/** Which commands open or close which others, read from an explored graph. `weight` is the share of the first one's moves (0 to 1) that
	* change whether the second can be done. Commands that touch the same data without changing each other's `can` are not seen here, and a
	* graph cut short by `most` has too few links.
	* @param {Graph} graph @returns {Link[]} */
	function coupling(graph) {
		/** @type {Set<string>[]} */ const able = graph.states.map(() => /* @__PURE__ */ new Set());
		for (const s of graph.steps) if (s.command) able[s.from]?.add(s.command);
		/** @type {Map<string, { moves: number, turns: Map<string, number> }>} */ const seen = /* @__PURE__ */ new Map();
		for (const s of graph.steps) {
			if (!s.command || s.from === s.to) continue;
			const was = able[s.from] ?? /* @__PURE__ */ new Set(), now = able[s.to] ?? /* @__PURE__ */ new Set();
			const q = seen.get(s.command) ?? {
				moves: 0,
				turns: /* @__PURE__ */ new Map()
			};
			seen.set(s.command, q);
			++q.moves;
			for (const id of was.symmetricDifference(now)) if (id !== s.command) q.turns.set(id, (q.turns.get(id) ?? 0) + 1);
		}
		return [...seen].flatMap(([from, q]) => [...q.turns].map(([to, n]) => ({
			from,
			to,
			weight: n / q.moves
		}))).sort(byWeight);
	}
	/** What real logs say about use: how often each command was done, and which one was done right after which. Refusals, undo, answers from
	* the world and what `skip` names (say, moving about) are left out, and do not break a pair. Repeats are for `help.friction()`.
	* @param {readonly (readonly Logged[])[]} logs one log per session @param {{ skip?: (command: string) => boolean }} [o]
	* @returns {{ used: Record<string, number>, links: Link[] }} */
	function habits(logs, { skip } = {}) {
		/** @type {Map<string, number>} */ const used = /* @__PURE__ */ new Map();
		/** @type {Map<string, Link>} */ const links = /* @__PURE__ */ new Map();
		for (const log of logs) {
			let last = "";
			for (const q of log) {
				if (!("command" in q) || "ok" in q && !q.ok || "inner" in q && q.inner || TURNS.has(q.command) || skip?.(q.command)) continue;
				used.set(q.command, (used.get(q.command) ?? 0) + 1);
				if (last && last !== q.command) {
					const key = JSON.stringify([last, q.command]), had = links.get(key);
					links.set(key, {
						from: last,
						to: q.command,
						weight: (had?.weight ?? 0) + 1
					});
				}
				last = q.command;
			}
		}
		return {
			used: Object.fromEntries([...used].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))),
			links: [...links.values()].sort(byWeight)
		};
	}
	/** Compare how commands are grouped now with how they pull on each other. `strays` are tied more to another group than to their own.
	* The links may come from `coupling` (for modules) or from `habits` (for menus).
	* @param {readonly Link[]} links @param {{ group?: (command: string) => string }} [o] group: where a command is now. Its part, when nothing is said
	* @returns {Regrouped} */
	function regroup(links, { group = groupOf } = {}) {
		const ids = [...new Set(links.flatMap((l) => [l.from, l.to]))].sort();
		const { clusters, modularity } = clusterMap(ids, links);
		const strays = ids.flatMap((command) => {
			const own = group(command);
			/** @type {Map<string, number>} */ const pull = /* @__PURE__ */ new Map();
			for (const l of links) if (l.from === command || l.to === command) {
				const g = group(l.from === command ? l.to : l.from);
				pull.set(g, (pull.get(g) ?? 0) + l.weight);
			}
			const [most] = [...pull].sort((a, b) => b[1] - a[1] || Number(b[0] === own) - Number(a[0] === own) || a[0].localeCompare(b[0]));
			return most && most[0] !== own ? [{
				command,
				group: own,
				toward: most[0],
				pull: most[1],
				own: pull.get(own) ?? 0
			}] : [];
		});
		return {
			groups: clusters.map((c) => c.vertices),
			modularity,
			strays: strays.sort((a, b) => b.pull - b.own - (a.pull - a.own) || a.command.localeCompare(b.command))
		};
	}
	/** How much longer a real way to a Goal was than the shortest one. The log is done again on an engine of its own, with no effects, until
	* the Goal is met. Give `engine.log`, or what `heard` told, which has the refusals too.
	* @param {EngineOptions} options what the app gives to `createEngine` @param {readonly Logged[]} log @param {Goal | ((state: Slices) => boolean)} goal
	* @param {import('./index.js').GoalPathsOptions} [o] @returns {Detour} */
	function detour(options, log, goal, o = {}) {
		const start = () => createEngine({
			...options,
			still: true
		}), done = typeof goal === "function" ? goal : goal.done;
		if (!done) throw Error("A detour needs a Goal that has `done`");
		const e = start(), met = () => done(e.slices);
		let taken = 0, refused = 0, undone = 0, reached = met();
		for (const q of log) {
			if (reached) break;
			if ("effect" in q) {
				e.answer(q);
				reached = met();
				continue;
			}
			const r = "at" in q ? e.again(q) : e.run(q.command, q.args);
			if (!("inner" in q && q.inner)) {
				++taken;
				if (!r.ok) ++refused;
				if (r.ok && q.command === "undo") ++undone;
			}
			reached = met();
		}
		/** @type {Map<string, Call>} */ const calls = /* @__PURE__ */ new Map();
		for (const q of log) if ("command" in q && !TURNS.has(q.command) && !("inner" in q && q.inner)) calls.set(JSON.stringify([q.command, q.args ?? {}]), [q.command, q.args ?? {}]);
		const way = goalPaths(start(), done, {
			...o,
			most: 1,
			calls: [...o.calls ?? [], ...calls.values()]
		})[0]?.steps ?? null;
		return {
			reached,
			taken,
			refused,
			undone,
			shortest: way ? way.length : null,
			extra: reached && way ? taken - way.length : null,
			way
		};
	}
	/** The shape of an app as a small piece of JSON, to keep beside the tests and compare with `drift`.
	* @param {Graph} graph @param {{ goals?: readonly Goal[], node?: (state: Slices) => string }} [o] @returns {Outline} */
	function outline(graph, { goals = [], node } = {}) {
		const shape = node && structure(graph, { node });
		const ended = graph.stuck.filter((id) => !isDone(goals, graph.states[id]?.state));
		return {
			whole: graph.whole,
			commands: [.../* @__PURE__ */ new Set([...graph.never, ...graph.steps.flatMap((s) => s.command ?? [])])].sort(),
			never: [...graph.never].sort(),
			goals: Object.fromEntries(goals.flatMap((g) => {
				const { done } = g;
				return done ? [[g.id, wayTo(graph, (s) => done(s))?.filter((s) => s.command).length ?? null]] : [];
			})),
			...shape && {
				nodes: shape.vertices.map((v) => typeof v === "string" ? v : v.id).sort(),
				moves: shape.edges.map((e) => e.id).sort()
			},
			counts: {
				states: graph.states.length,
				never: graph.never.length,
				stuck: ended.length,
				trapped: goals.some((g) => g.done) ? traps(graph, goals).length : 0
			}
		};
	}
	/** What changed between two outlines. `worse` says in words what a user loses, and is empty when nothing is lost.
	* @param {Outline} before @param {Outline} after @returns {Drift} */
	function drift(before, after) {
		const only = (a, b) => a.filter((x) => !b.includes(x));
		const sides = (a, b) => ({
			commands: only(a.commands, b.commands),
			nodes: only(a.nodes ?? [], b.nodes ?? []),
			moves: only(a.moves ?? [], b.moves ?? [])
		});
		const named = !!before.nodes === !!after.nodes, added = sides(after, before), removed = sides(before, after);
		if (!named) for (const l of [added, removed]) {
			l.nodes = [];
			l.moves = [];
		}
		const goals = [.../* @__PURE__ */ new Set([...Object.keys(before.goals), ...Object.keys(after.goals)])].sort().flatMap((id) => {
			const was = before.goals[id], now = after.goals[id];
			return was === now ? [] : [{
				id,
				before: was ?? null,
				after: now ?? null
			}];
		});
		const worse = [
			...removed.commands.map((id) => `${id} is gone`),
			...only(after.never, before.never).map((id) => `${id} can never be done`),
			...goals.flatMap((g) => !(g.id in after.goals) ? [`the Goal ${g.id} is gone`] : g.before === null ? [] : g.after === null ? [`${g.id} can no longer be reached`] : g.after > g.before ? [`${g.id} takes ${g.after} steps, and took ${g.before}`] : []),
			...after.counts.stuck > before.counts.stuck ? [`states with no way on: ${after.counts.stuck}, was ${before.counts.stuck}`] : [],
			...after.counts.trapped > before.counts.trapped ? [`states from which no Goal can be reached: ${after.counts.trapped}, was ${before.counts.trapped}`] : []
		];
		return {
			same: !goals.length && !worse.length && [added, removed].every((l) => !l.commands.length && !l.nodes.length && !l.moves.length),
			added,
			removed,
			goals,
			worse
		};
	}
	// ui/lib/command-graph/keys.js
	/** A key pressed, as it is written in a list. Shift is said with Mod and with keys of no letter. What Option or another alphabet makes
	* of a letter is still that letter's key: Mod+Z is where Z is
	* @param {{ key: string, code?: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean, shiftKey?: boolean, getModifierState?(name: string): boolean }} e */
	const keyOf = (e) => {
		const mod = e.ctrlKey || e.metaKey, key = ((mod || e.altKey) && !/^[ -~]+$/.test(e.key) && !e.getModifierState?.("AltGraph") ? /^(?:Key|Digit)(.)$/.exec(e.code || "")?.[1] : "") || e.key;
		return (mod ? "Mod+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey && (key.length > 1 || mod) ? "Shift+" : "") + (key.length === 1 ? key.toUpperCase() : key);
	};
	/** The same for a person @param {string} key @param {boolean} [mac] */
	const keyName = (key, mac = false) => key.replace("Mod+", mac ? "Command " : "Ctrl ").replace("Shift+", "Shift ").replace("Alt+", mac ? "Option " : "Alt ").replace("Arrow", "").replace(/ $/, "Space");
	/** Keys that mean two things at once. meets: whether one press can reach both, and it can when nothing is said. known: pairs that are
	* meant so, 'a ~ b' with the names in order, each with why. stale: the known ones that do not meet any more
	* @template {{ id: string, keys?: string | readonly string[] }} C @param {Iterable<C, unknown, unknown>} commands
	* @param {{ meets?: (a: C, b: C) => boolean, known?: Record<string, string> }} [o] */
	function clashes(commands, { meets = () => true, known = {} } = {}) {
		/** @type {Map<string, C[]>} */ const by = /* @__PURE__ */ new Map(), met = /* @__PURE__ */ new Set(), twice = [];
		for (const c of commands) for (const key of new Set([c.keys ?? []].flat())) {
			const l = by.get(key) || [];
			for (const b of l) if (b.id !== c.id && meets(b, c)) {
				const pair = [b.id, c.id].sort().join(" ~ ");
				if (!Object.hasOwn(known, pair) && !met.has(pair)) twice.push({
					key,
					pair
				});
				met.add(pair);
			}
			by.set(key, [...l, c]);
		}
		return {
			twice,
			stale: Object.keys(known).filter((p) => !met.has(p))
		};
	}
	// ui/lib/command-graph/measure.js
	/** @typedef {import('./index.js').MeasureGraph} MeasureGraph */
	/** @typedef {import('./index.js').MeasureVertex} MeasureVertex */
	/** @typedef {import('./index.js').MeasureEdge} MeasureEdge */
	/** @typedef {import('./index.js').MapMetrics} MapMetrics */
	/** @typedef {import('./index.js').Graph} ExploredGraph */
	const ANY = "*";
	/** Normalize either an explicit MeasureGraph or an explore() Graph into canonical vertices, edges, entries, and goals.
	* @param {MeasureGraph | ExploredGraph} g */
	function normalize(g) {
		if ("states" in g && "steps" in g) {
			const vertices = g.states.map((s) => ({
				id: String(s.id),
				entry: s.id === 0,
				goal: false
			}));
			return {
				vertices,
				edges: g.steps.map((s, i) => ({
					id: `${s.from}->${s.to}:${s.command ?? s.effect ?? s.outside ?? i}`,
					from: String(s.from),
					to: String(s.to),
					auto: !s.command,
					actor: !!s.command
				})),
				entries: vertices.length ? ["0"] : [],
				goals: []
			};
		}
		const entrySet = new Set(g.entries ?? []);
		const goalSet = new Set(g.goals ?? []);
		const vertices = g.vertices.map((v) => typeof v === "string" ? {
			id: v,
			entry: entrySet.has(v),
			goal: goalSet.has(v)
		} : {
			id: v.id,
			entry: Boolean(v.entry || entrySet.has(v.id)),
			goal: Boolean(v.goal || goalSet.has(v.id))
		});
		const entries = vertices.filter((v) => v.entry).map((v) => v.id);
		const goals = vertices.filter((v) => v.goal).map((v) => v.id);
		return {
			vertices,
			edges: g.edges,
			entries,
			goals
		};
	}
	/** @param {readonly { id: string }[]} vertices @param {readonly MeasureEdge[]} edges @param {string} [skip] */
	function adjacency(vertices, edges, skip) {
		/** @type {Map<string, MeasureEdge[]>} */ const out = new Map(vertices.map((v) => [v.id, []]));
		/** @type {Map<string, MeasureEdge[]>} */ const into = new Map(vertices.map((v) => [v.id, []]));
		for (const e of edges) {
			if (e.id === skip) continue;
			out.get(e.from)?.push(e);
			into.get(e.to)?.push(e);
		}
		return {
			out,
			into
		};
	}
	/** @param {readonly string[]} from @param {Map<string, MeasureEdge[]>} adj @param {(e: MeasureEdge) => string} end @param {string} [skip] */
	function bfs(from, adj, end, skip) {
		const seen = new Set(from);
		const queue = [...from];
		for (let head = 0; head < queue.length; head++) {
			const v = queue[head];
			if (v === void 0) continue;
			for (const e of adj.get(v) ?? []) {
				if (e.id === skip) continue;
				const w = end(e);
				if (!seen.has(w)) {
					seen.add(w);
					queue.push(w);
				}
			}
		}
		return seen;
	}
	/** Iterative Tarjan strongly connected components in reverse topological order.
	* @param {MeasureGraph | ExploredGraph} g @returns {string[][]} */
	function components(g) {
		const norm = normalize(g);
		const { out } = adjacency(norm.vertices, norm.edges);
		/** @type {Map<string, number>} */ const index = /* @__PURE__ */ new Map();
		/** @type {Map<string, number>} */ const low = /* @__PURE__ */ new Map();
		/** @type {Set<string>} */ const on = /* @__PURE__ */ new Set();
		/** @type {string[]} */ const stack = [];
		/** @type {string[][]} */ const found = [];
		let n = 0;
		for (const { id: root } of norm.vertices) {
			if (index.has(root)) continue;
			/** @type {{ v: string, i: number }[]} */ const work = [{
				v: root,
				i: 0
			}];
			index.set(root, n);
			low.set(root, n++);
			stack.push(root);
			on.add(root);
			for (let top = work.at(-1); top; top = work.at(-1)) {
				const next = out.get(top.v)?.[top.i++];
				if (next) {
					const w = next.to;
					if (!index.has(w)) {
						index.set(w, n);
						low.set(w, n++);
						stack.push(w);
						on.add(w);
						work.push({
							v: w,
							i: 0
						});
					} else if (on.has(w)) low.set(top.v, Math.min(low.get(top.v) ?? 0, index.get(w) ?? 0));
					continue;
				}
				work.pop();
				const parent = work[work.length - 1];
				if (parent) low.set(parent.v, Math.min(low.get(parent.v) ?? 0, low.get(top.v) ?? 0));
				if (low.get(top.v) === index.get(top.v)) {
					/** @type {string[]} */ const comp = [];
					for (let w = stack.pop(); w !== void 0; w = stack.pop()) {
						on.delete(w);
						comp.push(w);
						if (w === top.v) break;
					}
					found.push(comp);
				}
			}
		}
		return found;
	}
	/** Measure structural health of a directed Map or an explored state graph.
	* @param {MeasureGraph | ExploredGraph} g @returns {MapMetrics} */
	function measure(g) {
		const { vertices, edges, entries, goals } = normalize(g);
		const steps = vertices.filter((v) => !v.entry);
		const hasGoals = goals.length > 0;
		const { out, into } = adjacency(vertices, edges);
		/** @param {string} [skip] */
		const reach = (skip) => ({
			reached: bfs(entries, out, (e) => e.to, skip),
			finishing: hasGoals ? bfs(goals, into, (e) => e.from, skip) : /* @__PURE__ */ new Set()
		});
		const { reached, finishing } = reach();
		const comps = components(g);
		const cycles = comps.filter((c) => c.length > 1 || (out.get(c[0] ?? "") ?? []).some((e) => e.to === c[0])).map((c) => [...c].sort());
		/** @type {Map<string, number>} */ const weakOf = /* @__PURE__ */ new Map();
		/** @type {string[][]} */ const weakVerts = [];
		/** @type {string[][]} */ const weakEntries = [];
		/** @type {string[][]} */ const weakGoals = [];
		const entrySet = new Set(entries);
		const goalSet = new Set(goals);
		for (const v of vertices) {
			if (weakOf.has(v.id)) continue;
			const cid = weakVerts.length;
			const verts = [];
			const ents = [];
			const gls = [];
			const stack = [v.id];
			weakOf.set(v.id, cid);
			while (stack.length > 0) {
				const cur = stack.pop();
				if (cur === void 0) break;
				verts.push(cur);
				if (entrySet.has(cur)) ents.push(cur);
				if (goalSet.has(cur)) gls.push(cur);
				for (const e of out.get(cur) ?? []) if (!weakOf.has(e.to)) {
					weakOf.set(e.to, cid);
					stack.push(e.to);
				}
				for (const e of into.get(cur) ?? []) if (!weakOf.has(e.from)) {
					weakOf.set(e.from, cid);
					stack.push(e.from);
				}
			}
			weakVerts.push(verts);
			weakEntries.push(ents);
			weakGoals.push(gls);
		}
		const bridges = edges.filter((e) => e.from !== e.to).filter((e) => {
			const cid = weakOf.get(e.from);
			if (cid === void 0) return false;
			const wEntries = weakEntries[cid] ?? [];
			const wGoals = weakGoals[cid] ?? [];
			const withoutReached = bfs(wEntries, out, (x) => x.to, e.id);
			const withoutFinishing = wGoals.length > 0 ? bfs(wGoals, into, (x) => x.from, e.id) : /* @__PURE__ */ new Set();
			return (weakVerts[cid] ?? []).some((vid) => !entrySet.has(vid) && !goalSet.has(vid) && reached.has(vid) && (!withoutReached.has(vid) || hasGoals && finishing.has(vid) && !withoutFinishing.has(vid)));
		}).map((e) => e.id);
		/** @type {Map<string, number>} */ const compOf = /* @__PURE__ */ new Map();
		comps.forEach((c, i) => {
			for (const v of c) compOf.set(v, i);
		});
		const best = new Array(comps.length).fill(-1);
		comps.forEach((c, i) => {
			let b = hasGoals ? c.some((v) => goalSet.has(v)) ? 0 : -1 : 0;
			for (const v of c) for (const e of out.get(v) ?? []) {
				const j = compOf.get(e.to);
				const there = j === void 0 || j === i ? -1 : best[j] ?? -1;
				if (there < 0) continue;
				b = Math.max(b, there + 1);
			}
			best[i] = b;
		});
		const depth = Math.max(0, ...entries.map((d) => best[compOf.get(d) ?? -1] ?? 0));
		const isActor = (e) => e.actor ?? !e.auto;
		/** @type {Map<string, Set<string>>} */ const brought = /* @__PURE__ */ new Map();
		/** @param {string} v @param {Set<string>} [seen] @returns {Set<string>} */
		const cameBy = (v, seen = /* @__PURE__ */ new Set()) => {
			const had = brought.get(v);
			if (had) return had;
			if (seen.has(v)) return /* @__PURE__ */ new Set();
			seen.add(v);
			/** @type {Set<string>} */ const acc = /* @__PURE__ */ new Set();
			for (const e of into.get(v) ?? []) {
				const roles = isActor(e) ? e.anyone ? [ANY] : e.roles ?? [] : e.auto ? cameBy(e.from, seen) : [];
				for (const r of roles) acc.add(r);
			}
			brought.set(v, acc);
			return acc;
		};
		let handoffs = 0;
		for (const v of steps) {
			const came = cameBy(v.id);
			if (!came.size) continue;
			for (const e of (out.get(v.id) ?? []).filter(isActor)) if (e.roles?.length && !e.roles.some((r) => came.has(r))) handoffs++;
		}
		/** @type {Record<string, { edges: number, vertices: number }>} */ const byActor = {};
		/** @type {Map<string, Set<string>>} */ const actorVertices = /* @__PURE__ */ new Map();
		for (const e of edges) for (const r of e.roles ?? []) {
			if (!byActor[r]) {
				byActor[r] = {
					edges: 0,
					vertices: 0
				};
				actorVertices.set(r, /* @__PURE__ */ new Set());
			}
			byActor[r].edges++;
			actorVertices.get(r)?.add(e.from);
		}
		for (const [r, set] of actorVertices) {
			const row = byActor[r];
			if (row) row.vertices = set.size;
		}
		return {
			vertices: vertices.length,
			edges: edges.length,
			entries: entries.length,
			cyclomatic: edges.length - vertices.length + 2 * entries.length,
			unreachable: steps.filter((v) => !reached.has(v.id)).map((v) => v.id),
			unfinishable: hasGoals ? steps.filter((v) => reached.has(v.id) && !finishing.has(v.id)).map((v) => v.id) : [],
			deadEnds: steps.filter((v) => !v.goal && !(out.get(v.id) ?? []).length).map((v) => v.id),
			cycles,
			bridges,
			depth,
			handoffs,
			byActor
		};
	}
	// ui/lib/command-graph/checkup.js
	/** @import { AnyPart, Checkup, CheckupOptions, Finding, Goal, MapMetrics, Step } from './index.js' */
	const MOST = 5;
	const call = (s) => s.command ?? (s.effect ? `${s.effect} answers${s.why === void 0 ? "" : " with a failure"}` : s.outside ?? "");
	const way = (l) => l.map((s) => call(s) + (s.command && s.args && Object.keys(s.args).length ? " " + JSON.stringify(s.args) : ""));
	/** @param {readonly AnyPart[]} parts @param {CheckupOptions} [o] @returns {Checkup} */
	function checkup(parts, o = {}) {
		const { goals = [], logs = [], saved, seed = 1, steps = 2e3, ...walk } = o;
		/** @type {Finding[]} */ const findings = [];
		/** @type {{ check: string, why: string }[]} */ const next = [];
		const tell = (level, check, what, l = []) => {
			findings.push({
				level,
				check,
				what,
				...l.length && { way: way(l) }
			});
		};
		const add = (check, why) => {
			next.push({
				check,
				why
			});
		};
		const options = {
			...o.engine,
			parts
		}, engine = createEngine({
			...options,
			still: true
		});
		for (const f of engine.faults) tell("bug", "createEngine", `${f.at}: ${f.found}`);
		const commands = [...new Map([...engine.registry.commands.values()].map((q) => [q.id, q])).values()].filter((q) => q.command.touch !== "inner" && q.owner !== "" && (o.only?.(q.id) ?? true));
		const graph = explore(parts, walk), { broken } = graph;
		const absent = graph.whole ? "bug" : "look";
		if (broken) tell("bug", "explore", broken.why, broken.way);
		else if (!graph.whole) {
			const far = fuzz(parts, {
				...walk,
				seed,
				steps
			});
			if (far.broken) tell("bug", "fuzz", far.broken.why, far.broken.way);
		}
		const swept = sweep(parts, {
			...o.engine && { engine: o.engine },
			...o.words && { words: o.words },
			...o.only && { only: o.only }
		});
		for (const d of swept.defects) tell(d.kind === "silent" ? "look" : "bug", "sweep", d.why, d.way.map(([command, args = {}]) => ({
			command,
			args
		})));
		/** @type {MapMetrics | undefined} */ let shape;
		const ends = goals.filter((g) => g.done);
		const passes = (g) => (s) => g.done?.(s);
		if (!broken) {
			for (const id of graph.never) if (swept.unreached.includes(id)) tell(absent, "explore", `${id} can never be done${graph.whole ? "" : " in any state that was tried"}`);
			for (const g of ends) {
				const l = wayTo(graph, passes(g));
				if (!l) tell(absent, "goalPaths", `the Goal ${g.id} cannot be reached${graph.whole ? "" : " in any state that was tried"}`);
				else if (!l.length) tell("look", "goalPaths", `the Goal ${g.id} is met before anything is done, so its check proves nothing`);
			}
			const first = (id) => wayTo(graph, (s) => s === graph.states[id]?.state) ?? [];
			const stuck = graph.stuck.filter((id) => !ends.some((g) => passes(g)(graph.states[id]?.state)));
			if (stuck[0] !== void 0) tell("look", "explore", `${stuck.length} ${stuck.length === 1 ? "state has" : "states have"} no way on but undo${ends.length ? ", and no Goal is met there" : ". Say with a Goal which of them are finished work"}`, first(stuck[0]));
			const lost = ends.length && graph.whole ? traps(graph, ends).filter((id) => !stuck.includes(id)) : [];
			if (lost[0] !== void 0) tell("look", "traps", `no Goal can be reached any more from ${lost.length} ${lost.length === 1 ? "state" : "states"}, though there is still something to do there`, first(lost[0]));
			if (o.node) shape = measure(structure(graph, {
				node: o.node,
				goals: ends,
				roles: (id) => engine.registry.commands.get(id)?.command.roles
			}));
			if (new Set(commands.map((q) => q.owner)).size > 1) for (const s of regroup(coupling(graph)).strays.slice(0, MOST)) tell("look", "regroup", `${s.command} is tied more to ${s.toward} than to ${s.group}`);
			const fixed = commands.filter((q) => {
				const at = graph.steps.find((s) => s.command === q.id && s.from !== s.to), from = at && graph.states[at.from];
				if (!from || q.command.goes) return false;
				const told = createEngine({
					...options,
					still: true,
					from: { hand: () => ({
						slices: from.state,
						past: [],
						future: [],
						begun: 0,
						at: 0,
						waiting: []
					}) }
				}).preview(q.id, at.args);
				return told.ok && !told.canUndo && told.changes.some((c) => !parts.find((p) => p.name === c.part)?.passing);
			}).map((q) => q.id);
			if (fixed.length) tell("look", "preview", `undo passes over ${fixed.join(", ")}: give \`back\`, or \`goes\` if it only moves about`);
			for (const wrong of vouch(parts, walk).wrong) tell(absent, "vouch", wrong);
		}
		for (const q of clashes(commands).twice) tell("look", "clashes", `${q.key} means both ${q.pair.replace(" ~ ", " and ")}`);
		if (logs.length) {
			const goes = (id) => !!engine.registry.commands.get(id)?.command.goes, help = createHelp(engine);
			const all = logs.map((l) => l.flatMap((q) => "ok" in q ? [{
				changed: q.ok,
				...q
			}] : [])).map((l) => help.friction(l));
			help.close();
			/** @type {Map<string, number>} */ const why = /* @__PURE__ */ new Map(), again = /* @__PURE__ */ new Map();
			for (const f of all) {
				for (const [k, n] of Object.entries(f.why)) why.set(k, (why.get(k) ?? 0) + n);
				for (const r of f.again) again.set(r.command, {
					times: Math.max(again.get(r.command)?.times ?? 0, r.times),
					instead: r.instead
				});
			}
			for (const [k, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, MOST)) tell("look", "friction", `refused ${n} times: ${k}`);
			for (const [id, r] of again) tell("look", "friction", `${id} was done ${r.times} times in a row${r.instead.length ? `, and ${r.instead.join(" or ")} does that at once` : ", and nothing does that at once"}`);
			for (const g of ends) {
				const l = logs.map((log) => detour(options, log, g)).filter((d) => d.reached && d.extra !== null), extra = l.reduce((n, d) => n + (d.extra ?? 0), 0);
				if (extra > 0) tell("look", "detour", `the Goal ${g.id} took ${(extra / l.length).toFixed(1)} steps more than the shortest way, over ${l.length} ${l.length === 1 ? "log" : "logs"}`);
			}
			for (const s of regroup(habits(logs, { skip: goes }).links).strays.slice(0, MOST)) tell("look", "habits", `${s.command} is used with ${s.toward} more than with ${s.group}`);
		}
		const shown = outline(graph, {
			goals,
			...o.node && { node: o.node }
		});
		if (saved && !broken) for (const w of drift(saved, shown).worse) tell("look", "drift", w);
		if (graph.some.length) add("explore", `only some inputs were tried (${graph.some.slice(0, MOST).join(", ")}): give \`words\`, or a \`minimum\` and \`maximum\``);
		else if (!graph.whole && !broken) add("fuzz", "there are more states than `most`: leave out of `see` what no command reads, or fuzz with several seeds");
		if (!o.always) add("explore", "nothing says what must always be true: give `always`");
		if (!o.trace?.length) add("checkTrace", "nothing says what must come before what: give `trace`, with a `node` that names the states");
		if (!ends.length) add("goalPaths", "nothing says what people come to do: give `goals`, each with `done`");
		const waits = parts.flatMap((p) => Object.keys(p.effects ?? {}).map((k) => `${p.name}:${k}`)).filter((k) => !o.answers?.[k]);
		if (waits.length) add("explore", `effects answer only null or a failure here (${waits.slice(0, MOST).join(", ")}): give \`answers\` like the real ones`);
		if (commands.some((q) => q.command.roles?.length)) add("roleAllowed", "`roles` hides commands and does not stop them: test that the server refuses them too");
		const bare = commands.filter((q) => q.command.input?.required?.length && !q.command.examples?.length).map((q) => q.id);
		if (bare.length) add("vouch", `a command that must be given something has no example (${bare.slice(0, MOST).join(", ")}), so help cannot show it`);
		if (!logs.length) add("habits", "no real work was looked at: give `logs`, as `engine.heard` tells them");
		if (!saved) add("drift", "keep `outline` beside the tests and give it as `saved`, so that a change to the shape of the app is seen");
		if (!broken) add("rehearse", "all of this is about what can be done, and not how hard it is: rehearse the Goals");
		return {
			ok: !findings.some((f) => f.level === "bug"),
			whole: graph.whole,
			findings: findings.sort((a, b) => Number(a.level === "look") - Number(b.level === "look")),
			next,
			outline: shown,
			...shape && { shape }
		};
	}
	// ui/lib/command-graph/cpm.js
	/** @typedef {'FS' | 'SS' | 'FF' | 'SF'} DepKind */
	/** @typedef {{ id: string, duration: number }} CpmTask */
	/** @typedef {{ from: string, to: string, kind?: DepKind, lag?: number }} CpmDep */
	/** @typedef {{ id: string, duration: number, es: number, ef: number, ls: number, lf: number, totalFloat: number, freeFloat: number, critical: boolean }} ScheduledTask */
	/** @typedef {{ ok: true, duration: number, tasks: Record<string, ScheduledTask>, order: string[], criticalPath: string[] } | { ok: false, cycle: string[], error: string }} CpmResult */
	/**
	* Compute forward and backward CPM passes over tasks and dependencies.
	* @param {readonly CpmTask[]} tasks
	* @param {readonly CpmDep[]} [deps]
	* @param {{ epsilon?: number }} [opts]
	* @returns {CpmResult}
	*/
	function schedule(tasks, deps = [], opts = {}) {
		const eps = opts.epsilon ?? 1e-9;
		/** @type {Map<string, CpmTask>} */ const byId = /* @__PURE__ */ new Map();
		/** @type {Map<string, CpmDep[]>} */ const out = /* @__PURE__ */ new Map();
		/** @type {Map<string, CpmDep[]>} */ const into = /* @__PURE__ */ new Map();
		/** @type {Map<string, number>} */ const indeg = /* @__PURE__ */ new Map();
		for (const t of tasks) {
			if (!Number.isFinite(t.duration) || t.duration < 0) return {
				ok: false,
				cycle: [t.id],
				error: `Task "${t.id}" has invalid duration ${t.duration}.`
			};
			if (byId.has(t.id)) return {
				ok: false,
				cycle: [t.id],
				error: `Duplicate task "${t.id}".`
			};
			byId.set(t.id, t);
			out.set(t.id, []);
			into.set(t.id, []);
			indeg.set(t.id, 0);
		}
		for (const d of deps) {
			if (!byId.has(d.from) || !byId.has(d.to)) continue;
			if (d.from === d.to) return {
				ok: false,
				cycle: [d.from, d.to],
				error: `Task "${d.from}" depends on itself.`
			};
			out.get(d.from)?.push(d);
			into.get(d.to)?.push(d);
			indeg.set(d.to, (indeg.get(d.to) ?? 0) + 1);
		}
		/** @type {string[]} */ const queue = [];
		for (const [id, deg] of indeg) if (deg === 0) queue.push(id);
		/** @type {string[]} */ const order = [];
		for (let head = 0; head < queue.length; head++) {
			const id = queue[head];
			if (id === void 0) continue;
			order.push(id);
			for (const d of out.get(id) ?? []) {
				const next = (indeg.get(d.to) ?? 0) - 1;
				indeg.set(d.to, next);
				if (next === 0) queue.push(d.to);
			}
		}
		if (order.length < byId.size) {
			const stuck = [...indeg.entries()].filter(([, deg]) => deg > 0).map(([id]) => id);
			return {
				ok: false,
				cycle: findCycle(stuck, out),
				error: `Dependency cycle detected involving: ${stuck.slice(0, 6).join(", ")}.`
			};
		}
		/** @type {Map<string, number>} */ const es = /* @__PURE__ */ new Map();
		/** @type {Map<string, number>} */ const ef = /* @__PURE__ */ new Map();
		let duration = 0;
		for (const id of order) {
			const task = byId.get(id);
			let start = 0;
			for (const d of into.get(id) ?? []) {
				const kind = d.kind ?? "FS";
				const lag = d.lag ?? 0;
				const pEs = es.get(d.from) ?? 0;
				const pEf = ef.get(d.from) ?? 0;
				if (kind === "FS") start = Math.max(start, pEf + lag);
				else if (kind === "SS") start = Math.max(start, pEs + lag);
				else if (kind === "FF") start = Math.max(start, pEf + lag - task.duration);
				else start = Math.max(start, pEs + lag - task.duration);
			}
			es.set(id, start);
			ef.set(id, start + task.duration);
			duration = Math.max(duration, start + task.duration);
		}
		/** @type {Map<string, number>} */ const ls = /* @__PURE__ */ new Map();
		/** @type {Map<string, number>} */ const lf = /* @__PURE__ */ new Map();
		for (let i = order.length - 1; i >= 0; i--) {
			const id = order[i];
			const task = byId.get(id);
			let finish = duration;
			for (const d of out.get(id) ?? []) {
				const kind = d.kind ?? "FS";
				const lag = d.lag ?? 0;
				const sLs = ls.get(d.to) ?? duration;
				const sLf = lf.get(d.to) ?? duration;
				if (kind === "FS") finish = Math.min(finish, sLs - lag);
				else if (kind === "SS") finish = Math.min(finish, sLs - lag + task.duration);
				else if (kind === "FF") finish = Math.min(finish, sLf - lag);
				else finish = Math.min(finish, sLf - lag + task.duration);
			}
			lf.set(id, finish);
			ls.set(id, finish - task.duration);
		}
		/** @type {Record<string, ScheduledTask>} */ const scheduled = {};
		/** @type {string[]} */ const criticalPath = [];
		for (const id of order) {
			const task = byId.get(id);
			const tEs = es.get(id) ?? 0;
			const tEf = ef.get(id) ?? 0;
			const tLs = ls.get(id) ?? 0;
			const tLf = lf.get(id) ?? 0;
			const totalFloat = Math.abs(tLs - tEs) <= eps ? 0 : tLs - tEs;
			let freeFloat = Math.max(0, duration - tEf);
			const succs = out.get(id) ?? [];
			if (succs.length > 0) {
				freeFloat = 1e400;
				for (const d of succs) {
					const kind = d.kind ?? "FS";
					const lag = d.lag ?? 0;
					const sEs = es.get(d.to) ?? 0;
					const sEf = ef.get(d.to) ?? 0;
					let gap = 0;
					if (kind === "FS") gap = sEs - lag - tEf;
					else if (kind === "SS") gap = sEs - lag - tEs;
					else if (kind === "FF") gap = sEf - lag - tEf;
					else gap = sEf - lag - tEs;
					freeFloat = Math.min(freeFloat, gap);
				}
				freeFloat = Math.abs(freeFloat) <= eps ? 0 : Math.max(0, freeFloat);
			}
			const critical = Math.abs(totalFloat) <= eps;
			scheduled[id] = {
				id,
				duration: task.duration,
				es: tEs,
				ef: tEf,
				ls: tLs,
				lf: tLf,
				totalFloat,
				freeFloat,
				critical
			};
			if (critical) criticalPath.push(id);
		}
		return {
			ok: true,
			duration,
			tasks: scheduled,
			order,
			criticalPath
		};
	}
	/**
	* Extract one representative cycle from the stuck node set.
	* @param {readonly string[]} stuck
	* @param {Map<string, CpmDep[]>} out
	* @returns {string[]}
	*/
	function findCycle(stuck, out) {
		const allowed = new Set(stuck);
		/** @type {Set<string>} */ const visited = /* @__PURE__ */ new Set();
		/** @type {Map<string, number>} */ const onStack = /* @__PURE__ */ new Map();
		/** @type {string[]} */ const stack = [];
		for (const root of stuck) {
			if (visited.has(root)) continue;
			/** @type {{ id: string, i: number }[]} */ const work = [{
				id: root,
				i: 0
			}];
			onStack.set(root, 0);
			stack.push(root);
			visited.add(root);
			while (work.length > 0) {
				const top = work.at(-1);
				const next = (out.get(top.id) ?? []).filter((d) => allowed.has(d.to))[top.i++];
				if (!next) {
					work.pop();
					stack.pop();
					onStack.delete(top.id);
					continue;
				}
				const at = onStack.get(next.to);
				if (at !== void 0) return [...stack.slice(at), next.to];
				if (!visited.has(next.to)) {
					visited.add(next.to);
					onStack.set(next.to, stack.length);
					stack.push(next.to);
					work.push({
						id: next.to,
						i: 0
					});
				}
			}
		}
		return [...stuck];
	}
	// ui/lib/command-graph/hand.js
	/** @typedef {{ x: number, y: number }} Point */
	/** @typedef {{ shift?: boolean, alt?: boolean, own?: boolean, touch?: boolean }} Keys own: Cmd on a Mac, Ctrl elsewhere */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').HandEvent} HandEvent */
	/** @typedef {import('./index.js').HandSurface} Surface
	* box: where its window is on the page. point: where a place is in that window (it may be outside), or null when there is none.
	* place: the place at a point, in plain JSON */
	/** @typedef {import('./index.js').Motion} Motion via: the places that a drag, or the pointer, goes by */
	/** @typedef {import('./index.js').HandLine} Line */
	const LINES = 5e3;
	const STEPS = 6;
	const KINDS = [
		"over",
		"press",
		"twice",
		"drag",
		"rest",
		"scroll",
		"pinch"
	];
	const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
	/** @param {{ heard?: (f: (q: { command: string, ok: boolean }) => void) => unknown, goes?: (id: string) => boolean, log?: number }} [o]
	* heard: tells of each command that is asked for (an engine's, or a help's source). goes: does a command only go about, and change nothing? */
	function createHand(o = {}) {
		/** @type {Map<string, Surface>} */ const things = /* @__PURE__ */ new Map();
		/** @type {Line[]} */ const log = [];
		/** where the pointer is on the page @type {Point | null} */ let at = null;
		/** the commands that came of the motion under way @type {string[] | null} */ let did = null;
		/** (what is heard after a motion has ended, and before the next, came of it late: it had to wait for something) */
		let mine = true;
		const asked = () => {
			if (mine) for (let i = log.length - 1; i >= 0; --i) {
				const l = log[i];
				if (l.hand !== "over" || l.did.length) return l.did;
			}
			return null;
		};
		const stop = o.heard?.((q) => {
			const l = did || asked();
			if (q.ok && l && l.at(-1) !== q.command) l.push(q.command);
		});
		const keep = (l) => {
			mine = true;
			log.push(l);
			if (log.length > (o.log ?? LINES)) log.shift();
			return l;
		};
		/** one motion: F does it, and says how far the pointer went, or why it can't be done
		* @param {Motion} m @param {(s: Surface, box: { x: number, y: number, w: number, h: number }) => number | string} f @returns {Line} */
		function motion(m, f) {
			const s = things.get(m.on);
			if (did) throw Error("A hand does one thing at a time");
			if (!s) return keep({
				...m,
				ok: false,
				travel: 0,
				did: [],
				why: `There is no ${m.on} here. There is ${[...things.keys()].join(", ") || "nothing"}`
			});
			did = [];
			try {
				const r = f(s, s.box()), l = did;
				return keep(typeof r === "string" ? {
					...m,
					ok: false,
					travel: 0,
					did: l,
					why: r
				} : {
					...m,
					ok: true,
					travel: Math.round(r),
					did: l
				});
			} finally {
				did = null;
			}
		}
		/** the point of a place that is in sight, or why not @param {Surface} s @param {{ w: number, h: number }} b @param {Json | undefined} place @returns {Point | string} */
		function seen(s, b, place) {
			const p = s.point ? s.point(place ?? null) : {
				x: b.w / 2,
				y: b.h / 2
			};
			if (!p) return `There is no place ${JSON.stringify(place)} in it`;
			return p.x >= 0 && p.y >= 0 && p.x <= b.w && p.y <= b.h ? p : "It is out of sight. Scroll to it first";
		}
		/** @param {Point} p @param {Point} b @param {Keys} [k] @returns {HandEvent} */
		const event = (p, b, k = {}) => ({
			x: p.x,
			y: p.y,
			clientX: b.x + p.x,
			clientY: b.y + p.y,
			pointerId: 1,
			pointerType: k.touch ? "touch" : "mouse",
			isPrimary: true,
			button: 0,
			shiftKey: !!k.shift,
			altKey: !!k.alt,
			metaKey: !!k.own,
			ctrlKey: false,
			preventDefault() {},
			stopPropagation() {}
		});
		/** the pointer goes to a point of a thing @param {Point} p @param {{ x: number, y: number }} b */
		const go = (p, b) => {
			const to = {
				x: b.x + p.x,
				y: b.y + p.y
			}, n = at ? far(at, to) : 0;
			at = to;
			return n;
		};
		/** @param {'over' | 'press' | 'twice' | 'rest'} hand @param {(s: Surface, e: HandEvent) => void} f */
		const simple = (hand, f) => (on, place = void 0, keys = void 0) => motion({
			hand,
			on,
			...place !== void 0 && { at: place },
			...keys && { keys }
		}, (s, b) => {
			const p = seen(s, b, place);
			if (typeof p === "string") return p;
			const n = go(p, b);
			f(s, event(p, b, keys));
			return n;
		});
		const click = (s, e) => {
			s.down?.(e);
			s.up?.(e);
		};
		const hand = {
			/** a thing that can be pointed at. Gives back how it is taken away. (its places are its own: whoever names one knows whose it is)
			* @template {Json} P @param {string} name @param {import('./index.js').HandSurface<P>} s */
			put(name, s) {
				const own = s;
				things.set(name, own);
				return () => {
					if (things.get(name) === own) things.delete(name);
				};
			},
			get things() {
				return [...things.keys()];
			},
			over: simple("over", (s, e) => s.over?.(e)),
			press: simple("press", click),
			twice: simple("twice", (s, e) => {
				click(s, e);
				click(s, e);
				s.twice?.(e);
			}),
			rest: simple("rest", (s, e) => s.menu?.(e)),
			/** @param {string} on @param {Json} from @param {Json} to @param {Keys} [keys] @param {readonly Json[]} [via] the places it goes by, for a stroke that is not straight */
			drag: (on, from, to, keys, via) => motion({
				hand: "drag",
				on,
				at: from,
				to,
				...via && { via },
				...keys && { keys }
			}, (s, b) => {
				/** @type {Point[]} */ const l = [];
				for (const place of [
					from,
					...via || [],
					to
				]) {
					const p = seen(s, b, place);
					if (typeof p === "string") return p;
					l.push(p);
				}
				const first = l[0];
				let n = go(first, b), p = first;
				s.down?.(event(first, b, keys));
				for (const q of l.slice(1)) {
					for (let i = 1; i <= STEPS; ++i) s.move?.(event({
						x: p.x + (q.x - p.x) * i / STEPS,
						y: p.y + (q.y - p.y) * i / STEPS
					}, b, keys));
					n += go(q, b);
					p = q;
				}
				s.up?.(event(p, b, keys));
				return n;
			}),
			/** by so many pixels @param {string} on @param {{ x?: number, y?: number }} by */
			scroll: (on, by) => motion({
				hand: "scroll",
				on,
				by
			}, (s) => {
				if (!s.scroll) return "It does not scroll";
				s.scroll(by.x || 0, by.y || 0);
				return Math.hypot(by.x || 0, by.y || 0);
			}),
			/** by: 2 is twice as large @param {string} on @param {number} by @param {Json} [place] */
			pinch: (on, by, place) => motion({
				hand: "pinch",
				on,
				by,
				...place !== void 0 && { at: place }
			}, (s, b) => {
				if (!s.pinch) return "It has one size";
				const p = seen(s, b, place);
				if (typeof p === "string") return p;
				s.pinch(by, p);
				return 0;
			}),
			/** scrolls until a place is in sight, and not at all when it is @param {string} on @param {Json} [place] @param {number} [edge] @returns {Line | null} */
			reach(on, place = null, edge = 24) {
				const s = things.get(on), b = s?.box(), p = s?.point?.(place);
				if (!b || !p) return null;
				const past = (v, most) => v < 0 ? v - Math.min(edge, most / 2) : v > most ? v - most + Math.min(edge, most / 2) : 0;
				const by = {
					x: past(p.x, b.w),
					y: past(p.y, b.h)
				};
				return by.x || by.y ? hand.scroll(on, by) : null;
			},
			/** What a real pointer does, written in the same words. F is what the page does of it: its commands are counted to the motion
			* @template T @param {Motion & { travel?: number }} m @param {() => T} f @returns {T} */
			saw(m, f) {
				if (did) return f();
				const { travel = 0, ...rest } = m;
				did = [];
				try {
					return f();
				} finally {
					keep({
						...rest,
						ok: true,
						travel: Math.round(travel),
						did
					});
					did = null;
				}
			},
			/** The same for a motion that lasts, as a drag does: it has begun, and what is asked for until it ends came of it. Null: the hand
			* is busy. end: with what is known by then, such as { to }. drop: it was nothing after all
			* @param {Motion} m @returns {{ end: (more?: Partial<Motion> & { travel?: number }) => Line | null, drop: () => void } | null} */
			begin(m) {
				if (did) return null;
				/** @type {string[]} */ const mine = did = [];
				let open = true;
				const shut = () => {
					const was = open;
					open = false;
					if (was && did === mine) did = null;
					return was;
				};
				return {
					end({ travel = 0, ...more } = {}) {
						return shut() ? keep({
							...m,
							...more,
							ok: true,
							travel: Math.round(travel),
							did: mine
						}) : null;
					},
					drop() {
						shut();
					}
				};
			},
			/** What F asks for is not the hand's, nor what comes late of it: a key, a script, an agent. Without this it is told to the last
			* motion, as if that had only had to wait @template T @param {() => T} f @returns {T} */
			apart(f) {
				const was = did;
				did = null;
				mine = false;
				try {
					return f();
				} finally {
					did = was;
				}
			},
			get log() {
				return log.slice();
			},
			clear() {
				log.length = 0;
				at = null;
			},
			/** the same motions again. It stops at the first that can't be done @param {readonly Motion[]} l @returns {Line[]} */
			play(l) {
				/** @type {Line[]} */ const out = [];
				for (const m of l) {
					if (!KINDS.includes(m.hand)) throw Error(`A hand can't ${m.hand}. It can ${KINDS.join(", ")}`);
					const r = m.hand === "drag" ? hand.drag(m.on, m.at ?? null, m.to ?? null, m.keys, m.via) : m.hand === "scroll" ? hand.scroll(m.on, typeof m.by === "object" ? m.by : {}) : m.hand === "pinch" ? hand.pinch(m.on, typeof m.by === "number" ? m.by : 1, m.at) : hand[m.hand](m.on, m.at, m.keys);
					out.push(r);
					if (!r.ok) break;
				}
				return out;
			},
			/** Where the work went. made: motions that changed something. about: those that only went about (a tool, a scroll, a choice).
			* idle: presses and drags of which nothing came. between: how often the hand left one thing for another @param {readonly Line[]} [l] @returns {import('./index.js').HandFriction} */
			friction(l = log) {
				const goes = o.goes || (() => false), sum = {
					motions: 0,
					made: 0,
					about: 0,
					idle: 0,
					refused: 0,
					between: 0,
					scrolls: 0,
					travel: 0
				};
				/** @type {Record<string, number>} */ const about = {};
				let last = "";
				for (const m of l) {
					++sum.motions;
					sum.travel += m.travel;
					if (last && last !== m.on) ++sum.between;
					last = m.on;
					if (m.hand === "scroll") ++sum.scrolls;
					if (!m.ok) ++sum.refused;
					else if (m.did.some((c) => !goes(c))) ++sum.made;
					else if (m.did.length || [
						"scroll",
						"pinch",
						"over"
					].includes(m.hand)) {
						++sum.about;
						const k = m.did[0] || m.hand;
						about[k] = (about[k] || 0) + 1;
					} else ++sum.idle;
				}
				return {
					...sum,
					goings: Object.entries(about).sort((a, b) => b[1] - a[1])
				};
			},
			close() {
				if (typeof stop === "function") stop();
				things.clear();
			}
		};
		return hand;
	}
	// ui/lib/command-graph/rules.js
	/** @typedef {import('./index.js').Rule} Rule */
	/** @typedef {import('./index.js').RuleStep} RuleStep */
	/** @typedef {import('./index.js').Json} Json */
	/** what a rule says of a step, or '' @param {Rule} rule @param {RuleStep} step @returns {string} */
	function breaks(rule, step) {
		try {
			if (!!step.entry !== !!rule.written) return "";
			if (step.entry) {
				const w = rule.written?.(step.entry);
				return w === void 0 || w === true ? "" : w || rule.says;
			}
			const a = rule.always?.(step.after), b = a === void 0 || a === true ? rule.each?.(step) : a;
			return b === void 0 || b === true ? "" : typeof b === "string" && b ? b : rule.says;
		} catch (e) {
			return `The rule threw: ${told(e)}`;
		}
	}
	/** Every rule that a step breaks, each with why @param {readonly Rule[]} rules @param {RuleStep} step
	* @returns {{ id: string, why: string }[]} */
	const judge = (rules, step) => rules.flatMap((r) => {
		const why = breaks(r, step);
		return why ? [{
			id: r.id,
			why
		}] : [];
	});
	/** A step as a test writes it: what is left out is as it is when nothing is wrong @param {Partial<RuleStep>} s @returns {RuleStep} */
	const stepOf = (s) => {
		const before = s.before ?? {};
		return {
			command: "do",
			args: {},
			can: true,
			ok: true,
			changed: false,
			goes: false,
			outside: "",
			passing: [],
			...s,
			before,
			after: s.after ?? before
		};
	};
	/** The rules that do not notice what they are for: `breaks` is missing, or the rule is quiet about it; or that find fault with `fits`.
	* @param {readonly Rule[]} rules @returns {{ id: string, why: string }[]} */
	function idle(rules) {
		const seen = /* @__PURE__ */ new Set(), out = [];
		for (const r of rules) {
			if (seen.has(r.id)) out.push({
				id: r.id,
				why: "There are two rules with this name"
			});
			seen.add(r.id);
			if (!r.says?.trim()) out.push({
				id: r.id,
				why: "It does not say what must be so"
			});
			if (r.written ? r.always || r.each : !r.always && !r.each) out.push({
				id: r.id,
				why: "It looks at nothing, or at two things: give it always() and each(), or written()"
			});
			else if (!r.breaks?.length) out.push({
				id: r.id,
				why: "It has no case that breaks it"
			});
			else for (const [i, s] of r.breaks.entries()) if (!breaks(r, stepOf(s))) out.push({
				id: r.id,
				why: `It finds nothing wrong with its case ${i + 1}`
			});
			for (const [i, s] of (r.fits ?? []).entries()) {
				const why = breaks(r, stepOf(s));
				if (why) out.push({
					id: r.id,
					why: `It finds fault with what is right, case ${i + 1}: ${why}`
				});
			}
		}
		return out;
	}
	const ODD = /\b(?:undefined|NaN)\b|\[object \w+\]/;
	/** the slices that are made, without those that only say where one is @param {RuleStep} s @param {Readonly<Record<string, Json>>} slices */
	const made = (s, slices) => Object.fromEntries(Object.entries(slices).filter(([k]) => !s.passing.includes(k)));
	/** What is owed to whoever asks, in any app @type {readonly Rule[]} */
	const manners = Object.freeze([
		{
			id: "no-with-a-reason",
			says: "A command that is refused says why",
			each: (s) => s.ok || !!s.why?.trim(),
			breaks: [{ ok: false }, {
				ok: false,
				why: " "
			}],
			fits: [{
				ok: false,
				why: "The basket is empty"
			}]
		},
		{
			id: "no-changes-nothing",
			says: "A command that is refused changes nothing",
			each: (s) => s.ok || same(s.before, s.after),
			breaks: [{
				ok: false,
				why: "No",
				before: { a: 1 },
				after: { a: 2 }
			}],
			fits: [{
				ok: false,
				why: "No",
				before: { a: 1 },
				after: { a: 1 }
			}]
		},
		{
			id: "offered-is-done",
			says: "What is offered can be done: can() and run() agree",
			each: (s) => s.can !== true || s.ok || `It was offered, and then refused: ${s.why ?? ""}`,
			breaks: [{
				can: true,
				ok: false,
				why: "No"
			}],
			fits: [{
				can: "No",
				ok: false,
				why: "No"
			}]
		},
		{
			id: "refused-is-not-done",
			says: "What is not offered is not done either",
			each: (s) => s.can === true || !s.ok || `It was refused (${s.can}), and then done`,
			breaks: [{
				can: "No",
				ok: true
			}]
		},
		{
			id: "plain-words",
			says: "What is said is for a person: no undefined, NaN or [object Object]",
			each: (s) => !ODD.test(`${s.why ?? ""} ${s.said ?? ""}`) || `It says "${s.why ?? s.said}"`,
			breaks: [{ said: "Set undefined to 3" }, {
				ok: false,
				why: "NaN is too much"
			}],
			fits: [{ said: "Nothing is undefinedly large" }]
		},
		{
			id: "never-silent",
			says: "A command that was done changes something, says something or gives something",
			each: (s) => !s.ok || s.changed || s.goes || !!s.outside || !!s.reached?.length || !!s.said || s.gave !== void 0 || !same(s.before, s.after),
			breaks: [{ ok: true }],
			fits: [
				{ said: "It is so already" },
				{ goes: true },
				{ reached: ["a sound"] }
			]
		},
		{
			id: "going-makes-nothing",
			says: "To go somewhere, choose or look changes nothing that was made",
			each: (s) => !s.goes || same(made(s, s.before), made(s, s.after)),
			breaks: [{
				goes: true,
				before: { doc: 1 },
				after: { doc: 2 }
			}],
			fits: [{
				goes: true,
				passing: ["view"],
				before: { view: 1 },
				after: { view: 2 }
			}]
		}
	]);
	/** What undo owes, in any app. They look at a `trial` @type {readonly Rule[]} */
	const undoing = Object.freeze([
		{
			id: "undo-returns",
			says: "Undo gives back exactly what was there",
			each: (s) => !s.undone || same(made(s, s.before), made(s, s.undone)),
			breaks: [{
				before: { a: 1 },
				after: { a: 2 },
				undone: { a: 3 }
			}],
			fits: [{
				before: { a: 1 },
				after: { a: 2 },
				undone: { a: 1 }
			}]
		},
		{
			id: "redo-returns",
			says: "Redo does again exactly what was undone",
			each: (s) => !s.redone || same(made(s, s.after), made(s, s.redone)),
			breaks: [{
				before: { a: 1 },
				after: { a: 2 },
				redone: { a: 1 }
			}],
			fits: [{
				before: { a: 1 },
				after: { a: 2 },
				redone: { a: 2 }
			}]
		},
		{
			id: "one-act-one-step",
			says: "One act is one step of undo",
			each: (s) => (s.steps ?? 0) <= 1 || `It made ${s.steps} steps`,
			breaks: [{ steps: 2 }],
			fits: [{ steps: 1 }, { steps: 0 }]
		},
		{
			id: "nothing-for-good",
			says: "What changes what was made can be undone",
			each: (s) => s.steps === void 0 || s.steps !== 0 || same(made(s, s.before), made(s, s.after)),
			breaks: [{
				steps: 0,
				before: { a: 1 },
				after: { a: 2 }
			}],
			fits: [{
				steps: 1,
				before: { a: 1 },
				after: { a: 2 }
			}]
		},
		{
			id: "no-empty-step",
			says: "A step of undo undoes something",
			each: (s) => !s.steps || s.steps < 0 || !same(made(s, s.before), made(s, s.after)),
			breaks: [{
				steps: 1,
				before: { a: 1 }
			}],
			fits: [{
				steps: 0,
				before: { a: 1 }
			}]
		},
		{
			id: "never-throws",
			says: "A command is done, or refused in words: it does not break",
			each: (s) => !s.threw || `It threw: ${s.threw}`,
			breaks: [{ threw: "x is not a function" }]
		},
		{
			id: "asks-only",
			says: "A command leaves what it was given as it was",
			each: (s) => s.kept !== false,
			breaks: [{ kept: false }]
		},
		{
			id: "soon",
			says: "A command is done before anybody waits for it (a second)",
			each: (s) => (s.ms ?? 0) < 1e3 || `It took ${Math.round(s.ms ?? 0)} ms`,
			breaks: [{ ms: 4e3 }],
			fits: [{ ms: 20 }]
		}
	]);
	// ui/lib/command-graph/live.js
	/** @typedef {import('./index.js').LiveCommand} Command */
	/** @typedef {import('./index.js').LiveEntry} Entry */
	/** @typedef {import('./index.js').LiveOptions} Options */
	/** @typedef {import('./index.js').LiveMore & { ok: boolean, why?: string | undefined, said?: string | undefined }} Ran */
	/** @typedef {import('./index.js').LiveRan} Given */
	/** @typedef {import('./index.js').LiveHow} How */
	/** @typedef {import('./index.js').Fault} Fault */
	/** @typedef {import('./index.js').Json} Json */
	/** @typedef {import('./index.js').Asked} Asked */
	/** @typedef {import('./index.js').Foretold} Foretold */
	/** @typedef {import('./index.js').HelpSource} HelpSource */
	/** @typedef {Readonly<Record<string, Json>>} Slices */
	const HAS = [
		"doc",
		"label",
		"pressed",
		"input",
		"keys",
		"page",
		"shadows",
		"touch",
		"roles",
		"can",
		"acts",
		"asks",
		"outside",
		"words",
		"examples",
		"needs",
		"next",
		"spares",
		"goes",
		"own"
	];
	const NAME = /^[a-zA-Z0-9._-]+$/;
	const EVERYWHERE = "";
	/** @param {unknown} v @returns {v is PromiseLike<unknown>} */
	const waits = (v) => !!v && (typeof v === "object" || typeof v === "function") && typeof Reflect.get(v, "then") === "function";
	/** @param {Slices} a @param {Slices} b @param {import('./index.js').FieldDiff[]} out */
	const differ = (a, b, out) => {
		for (const part of Object.keys({
			...a,
			...b
		})) leaf(part, a[part], b[part], "", out);
		return out;
	};
	/** @param {string} part @param {Json | undefined} a @param {Json | undefined} b @param {string} at @param {import('./index.js').FieldDiff[]} out */
	function leaf(part, a, b, at, out) {
		if (same(a, b)) return;
		if (!named(a) || !named(b)) {
			out.push({
				part,
				path: at || "/",
				before: a,
				after: b
			});
			return;
		}
		for (const k of Object.keys({
			...a,
			...b
		})) leaf(part, a[k], b[k], `${at}/${k.replace(/~/g, "~0").replace(/\//g, "~1")}`, out);
	}
	/** @param {Options} o */
	function createLive(o) {
		const join = o.join ?? ":", holds = Object.entries(o.holds), passing = holds.filter(([, h]) => h.passing).map(([n]) => n), first = holds.length, most = o.log ?? 400, moves = o.moves || {};
		/** @type {Map<string, Entry>} */ const commands = /* @__PURE__ */ new Map();
		/** @type {Set<(q: Asked, more: object) => void>} */ const ears = /* @__PURE__ */ new Set();
		/** what is said while a command runs, for each that has not ended @type {Set<string[]>} */ const hearing = /* @__PURE__ */ new Set();
		/** @type {{ at: number, command: string, args: unknown, how: How }[]} */ const log = [];
		/** @type {Map<string, number>} */ const times = /* @__PURE__ */ new Map();
		/** @type {Fault[]} */ const faults = [];
		/** @type {{ command: string, args: unknown, rule: string, why: string }[]} */ const broken = [];
		/** the keys of each page @type {Map<string, Map<string, Entry[]>> | null} */ let keys = null;
		/** how deep: in a command that another runs, and in what is only tried */
		let deep = 0, trying = 0, shut = false;
		/** what an only tried command asked of the world outside the app's stores, and was not given @type {string[]} */ let reached = [];
		const now = o.now ?? Date.now;
		const blame = (f) => {
			faults.push(Object.freeze(f));
			if (faults.length > 500) faults.shift();
			o.fault?.(f);
		};
		const read = () => Object.fromEntries(holds.map(([n, h]) => [n, h.get()]));
		/** what was made, and not where one is, by what it is and not by what is in it */
		const mark = () => holds.filter(([, h]) => !h.passing).map(([, h]) => h.mark ? h.mark() : h.get());
		const moved = (a) => mark().some((v, i) => v !== a[i]);
		/** @param {string} owner @param {Record<string, Command>} more @param {{ again?: boolean }} [how] again: each takes the place of one that is there */
		function add(owner, more, { again = false } = {}) {
			/** @type {Fault[]} */ const bad = [], made = [];
			for (const [name, command] of Object.entries(more)) {
				const id = owner ? owner + join + name : name, at = `${owner || "the app"} commands.${name}`;
				if (!NAME.test(name)) bad.push(fault("command.name", at, `"${name}" has letters a command name cannot have`, "letters, digits, dots, dashes or underscores", `'do'`));
				if (commands.has(id) && !again) bad.push(fault("command.twice", at, `${id} is there already`, "one command of each name", "another name"));
				if (typeof command?.acts !== "function") bad.push(fault("command.acts", at, "it has no acts()", "what is done, as a function", "acts: (ctx, args) => …"));
				for (const k of Object.keys(command ?? {})) if (!HAS.includes(k)) bad.push(fault("command.option", at, `"${k}" is not something a command has`, HAS.join(", "), near(k, HAS) || "leave it out"));
				made.push({
					id,
					owner,
					name,
					command,
					page: command?.page ?? EVERYWHERE,
					keys: [command?.keys ?? []].flat()
				});
			}
			if (bad.length) throw new FaultError(bad);
			for (const e of made) commands.set(e.id, e);
			keys = null;
			return made;
		}
		const registry = Object.freeze({ commands });
		/** what is wrong with what it was given, or '' @param {Entry} e @param {unknown} args @param {How} how */
		function ill(e, args, how) {
			const mine = o.wrong?.(e, args, how);
			if (mine !== void 0) return mine;
			if (!named(args)) return "Give what it takes by name";
			return wrong(e.command.input ?? { type: "object" }, args);
		}
		/** @param {Entry} e @param {unknown} ctx @param {unknown} args @returns {true | string} */
		function may(e, ctx, args) {
			/** @type {unknown} */ let can;
			try {
				can = e.command.can ? e.command.can(ctx, args) : true;
			} catch (x) {
				blame(fault("command.throws", e.id, `can() threw "${told(x)}"`, "true, or why not", "return true or a sentence", x));
				return `${e.id} cannot tell whether it can be done: ${told(x)}`;
			}
			if (can === true || typeof can === "string" && can) return can;
			blame(fault("command.can", e.id, `can() gave ${JSON.stringify(can) ?? "nothing"}`, "true, or why not, in words", `|| 'say here why not'`));
			return `${e.id} cannot be done now`;
		}
		const none = (id) => {
			const n = near(id, commands.keys());
			return `There is no command ${id}.${n ? ` Did you mean ${n}?` : ""}`;
		};
		/** true, or why not. Nothing is run @param {string} id @param {unknown} [args] @param {How} [how] @returns {true | string} */
		function can(id, args = {}, how = {}) {
			const e = commands.get(id);
			if (shut) return "This is closed";
			if (!e) return none(id);
			const only = {
				...how,
				asking: true
			};
			return around(e, args, only, () => o.refuse?.(e, args, only) || ill(e, args, only) || may(e, o.context(e.owner), args));
		}
		/** @template T @param {Entry} e @param {unknown} args @param {How} how @param {() => T} f @returns {T} */
		const around = (e, args, how, f) => o.around ? o.around(f, how, e, args) : f();
		/** @param {string} id @param {unknown} [given] @param {How} [how] @returns {Given} */
		function run(id, given = {}, how = {}) {
			if (shut) return {
				ok: false,
				why: "This is closed",
				changed: false
			};
			const e = commands.get(id), args = o.read ? o.read(given) : given;
			const silent = !!how.quiet || !!(e && o.quiet?.(e, how)), top = !deep && !trying && !silent;
			if (!e) return tell(top, id, args, {
				ok: false,
				why: none(id),
				changed: false
			}, {});
			/** @type {string[]} */ const said = [];
			const was = mark(), more = top && ears.size ? o.note?.(e, args, how) ?? {} : {};
			const rules = top && o.rules && (o.check ?? false) ? {
				before: read(),
				can: can(id, args, how)
			} : null;
			hearing.add(said);
			if (!silent) ++deep;
			/** @type {Ran} */ let r;
			try {
				r = around(e, args, how, () => go(e, args, how));
			} finally {
				if (!silent) --deep;
				if (trying) hearing.delete(said);
			}
			/** @param {Ran} x @returns {Given} */
			const end = (x) => {
				hearing.delete(said);
				const words = said.join(". ");
				const { waits: _, ...rest } = x;
				/** @type {Ran} */ const all = {
					...rest,
					changed: x.changed || moved(was),
					...x.ok ? words && { said: words } : { why: x.why || words || "Nothing came of it" }
				};
				if (rules) weigh(e, args, all, rules);
				return x.asked ? all : tell(top, id, args, all, more);
			};
			if (!r.waits) return end(r);
			return {
				ok: true,
				changed: moved(was),
				waits: r.waits.then(end)
			};
		}
		/** @param {Entry} e @param {unknown} args @param {How} how @returns {Ran} */
		function go(e, args, how) {
			const no = o.refuse?.(e, args, how) || ill(e, args, how);
			if (no) return {
				ok: false,
				why: no,
				changed: false
			};
			const ctx = o.context(e.owner), can = may(e, ctx, args);
			if (can !== true) {
				o.refused?.(e, args, can, how);
				return {
					ok: false,
					why: can,
					changed: false
				};
			}
			const q = e.command.asks?.(ctx, args, how);
			if (q) {
				if (trying) return {
					ok: true,
					asked: true,
					changed: false
				};
				if (!o.ask) return {
					ok: false,
					why: `${e.id} asks first, and there is nobody here to answer`,
					changed: false
				};
				o.ask(q, (a = args, h = {}) => run(e.id, a, {
					...how,
					...h
				}));
				return {
					ok: true,
					asked: true,
					changed: false
				};
			}
			const begun = () => {
				if (trying || how.quiet) return;
				times.set(e.id, (times.get(e.id) ?? 0) + 1);
				for (let q = log.at(-1); q && moves[e.id]?.includes(q.command); q = log.at(-1)) log.pop();
				log.push({
					at: now(),
					command: e.id,
					args,
					how
				});
				if (log.length > most) log.shift();
				o.began?.(e, args, how);
			};
			if (!how.expect) begun();
			const was = mark(), only = trying > 0;
			/** @param {unknown} x @returns {Ran} */
			const fell = (x) => {
				blame(fault("command.throws", e.id, `acts() threw "${told(x)}"`, "an act that is done, or refused in can()", "ask in can() what must be so", x));
				return {
					ok: false,
					why: o.fell?.(x, e, args, moved(was)) || `${e.id} could not be done: ${told(x)}`,
					changed: moved(was),
					cause: x
				};
			};
			/** what it gave: a list is what is to change in the app's own document @param {unknown} gave @param {boolean} [late] @returns {Ran} */
			const done = (gave, late = false) => {
				if (only && late) return {
					ok: false,
					why: "It was only tried",
					changed: false
				};
				if (how.expect && !late) {
					if (!list(gave) || !how.expect(gave)) return {
						ok: false,
						unlike: true,
						why: `${e.id} would do something else`,
						changed: false
					};
					begun();
				}
				if (gave === false) return {
					ok: false,
					why: "",
					changed: moved(was),
					gave
				};
				const no = list(gave) && o.write ? o.write(gave, {
					entry: e,
					args,
					how,
					ctx,
					late
				}) : "";
				return no !== "" ? {
					ok: false,
					why: no || "",
					changed: moved(was)
				} : {
					ok: true,
					changed: moved(was),
					...gave === void 0 || gave === null ? {} : { gave }
				};
			};
			try {
				const gave = e.command.acts(ctx, args, how);
				if (!waits(gave)) return done(gave);
				return {
					ok: true,
					changed: moved(was),
					waits: Promise.resolve(gave).then((x) => done(x, true)).catch(fell)
				};
			} catch (x) {
				return fell(x);
			}
		}
		/** @param {boolean} top @param {string} id @param {unknown} args @param {Ran} r @param {object} more @returns {Given} */
		function tell(top, id, args, r, more) {
			if (top) {
				const q = Object.freeze({
					command: id,
					args,
					ok: r.ok,
					changed: r.changed,
					...r.ok ? r.said && { said: r.said } : { why: r.why ?? "" },
					...id === o.undo && { back: true }
				});
				for (const f of [...ears]) try {
					f(q, o.noted?.(more) ?? more);
				} catch (x) {
					blame(fault("listener.throws", "heard", told(x), "a listener that does not throw", "catch it there", x));
				}
			}
			return r;
		}
		/** @param {Entry} e @param {unknown} args @param {Ran} r @param {{ before: Slices, can: true | string }} was */
		function weigh(e, args, r, was) {
			if (r.asked || r.unlike) return;
			const step = {
				command: e.id,
				args,
				can: was.can,
				ok: r.ok,
				why: r.why,
				said: r.said,
				gave: r.gave,
				changed: r.changed,
				goes: !!e.command.goes,
				outside: e.command.outside ?? "",
				passing,
				own: e.command.own,
				before: was.before,
				after: read()
			};
			for (const { id, why } of judge(o.rules ?? [], step)) {
				broken.push({
					command: e.id,
					args,
					rule: id,
					why
				});
				blame(fault("rule.broken", e.id, `${id}: ${why}`, o.rules?.find((q) => q.id === id)?.says ?? "", "look at what the command did"));
			}
		}
		/** One more store: a part that keeps something of its own brings it when its file is read. From then on a rule sees it, and what is
		* tried puts it back @param {string} name @param {import('./index.js').Hold<any>} h */
		const hold = (name, h) => {
			if (holds.some(([n]) => n === name)) throw new FaultError([fault("store.twice", name, "there are two stores with this name", "one store for a name", "give it another name")]);
			holds.push([name, h]);
			if (h.passing) passing.push(name);
		};
		/** @template T @param {Slices | null} at @param {() => T} f @returns {T} */
		function aside(at, f) {
			const all = () => {
				++trying;
				try {
					if (at) for (const [n, h] of holds) {
						const v = at[n];
						if (v !== void 0 && v !== h.get()) h.put(v);
					}
					return f();
				} finally {
					--trying;
				}
			};
			const mine = o.aside ? holds.slice(first) : holds, was = mine.map(([, h]) => h.get());
			const back = () => {
				for (const [k, [, h]] of mine.entries()) {
					const v = was[k];
					if (v !== void 0 && !same(v, h.get())) h.put(v);
				}
			};
			try {
				return o.aside ? o.aside(all) : all();
			} finally {
				back();
			}
		}
		/** @param {Slices} was @param {string} why @returns {Foretold} */
		const denied = (was, why) => ({
			ok: false,
			why,
			slices: was,
			changes: [],
			calls: [],
			later: [],
			canUndo: false,
			enabled: [],
			disabled: []
		});
		/** @param {Slices | null} at @param {string} id @param {unknown} args @returns {Foretold} */
		function preview(at, id, args) {
			const e = commands.get(id), was = at ?? read();
			if (!e) return denied(was, none(id));
			if (e.command.outside) return denied(was, `${id} cannot be only tried: ${e.command.outside}`);
			return aside(at, () => {
				const before = read(), up = reached;
				reached = [];
				const r = run(id, args, { confirmed: true }), out = far(id, r, up);
				if (r.waits) return denied(was, `${id} cannot be only tried: it waits for something`);
				if (!r.ok || r.asked) return denied(was, r.why || `${id} asks first`);
				const after = read();
				return {
					ok: true,
					...r.said && { said: r.said },
					...out.length && { reached: out },
					slices: after,
					changes: differ(before, after, []),
					calls: [[id, args]],
					later: [],
					canUndo: o.history?.canUndo ?? false,
					enabled: [],
					disabled: []
				};
			});
		}
		/** the doors that it asked while it was tried. A heavy one, and one that waits, must be told of @param {string} id @param {Given} r @param {string[]} up @returns {string[]} */
		function far(id, r, up) {
			const out = [...new Set(reached)], heavy = out.filter((w) => !o.light?.(w));
			reached = up;
			const mute = (found) => blame(fault("command.outside", id, `it ${found}, and does not say so`, "a command that says what it reaches", `outside: 'why it cannot be only tried'`));
			if (heavy.length) mute(`reaches ${heavy.join(", ")}`);
			if (r.waits) {
				mute("waits for something");
				r.waits.then(null, () => {});
			}
			return out;
		}
		/** A command done aside, then undone, done again by redo, and (again) run once more: all that a rule may ask of it. One that reaches outside is not run, and is null
		* @param {string} id @param {unknown} [args] @param {{ again?: boolean }} [more] @returns {import('./index.js').RuleStep | null} */
		function trial(id, args = {}, { again = false } = {}) {
			const e = commands.get(id);
			if (!e) throw new FaultError([fault("command.unknown", id, none(id), "a command that there is", "its name")]);
			if (e.command.outside) return null;
			return aside(null, () => {
				const before = read(), may = can(id, args), h = o.history, had = h?.steps?.() ?? 0, text = JSON.stringify(args), up = reached, t0 = now();
				reached = [];
				const r = run(id, args, { confirmed: true }), ms = now() - t0, out = far(id, r, up), after = read();
				if (r.waits || r.asked) return null;
				/** @type {import('./index.js').RuleStep} */ const step = {
					command: id,
					args,
					can: may,
					ok: r.ok,
					why: r.why,
					said: r.said,
					gave: r.gave,
					changed: r.changed,
					goes: !!e.command.goes,
					outside: "",
					passing,
					own: e.command.own,
					before,
					after,
					...out.length && { reached: out },
					ms,
					kept: JSON.stringify(args) === text,
					..."cause" in r && { threw: told(r.cause) }
				};
				if (h?.steps) {
					const n = step.steps = h.steps() - had;
					if (n > 0) {
						for (let i = 0; i < n; i++) h.undo();
						step.undone = read();
						for (let i = 0; i < n; i++) h.redo();
						step.redone = read();
					}
				}
				if (again && r.ok) {
					const q = run(id, args, { confirmed: true });
					step.again = {
						ok: q.ok,
						why: q.why,
						after: read()
					};
				}
				return step;
			});
		}
		/** the rules that it breaks, each with why @param {string} id @param {unknown} [args] @param {{ again?: boolean }} [more] */
		const check = (id, args, more) => {
			const s = trial(id, args, more);
			return s ? judge(o.rules ?? [], s) : [];
		};
		/** the app as it would answer in another state @param {Slices} at @returns {HelpSource} */
		const from = (at) => ({
			registry,
			parts: api.parts,
			slices: at,
			can: (id, args) => aside(at, () => can(id, args)),
			context: (owner) => aside(at, () => o.context(owner)),
			preview: (id, args = {}) => preview(at, id, args),
			aside: (id, args = {}) => {
				const p = preview(at, id, args);
				return p.ok ? from(p.slices) : null;
			}
		});
		const keysOf = () => {
			if (keys) return keys;
			/** @type {Map<string, Map<string, Entry[]>>} */ const all = /* @__PURE__ */ new Map();
			for (const e of ordered()) for (const k of e.keys) {
				const page = all.get(e.page) ?? /* @__PURE__ */ new Map();
				all.set(e.page, page);
				page.set(k, [...page.get(k) ?? [], e]);
			}
			return keys = all;
		};
		const ordered = () => {
			const l = [...commands.values()];
			return o.rank ? l.map((e, i) => [
				o.rank?.(e.id) ?? 0,
				i,
				e
			]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]) : l;
		};
		/** the command that a key runs now, or null @param {string} key @param {string} [page] @param {(e: Entry) => boolean} [fits] @returns {Entry | null} */
		const forKey = (key, page = EVERYWHERE, fits = (e) => can(e.id, {}) === true) => {
			for (const p of /* @__PURE__ */ new Set([page, EVERYWHERE])) for (const e of keysOf().get(p)?.get(key) ?? []) if (fits(e)) return e;
			return null;
		};
		/** Keys that mean two things on one page, or take the key of an everywhere one unsaid @returns {Fault[]} */
		function clashes() {
			/** @type {Fault[]} */ const out = [];
			for (const [page, its] of keysOf()) for (const [key, l] of its) {
				const first = l[0];
				for (const e of l.slice(1)) out.push(fault("key.twice", e.id, `${key} is the key of ${first.id} too`, "one command for a key on a page", "another key"));
				if (page !== EVERYWHERE) {
					for (const e of l) for (const g of keysOf().get(EVERYWHERE)?.get(key) ?? []) if (!e.command.shadows?.includes(g.id)) out.push(fault("key.shadow", e.id, `${key} is the key of ${g.id} everywhere`, "another key, or to say that it is meant so", `shadows: ['${g.id}']`));
				}
			}
			return out;
		}
		/** All that is wrong with the commands as they are written. It reads each one whole, so it is for a test @returns {Fault[]} */
		function lint() {
			/** @type {Fault[]} */ const out = [], all = ordered(), written = (o.rules ?? []).filter((r) => r.written);
			const bad = (code, e, found, want, repair) => {
				out.push(fault(code, e.id, found, want, repair));
			};
			for (const e of all) {
				const c = e.command;
				if (typeof c.doc !== "string" || !c.doc.trim()) bad("command.doc", e, "it does not say what it does", "a sentence", `doc: 'Says that …'`);
				if (c.label !== void 0 && (typeof c.label !== "string" || !c.label.trim())) bad("command.label", e, "its label is empty", "one or two words", `label: 'Export'`);
				for (const x of c.examples ?? []) {
					const why = typeof x?.say !== "string" || !x.say ? "an example does not say what it is for" : ill(e, x.args ?? {}, { asking: true });
					if (why) bad("command.examples", e, why, "an input that the command takes, and what it is for", `examples: [{ say: '…', args: {} }]`);
				}
				for (const id of c.spares ?? []) if (!commands.has(id)) bad("command.spares", e, `there is no command ${id}`, "the name of a command", near(id, commands.keys()) || "leave it out");
				for (const w of judge(written, stepOf({
					command: e.id,
					entry: e
				}))) bad(`command.rule:${w.id}`, e, w.why, written.find((r) => r.id === w.id)?.says ?? "", "mend the command");
			}
			return [...out, ...clashes()];
		}
		const api = {
			...o.history && { history: o.history },
			registry,
			add,
			hold,
			ordered,
			run,
			can,
			lint,
			clashes,
			forKey,
			log,
			times,
			faults,
			broken,
			blame,
			from,
			trial,
			check,
			/** what a command would do, done aside @param {string} id @param {unknown} [args] */ preview: (id, args = {}) => preview(null, id, args),
			/** @param {string} id @param {unknown} [args] */ aside: (id, args = {}) => from(read()).aside?.(id, args) ?? null,
			/** @template T @param {() => T} f */ apart: (f) => aside(null, f),
			/** whether it is on, or null for what is not on or off @param {string} id @param {unknown} [args] @returns {boolean | null} */
			pressed(id, args = {}) {
				const e = commands.get(id);
				if (!e?.command.pressed) return null;
				try {
					return !!e.command.pressed(o.context(e.owner), args);
				} catch (x) {
					blame(fault("command.throws", id, `pressed() threw "${told(x)}"`, "true or false", "return a boolean", x));
					return false;
				}
			},
			/** The app's doors to the world (a sound, a file, a network, a dialog) ask this first. True: it is only tried, do nothing @param {string} what */
			reaches(what) {
				if (!trying) return false;
				reached.push(what);
				return true;
			},
			/** words said while a command runs are its answer. Nobody runs one now: false @param {string} text */
			said(text) {
				for (const l of hearing) l.push(text);
				return hearing.size > 0;
			},
			/** @param {(q: Asked, more: object) => void} f */
			heard(f) {
				ears.add(f);
				return () => {
					ears.delete(f);
				};
			},
			/** @param {string} owner */ context: (owner) => o.context(owner),
			get slices() {
				return read();
			},
			get parts() {
				return o.parts?.() ?? [];
			},
			/** is something only being tried */ get trying() {
				return trying > 0;
			},
			get running() {
				return deep > 0;
			},
			close() {
				shut = true;
				ears.clear();
			}
		};
		return api;
	}
	/** a store that is one frozen JSON value @template T @param {T} first */
	function store(first) {
		let v = frozen(plain(first));
		return {
			get: () => v,
			put: (x) => {
				v = frozen(plain(x));
			}
		};
	}
	// ui/lib/command-graph/rehearse.js
	/** What a guest can ask for, from the public words and inputs alone.
	* @param {import('./index.js').CommandList} graph */
	function sheet(graph) {
		const registry = "registry" in graph ? graph.registry : graph;
		/** @type {Set<string>} */ const seen = /* @__PURE__ */ new Set();
		/** @type {string[]} */ const lines = [];
		for (const { id, command: c } of registry.commands.values()) {
			if (seen.has(id) || c.touch === "inner") continue;
			seen.add(id);
			lines.push(id + "  " + c.doc);
			const s = c.input;
			if (s?.properties) for (const [name, arg] of Object.entries(s.properties)) {
				const { description, type, enum: choices, ...limits } = arg;
				const takes = choices?.map((v) => JSON.stringify(v)).join(" | ") || type || "any";
				const more = Object.keys(limits).length ? " " + JSON.stringify(limits) : "";
				lines.push("  " + name + (s.required?.includes(name) ? " " : "? ") + takes + more + (description ? "  " + description : ""));
			}
			else if (s) lines.push("  " + JSON.stringify(s));
			for (const x of c.examples || []) lines.push("  e.g. " + x.say + "  " + JSON.stringify(x.args ?? {}));
		}
		return lines.join("\n");
	}
	/** Count requests as they happen, even the ones that never get into the engine's log.
	* @param {import('./index.js').Stage} s @param {import('./index.js').Take} t */
	function listen(s, t) {
		const graph = "graph" in s ? s.graph : s;
		const offers = () => {
			const line = t.steps.at(-1);
			try {
				if (line && s.help) line.next = structuredClone(s.help.next({ peek: true }));
			} catch (e) {
				t.error ??= told(e);
			}
		};
		const stops = [graph.heard((q) => {
			const line = { ...q };
			t.steps.push(line);
			try {
				if (q.args !== void 0) line.args = structuredClone(q.args);
			} catch (e) {
				t.error ??= told(e);
			}
			offers();
		}), s.settled?.(offers)];
		return () => {
			for (const f of stops) f?.();
		};
	}
	/** Did a hint say this step? What the hint leaves open (`ask`) may be anything.
	* @param {import('./index.js').Hint} h @param {import('./index.js').Asked} q */
	const said = (h, q) => h.command === q.command && same({
		...bare(h.args),
		...pick(q.args, h.ask)
	}, bare(q.args));
	const bare = (a) => named(a) ? a : {};
	const pick = (a, names = []) => Object.fromEntries(Object.entries(bare(a)).filter(([k]) => names.includes(k)));
	/** What the steps tell once all of them are there. @param {import('./index.js').Take} t */
	function read(t) {
		for (const [i, q] of t.steps.entries()) {
			const before = t.steps[i - 1]?.next;
			if (q.next && !q.next.length) t.silent.push(i + 1);
			if (before && !before.some((h) => said(h, q))) t.unsaid.push(i + 1);
			if (!q.ok) t.refused.push({
				command: q.command,
				why: q.why ?? "",
				answered: !!q.next?.length
			});
		}
	}
	/** One try. Even a player that stops short leaves a log and a measure of the work.
	* @template {import('./index.js').Stage} S
	* @param {import('./index.js').RehearsalOptions<S>} o
	* @param {import('./index.js').Task<ReturnType<S['world']>>} task @param {import('./index.js').Player<S>} player */
	async function take(o, task, player) {
		/** @type {import('./index.js').Take} */
		const t = {
			task: task.name,
			player: player.name,
			held: !!task.held,
			done: false,
			steps: [],
			refused: [],
			silent: [],
			unsaid: []
		};
		const fail = (e) => {
			t.error ??= told(e);
			t.done = false;
		};
		/** @type {S | undefined} */ let s;
		/** @type {(() => void) | undefined} */ let stop;
		try {
			s = await o.stage();
			stop = listen(s, t);
			const r = await player.play({
				name: task.name,
				ask: task.ask
			}, s);
			if (r?.wishes) t.wishes = r.wishes;
			const done = task.done(s.world());
			if (done === true) t.done = t.error === void 0;
			else t.missing = done;
		} catch (e) {
			fail(e);
		}
		try {
			stop?.();
			read(t);
			if (s?.hand) {
				t.log = s.hand.log;
				t.friction = s.hand.friction();
			}
		} catch (e) {
			fail(e);
		}
		try {
			await s?.close?.();
		} catch (e) {
			fail(e);
		}
		return t;
	}
	/** One row per task and player. A command and a motion are different counts.
	* @param {import('./index.js').Take} t @returns {import('./index.js').TakeRow} */
	function row(t) {
		const { task, player, held, done, friction: f } = t;
		return {
			task,
			player,
			held,
			done,
			steps: t.steps.length,
			refused: t.refused.length,
			...t.steps[0]?.next && {
				silent: t.silent.length,
				unsaid: t.unsaid.length
			},
			...f && {
				motions: f.motions,
				travel: f.travel,
				scrolls: f.scrolls,
				between: f.between,
				about: f.about,
				idle: f.idle,
				missed: f.refused
			}
		};
	}
	/** @template {import('./index.js').Stage} S
	* @param {import('./index.js').RehearsalOptions<S>} o @returns {Promise<import('./index.js').Rehearsal>} */
	async function rehearse(o) {
		for (const list of [o.tasks, o.players]) if (new Set(list.map((x) => x.name)).size !== list.length) throw Error("Give each task and each player a distinct name");
		/** @type {import('./index.js').Take[]} */ const takes = [];
		for (const task of o.tasks) for (const player of o.players) takes.push(await take(o, task, player));
		return {
			takes,
			table: takes.map(row)
		};
	}
	/** Compare like with like. A held task counts for whether it can still be done. Leave its cost out.
	* @param {import('./index.js').Rehearsal} before @param {import('./index.js').Rehearsal} after
	* @returns {import('./index.js').Comparison} */
	function compare(before, after) {
		/** @type {import('./index.js').Comparison} */
		const out = {
			shorter: [],
			longer: [],
			lost: [],
			gained: [],
			worse: false
		};
		/** @type {import('./index.js').Measure[]} */
		const measures = [
			"steps",
			"refused",
			"silent",
			"unsaid",
			"motions",
			"travel",
			"scrolls",
			"between",
			"about",
			"idle",
			"missed"
		];
		const key = (r) => JSON.stringify([r.task, r.player]);
		const rows = new Map(after.table.map((r) => [key(r), r]));
		for (const a of before.table) {
			const { task, player } = a, b = rows.get(key(a));
			if (a.done && !b?.done) out.lost.push({
				task,
				player
			});
			if (!a.done && b?.done) out.gained.push({
				task,
				player
			});
			if (!a.done || !b?.done || a.held || b.held) continue;
			for (const measure of measures) {
				const was = a[measure], now = b[measure];
				if (was === void 0 || now === void 0 || was === now) continue;
				(now < was ? out.shorter : out.longer).push({
					task,
					player,
					measure,
					before: was,
					after: now
				});
			}
		}
		out.worse = out.lost.length > 0;
		return out;
	}
	// ui/lib/command-graph/testing.js
	/** @param {string} text */
	function smells(text) {
		return text.split(/\r\n?|\n/).filter((line) => /\b(?:undefined|NaN|null)\b|\[object Object\]/.test(line));
	}
	/** @param {string} name @param {number} now @param {number} kept */
	function ratchet(name, now, kept) {
		if (!Number.isFinite(now) || !Number.isFinite(kept)) throw Error(`${name} needs two finite numbers`);
		return {
			ok: now <= kept,
			say: `${name}: ${now}, was ${kept}`,
			kept: Math.min(now, kept)
		};
	}
	/** @param {string} source @param {string} from @param {string} to */
	function planted(source, from, to) {
		const at = source.indexOf(from);
		if (!from || at < 0 || at !== source.lastIndexOf(from)) throw Error(`Expected ${JSON.stringify(from)} exactly once`);
		if (from === to) throw Error("The fault must change the source");
		return source.slice(0, at) + to + source.slice(at + from.length);
	}
	/** @template T
	* @param {readonly T[]} things @param {Record<string, import('./index.js').Relation<T>>} relations
	* @param {(command: string, args?: import('./index.js').Json) => true | string | null | undefined} can */
	function agree(things, relations, can) {
		/** @type {import('./index.js').Claim<T>[]} */ const unasked = [];
		/** @type {(import('./index.js').Claim<T> & { call: import('./index.js').Call, can: true | string })[]} */ const differ = [];
		for (const [relation, r] of Object.entries(relations)) for (const thing of things) {
			const says = r.says(thing), call = r.ask?.(thing);
			const answer = call == null ? null : can(...call);
			if (call == null || answer == null) unasked.push({
				thing,
				relation,
				says
			});
			else if (says !== (answer === true)) differ.push({
				thing,
				relation,
				says,
				call,
				can: answer
			});
		}
		return {
			differ,
			unasked
		};
	}
	/** The paths at which two documents differ, so `there` and `back` can be asked what they left.
	* @param {import('./index.js').Json | undefined} before @param {import('./index.js').Json | undefined} after
	* @returns {string[]} */
	function residue(before, after, at = "") {
		if (Object.is(before, after)) return [];
		if (!before || !after || typeof before !== "object" || typeof after !== "object" || Array.isArray(before) !== Array.isArray(after)) return [at || "/"];
		/** @typedef {{ readonly [key: string]: import('./index.js').Json | undefined }} Fields */
		const a = before, b = after;
		return [.../* @__PURE__ */ new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => residue(a[k], b[k], `${at}/${k.replaceAll("~", "~0").replaceAll("/", "~1")}`));
	}
	/** Hold texts (a manual, the code of a page) against the commands that there are. `unknown`: a full name such as `cart:put` whose part is
	* there and whose command is not. `absent`: public commands that no text names. A short name, as a part uses for its own, is not seen.
	* @param {import('./index.js').CommandList} graph @param {Readonly<Record<string, string>>} texts by the name of each file
	* @param {{ ignore?: readonly string[] }} [o] ignore: names that look like a command and are none
	* @returns {import('./index.js').Mentions} */
	function mentions(graph, texts, { ignore = [] } = {}) {
		const registry = "registry" in graph ? graph.registry : graph, all = [...new Map([...registry.commands.values()].map((q) => [q.id, q])).values()].filter((q) => q.owner !== "");
		const ids = new Set(all.map((q) => q.id)), parts = [...new Set(all.map((q) => q.owner))].sort((a, b) => b.length - a.length).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
		/** @type {import('./index.js').Mentions['unknown']} */ const unknown = [];
		/** @type {Set<string>} */ const met = /* @__PURE__ */ new Set();
		if (parts.length) {
			for (const [file, text] of Object.entries(texts)) for (const [i, line] of text.split(/\r\n?|\n/).entries()) for (const [id] of line.matchAll(new RegExp(`(?<![\\w:/.@-])(?:${parts.join("|")}):[A-Za-z_][\\w-]*`, "g"))) if (ids.has(id)) met.add(id);
			else if (!ignore.includes(id)) {
				const like = near(id, [...ids]);
				unknown.push({
					id,
					file,
					line: i + 1,
					...like && { like }
				});
			}
		}
		return {
			unknown,
			absent: all.filter((q) => q.command.touch !== "inner" && !met.has(q.id) && !ignore.includes(q.id)).map((q) => q.id)
		};
	}
	/** @param {1 | 2 | null} ab @param {1 | 2 | null} ba */
	function verdict(ab, ba) {
		if (ab === 1 && ba === 2) return "A";
		if (ab === 2 && ba === 1) return "B";
		return "no difference";
	}
	// ui/lib/command-graph/tour.js
	/** every way between states, walked: each way begins at the start, and ends there when it can
	*  @param {import('./index.js').Machine} m @returns {import('./index.js').Tour} */
	function tour(m) {
		/** @type {Set<string>} */ const left = /* @__PURE__ */ new Set();
		const of = (s) => m.states[s] || {}, key = (s, by) => s + "\n" + by;
		for (const [s, q] of Object.entries(m.states)) for (const [by, to] of Object.entries(q)) {
			if (!m.states[to]) throw new Error(`${s} goes by ${by} to ${to}, which is no state`);
			left.add(key(s, by));
		}
		/** the shortest way from a state to what is wanted @param {string} from @param {(s: string, by: string, to: string) => boolean} want */
		const way = (from, want) => {
			const seen = /* @__PURE__ */ new Set([from]), next = [{
				at: from,
				steps: []
			}];
			for (const q of next) for (const [by, to] of Object.entries(m.states[q.at] || {})) {
				const steps = [...q.steps, {
					from: q.at,
					by,
					to
				}];
				if (want(q.at, by, to)) return steps;
				if (!seen.has(to)) {
					seen.add(to);
					next.push({
						at: to,
						steps
					});
				}
			}
			return null;
		};
		/** @type {import('./index.js').TourStep[][]} */ const ways = [];
		const fresh = (s, by) => left.has(key(s, by));
		for (let first = way(m.start, fresh); first; first = way(m.start, fresh)) {
			const steps = [...first];
			let at = first.reduce((_, q) => q.to, m.start);
			for (const q of steps) left.delete(key(q.from, q.by));
			while (at !== m.start) {
				const on = Object.entries(of(at)).find(([by]) => fresh(at, by));
				if (!on) break;
				left.delete(key(at, on[0]));
				steps.push({
					from: at,
					by: on[0],
					to: on[1]
				});
				at = on[1];
			}
			if (at !== m.start) {
				const home = way(at, (_, _by, to) => to === m.start);
				if (home) {
					steps.push(...home);
					for (const q of home) left.delete(key(q.from, q.by));
				}
			}
			ways.push(steps);
		}
		const met = new Set(ways.flat().flatMap((q) => [q.from, q.to]));
		met.add(m.start);
		return {
			ways,
			never: Object.keys(m.states).filter((s) => !met.has(s))
		};
	}
	/** every two conditions together at least once @template {Record<string, readonly unknown[]>} T @param {T} of
	*  @param {(c: { [K in keyof T]: T[K][number] }) => boolean} [can] which of them can be at all @returns {{ [K in keyof T]: T[K][number] }[]} */
	function pairs(of, can = () => true) {
		const names = Object.keys(of);
		if (!names.length) return [];
		const lists = names.map((n) => of[n] || []);
		const named = (c) => Object.fromEntries(names.map((n, i) => [n, lists[i]?.[c[i] ?? 0]]));
		let all = [[]], size = 0;
		for (const l of lists) all = all.flatMap((c) => l.map((_, v) => [...c, v]));
		all = all.filter((c) => can(named(c)));
		const met = lists.flatMap((a, i) => lists.map((b, j) => ({
			i,
			j,
			n: b.length,
			many: a.length * b.length
		})).filter((q) => q.j > i || lists.length === 1)).map((q) => ({
			...q,
			from: (size += q.many) - q.many
		}));
		const two = all.map((c) => Int32Array.from(met, (q) => q.from + (c[q.i] ?? 0) * q.n + (c[q.j] ?? 0))), left = new Uint8Array(size);
		let rest = 0;
		for (const l of two) for (const p of l) if (!left[p]) {
			left[p] = 1;
			++rest;
		}
		const adds = new Int32Array(all.length).fill(met.length), chosen = rest ? [] : all.slice(0, 1).map(named);
		while (rest) {
			let best = 0, most = 0;
			for (const [i, l] of two.entries()) if ((adds[i] ?? 0) > most) {
				const n = adds[i] = l.reduce((s, p) => s + (left[p] ?? 0), 0);
				if (n > most) {
					most = n;
					best = i;
				}
			}
			chosen.push(named(all[best] ?? []));
			for (const p of two[best] ?? []) if (left[p]) {
				left[p] = 0;
				--rest;
			}
		}
		return chosen;
	}
	/** Walk the real thing over its tour. `start` makes it anew for each way, `does` has what each step is, and `look` says what is wrong
	*  after a step, or nothing. What is told is the first fault of each way, with the steps to it
	*  @template R @param {import('./index.js').Walk<R>} o @returns {Promise<import('./index.js').Walked>} */
	async function follow(o) {
		const { ways, never } = tour(o.machine), broken = [];
		let steps = 0;
		for (const way of ways) {
			const real = await o.start(), done = [];
			for (const step of way) {
				done.push(step.by);
				++steps;
				/** @type {string | null | undefined} */ let why;
				try {
					const does = o.does[step.by];
					if (!does) throw new Error("nothing does " + step.by);
					await does(real, step);
					why = await o.look(real, step);
				} catch (e) {
					why = told(e);
				}
				if (why) {
					broken.push({
						way: done,
						state: step.to,
						why
					});
					break;
				}
			}
		}
		return {
			ways: ways.length,
			steps,
			never,
			broken
		};
	}
	// ui/lib/command-graph/walk.js
	/** @typedef {import('./index.js').Act} Act */
	/** @typedef {{ act: string, args: unknown }} Done */
	/** @template R @param {import('./index.js').StrollOptions<R>} o @returns {Promise<import('./index.js').Strolled>} */
	async function stroll(o) {
		const rnd = chance(o.seed ?? 1), acts = new Map(o.acts.map((a) => [a.name, a])), names = [...acts.keys()], often = o.acts.flatMap((a) => Array.from({ length: a.often ?? 1 }, () => a.name)), ran = {};
		let refused = 0;
		/** one step and what it broke, or null when it cannot be done now @param {R} real @param {Done} step @param {Record<string, unknown>} note */
		async function go(real, step, note) {
			const act = acts.get(step.act);
			if (!act) return null;
			try {
				if (act.can && await act.can(real, step.args) !== true) return null;
				await act.do(real, step.args);
				await o.settle?.(real);
			} catch (e) {
				return {
					rule: "throws",
					why: told(e)
				};
			}
			for (const [rule, f] of Object.entries(o.rules)) {
				const why = await f(real, step, note);
				if (why && !o.known?.({
					rule,
					why
				})) return {
					rule,
					why
				};
			}
		}
		/** what these break, from the start @param {readonly Done[]} way */
		async function breaks(way) {
			const real = await o.start(), note = {};
			for (const [i, s] of way.entries()) {
				const b = await go(real, s, note);
				if (b) return {
					...b,
					way: way.slice(0, i + 1)
				};
			}
			return null;
		}
		const real = await o.start(), note = {}, way = [], steps = o.steps ?? 100;
		for (let n = 0; n < steps; ++n) {
			const act = acts.get(often[Math.floor(rnd() * often.length)] ?? "");
			if (!act) throw Error("A walk needs something to do");
			const step = {
				act: act.name,
				args: await act.make?.(rnd, real) ?? {}
			};
			const b = await go(real, step, note);
			if (b === null) {
				++refused;
				continue;
			}
			ran[act.name] = (ran[act.name] || 0) + 1;
			way.push(step);
			if (!b) continue;
			let least = await breaks(way), left = o.shrink ?? 60;
			const again = !!least;
			for (let size = Math.ceil(way.length / 2); least && size && left > 0; size = size > 1 ? Math.ceil(size / 2) : 0) for (let i = least.way.length - size; i > -size && left > 0; i -= size) {
				const less = await breaks(least.way.toSpliced(Math.max(0, i), size + Math.min(0, i)));
				--left;
				if (less?.rule === b.rule) least = less;
			}
			return {
				tried: n + 1,
				refused,
				ran,
				never: names.filter((a) => !ran[a]),
				broken: {
					...b,
					way,
					...least,
					again
				}
			};
		}
		return {
			tried: steps,
			refused,
			ran,
			never: names.filter((a) => !ran[a]),
			broken: null
		};
	}
	/** The commands of an engine as acts @param {Pick<import('./index.js').Engine, 'registry' | 'can' | 'run'>} engine @param {{ words?: (name: string) => readonly string[], only?: (id: string) => boolean }} [o] @returns {Act[]} */
	const acts = (engine, o = {}) => [...new Map([...engine.registry.commands.values()].map((q) => [q.id, q])).values()].filter((q) => q.command.touch !== "inner" && (o.only?.(q.id) ?? true)).map((q) => ({
		name: q.id,
		make: (rnd) => made$1(q.command.input, rnd, (n) => {
			const l = o.words?.(n) || ["a", "b"];
			return l[Math.floor(rnd() * l.length)] ?? "";
		}),
		can: (_, args) => engine.can(q.id, args) === true,
		do: (_, args) => {
			engine.run(q.id, args);
		}
	}));
	exports.FaultError = FaultError;
	exports.acts = acts;
	exports.agree = agree;
	exports.asItems = asItems;
	exports.auditTrace = auditTrace;
	exports.checkTrace = checkTrace;
	exports.checkup = checkup;
	exports.clashes = clashes;
	exports.clusterMap = clusterMap;
	exports.compare = compare;
	exports.compileMap = compileMap;
	exports.components = components;
	exports.connectedComponents = connectedComponents;
	exports.coupling = coupling;
	exports.createCommandMap = createCommandMap;
	exports.createEngine = createEngine;
	exports.createHand = createHand;
	exports.createHelp = createHelp;
	exports.createLive = createLive;
	exports.createPreview = createPreview;
	exports.detour = detour;
	exports.drift = drift;
	exports.explore = explore;
	exports.findPaths = findPaths;
	exports.follow = follow;
	exports.foretell = foretell;
	exports.fuzz = fuzz;
	exports.goalPaths = goalPaths;
	exports.habits = habits;
	exports.idle = idle;
	exports.judge = judge;
	exports.keyName = keyName;
	exports.keyOf = keyOf;
	exports.manners = manners;
	exports.matchGoals = matchGoals;
	exports.measure = measure;
	exports.mentions = mentions;
	exports.outline = outline;
	exports.pairs = pairs;
	exports.part = part;
	exports.planted = planted;
	exports.ratchet = ratchet;
	exports.regroup = regroup;
	exports.rehearse = rehearse;
	exports.replay = replay;
	exports.residue = residue;
	exports.roleAllowed = roleAllowed;
	exports.schedule = schedule;
	exports.selectCommands = selectCommands;
	exports.sheet = sheet;
	exports.smells = smells;
	exports.stepOf = stepOf;
	exports.store = store;
	exports.stroll = stroll;
	exports.structure = structure;
	exports.sweep = sweep;
	exports.tour = tour;
	exports.traps = traps;
	exports.undoing = undoing;
	exports.verdict = verdict;
	exports.vouch = vouch;
	return exports;
})({});
