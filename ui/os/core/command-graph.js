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
			this.name = "FaultError";
			this.faults = faults;
		}
	};
	/** the name that was probably meant, or '' @param {string} name @param {Iterable<string>} names */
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
		let row = Array.from({ length: b.length + 1 }, (_, i) => i);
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
	/** what has been through here, and is shared from then on @type {WeakSet<object>} */ const known = /* @__PURE__ */ new WeakSet();
	/** A frozen copy, which shares what is known already. It throws a sentence when something in it is not plain
	* @param {any} v @param {string} [at] @param {object[]} [up] @returns {any} */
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
		/** @type {any} */ let out;
		if (Array.isArray(v)) out = Array.from(v, (q, i) => plain(q === void 0 ? null : q, `${at}[${i}]`, way));
		else {
			const p = Object.getPrototypeOf(v);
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
	/** the same, whatever the order of the names @param {any} a @param {any} b @returns {boolean} */
	function same(a, b) {
		if (Object.is(a, b)) return true;
		if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
		const k = Object.keys(a);
		return k.length === Object.keys(b).length && k.every((q) => Object.hasOwn(b, q) && same(a[q], b[q]));
	}
	/** @param {any} v */
	const what = (v) => v === null ? "null" : Array.isArray(v) ? "a list" : v === void 0 ? "nothing" : typeof v === "string" ? `the text ${JSON.stringify(v.length > 40 ? v.slice(0, 40) + "…" : v)}` : typeof v === "object" ? "an object" : typeof v === "function" ? "a function" : String(v);
	/** @param {Schema} s */
	const kind = (s) => s.enum ? "one of " + s.enum.map((v) => JSON.stringify(v)).join(", ") : {
		object: "an object",
		array: "a list",
		string: "text",
		number: "a number",
		integer: "a whole number",
		boolean: "true or false",
		null: "null"
	}[s.type] || "something";
	/** What is wrong with a value, as a sentence that says what to give, or ''.
	* @param {Schema | undefined} s @param {any} v @param {string} [at] @returns {string} */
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
				if (!Array.isArray(v)) return wants;
				if (v.length < (s.minItems ?? 0)) return `${me} has ${v.length} in it. Give at least ${s.minItems}`;
				if (v.length > (s.maxItems ?? 1e400)) return `${me} has ${v.length} in it. Give at most ${s.maxItems}`;
				for (let i = 0; i < v.length; ++i) {
					const w = wrong(s.items, v[i], `${at || "the list"}[${i}]`);
					if (w) return w;
				}
				return "";
			default: {
				if (!v || typeof v !== "object" || Array.isArray(v)) return wants;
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
	/** what is left out gets its default @param {Schema | undefined} s @param {any} v @returns {any} */
	function filled(s, v) {
		if (v === void 0) return s?.default;
		if (!s?.properties || !v || typeof v !== "object" || Array.isArray(v)) return v;
		const out = { ...v };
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
	* @returns {any} */
	function made(s, rnd, word = () => "x", name = "") {
		if (!s) return {};
		if (s.enum) return s.enum[Math.floor(rnd() * s.enum.length)];
		const count = (a, b) => a + Math.floor(rnd() * (b - a + 1));
		switch (s.type) {
			case "null":
			case void 0: return null;
			case "boolean": return rnd() < .5;
			case "string": return word(name).slice(0, s.maxLength ?? 400).padEnd(s.minLength ?? 0, "x");
			case "array": {
				const n = count(s.minItems ?? 0, Math.min(s.maxItems ?? 4, (s.minItems ?? 0) + 4));
				return Array.from({ length: n }, () => made(s.items, rnd, word, name));
			}
			case "number":
			case "integer": {
				const [least, most] = range(s), lo = least ?? Math.min(-1e3, (most ?? 0) - 1e3), hi = most ?? Math.max(1e3, lo + 1e3);
				const x = hi - rnd() * (hi - lo);
				return s.type === "integer" ? Math.min(hi, Math.max(lo, Math.round(x))) : x;
			}
			default: {
				const o = {};
				for (const [k, q] of Object.entries(s.properties || {})) if (s.required?.includes(k) || rnd() < .5) o[k] = made(q, rnd, word, k);
				return o;
			}
		}
	}
	/** A deeply frozen copy of plain objects and lists, sharing what is already frozen here. Cycles are kept safely.
	* @param {any} v @param {WeakMap<object, any>} [seen] @returns {any} */
	function frozen(v, seen = /* @__PURE__ */ new WeakMap()) {
		if (!v || typeof v !== "object" || known.has(v)) return v;
		if (seen.has(v)) return seen.get(v);
		if (Array.isArray(v)) {
			/** @type {any[]} */ const out = [];
			seen.set(v, out);
			for (let i = 0; i < v.length; ++i) out[i] = frozen(v[i], seen);
			Object.freeze(out);
			known.add(out);
			return out;
		}
		const p = Object.getPrototypeOf(v);
		if (p !== null && Object.getPrototypeOf(p) !== null) return v;
		/** @type {Record<string, any>} */ const out = {};
		seen.set(v, out);
		for (const k of Object.keys(v)) Object.defineProperty(out, k, {
			value: frozen(v[k], seen),
			enumerable: true
		});
		Object.freeze(out);
		known.add(out);
		return out;
	}
	// ui/lib/command-graph/registry.js
	/** @typedef {import('./index.js').Command} Command */
	/** @typedef {import('./index.js').Effect} Effect */
	/** @typedef {import('./index.js').Fault} Fault */
	/** the library's own plug-in has no name, and so its commands have no prefix
	* @typedef {{ name: string, needs?: readonly string[], replaces?: readonly string[], state?: any,
	*   local?: boolean, passing?: boolean, settings?: Record<string, any>, commands?: Record<string, Command>, effects?: Record<string, Effect>,
	*   kinds?: Record<string, any>, [more: string]: any }} Part */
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
	/** @param {readonly Part[]} parts in order @param {Record<string, string | readonly string[] | null>} [wanted] a person's
	* own keys, from a command to its key */
	function register(parts, wanted = {}) {
		/** @type {Fault[]} */ const faults = [];
		const bad = (code, at, found, want, repair) => {
			faults.push(fault(code, at, found, want, repair));
		};
		/** @type {Map<string, Entry>} */ const commands = /* @__PURE__ */ new Map();
		/** @type {Map<string, Effect>} */ const effects = /* @__PURE__ */ new Map();
		/** @type {Map<string, any>} */ const kinds = /* @__PURE__ */ new Map();
		/** @type {Map<string, any>} */ const settings = /* @__PURE__ */ new Map();
		/** @type {Map<string, any>} */ const states = /* @__PURE__ */ new Map();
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
				states.set(p.name, plain(p.state ?? {}, "state"));
			} catch (e) {
				states.set(p.name, plain({}));
				bad(
					"plugin.state",
					at + " state",
					/** @type {Error} */
					e.message,
					"plain JSON",
					"a state of text, numbers, lists and objects"
				);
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
					if (!Array.isArray(s.choices) || !s.choices.length || !s.choices.every((c) => typeof c === "string")) bad("setting.choices", place, "choices is missing or not a list of text", "a non-empty list of text", `choices: ['a', 'b']`);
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
				const help = c || {};
				for (const k of ["needs", "next"]) if (help[k] !== void 0 && typeof help[k] !== "function") bad("command." + k, place, `${k} is not a function`, "a function that gives a list", k === "needs" ? `needs: ctx => [['open', {}]]` : `next: ctx => [{ command: 'close', why: '…' }]`);
				for (const k of ["words", "spares"]) if (help[k] !== void 0 && !(Array.isArray(help[k]) && help[k].every((w) => typeof w === "string"))) bad("command." + k, place, `${k} is not a list of text`, "a list of text", `${k}: ['…']`);
				if (c?.examples !== void 0 && !Array.isArray(c.examples)) bad("command.examples", place, "examples is not a list", "a list", `examples: [{ say: '…', args: {} }]`);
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
		const list = (k) => k == null ? [] : typeof k === "string" ? [k] : [...k];
		for (const id of Object.keys(wanted)) if (!commands.has(id)) {
			const n = near(id, commands.keys());
			bad("keys.command", `keys['${id}']`, `there is no command ${id}`, "the name of a command", n ? `'${n}'` : "leave it out");
		}
		for (const own of [true, false]) for (const e of commands.values()) {
			if (Object.hasOwn(wanted, e.id) !== own || seen.has(e.id)) continue;
			seen.add(e.id);
			const got = [], mine = apart.get(e.owner) || keys;
			for (const k of list(own ? wanted[e.id] : e.command?.keys)) {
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
	// ui/lib/command-graph/tongue.js
	/** @typedef {(s: TemplateStringsArray, ...v: any[]) => string} Tongue */
	/** @param {() => Record<string, string> | undefined} [words] asked each time, for they may change @returns {Tongue} */
	const tongue = (words) => (s, ...v) => {
		let i = 0;
		const k = s.join("{}");
		return (words?.()?.[k] ?? k).replace(/\{(\d*)\}/g, (_, n) => String(v[n || i++]));
	};
	// ui/lib/command-graph/engine.js
	/** @typedef {import('./index.js').LogLine} LogLine */
	/** @typedef {import('./index.js').Later} Later */
	/** @typedef {import('./index.js').Ran} Ran */
	/** @typedef {import('./index.js').Fault} Fault */
	/** @typedef {import('./registry.js').Entry} Entry */
	/** the library's own state is under '' @typedef {Readonly<Record<string, any>>} Slices */
	/** @typedef {readonly [string, any?]} Call */
	/** saw: what it was done to, when it is done again. did: what each step came to, by its number, of those that went by the world outside
	* @typedef {{ command: string, args: any, at: number, saw?: any, did?: Record<string, any> }} Doing */
	/** @typedef {{ slices: Record<string, any>, say: string[], later: any[], n: number, call: Partial<Doing>, looked: boolean, did: Record<string, any> | null }} Work */
	/** what one press of undo takes back @typedef {{ group?: string, calls: Doing[], back: Call[] }} Step */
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
	const MOST$1 = 1e3;
	const LINES$1 = 2e3;
	/** (no Error: a proof is refused a million times, and nobody reads where) */ var Refused = class {
		constructor(why) {
			this.message = why;
		}
	};
	/** @param {string} why @returns {never} */
	const refuse = (why) => {
		throw new Refused(why);
	};
	/** @param {{ parts: readonly import('./registry.js').Part[], thing?: (id: string) => any, data?: any, now?: () => number,
	*   things?: () => Iterable<any>, t?: import('./tongue.js').Tongue, keys?: Record<string, any>, history?: import('./index.js').History,
	*   sees?: (own: any) => Record<string, any>, keeps?: readonly string[], world?: (slices: Slices) => any, moves?: Record<string, readonly string[]>, setting?: (own: any, name: string) => any,
	*   from?: any, log?: number, refuse?: (own: any, command: string) => string, fault?: (f: Fault) => void, check?: boolean, still?: boolean }} o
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
		* @type {{ line: number, was: any }[]} */ let marks = old?.marks ?? [];
		/** @type {Fault[]} */ const faults = old?.faults ?? [];
		/** effects that have begun @type {Map<number, any>} */ const waiting = /* @__PURE__ */ new Map();
		for (const [n, l] of old?.waiting ?? []) {
			const eff = reg.effects.get(full(l.owner, l.effect));
			if (!!eff && (!l.fn || eff.does === l.fn) && [l.done, l.failed].every((c) => c === void 0 || reg.find(c, l.owner))) waiting.set(n, {
				...l,
				stop: l.stop || new AbortController()
			});
		}
		/** the engine that goes on from here @type {any} */ let heir = null;
		/** @type {Set<(e: any) => void>} */ const hears = old?.hears ?? /* @__PURE__ */ new Set();
		/** @type {any[]} */ const news = [];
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
				state: w.slices[owner],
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
		/** the command and what it takes, or why not @param {string} name @param {any} given @param {string} from @param {boolean} inner */
		function read(name, given, from, inner) {
			const e = reg.find(name, from);
			if (!e || !inner && e.command.touch === "inner") {
				const n = near(name, [...reg.commands.values()].filter((q) => inner || q.command.touch !== "inner").map((q) => q.id));
				if (e) return refuse(t`${name} is run by other commands only. Run the one that leads to it`);
				return refuse(t`There is no command ${name}. ` + (n ? t`Did you mean ${n}?` : t`See its commands for all of them`));
			}
			let args = given;
			try {
				args = plain(given === void 0 || given === null ? {} : given, "the input");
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
		* @param {string} name @param {any} given @param {string} from @param {boolean} inner @param {Work} w @param {number} now @returns {Call[]} */
		function step(name, given, from, inner, w, now) {
			if (++w.n > MOST$1) return refuse(t`${name} runs other commands without end. Let it stop`);
			const { e, args } = read(name, given, from, inner), { command, owner } = e;
			const ctx = context(owner, w, now), n = w.n, was1 = w.call.did?.[n];
			w.looked = false;
			/** @type {any} */ let can = true, d;
			if (!was1) try {
				can = command.can ? command.can(ctx, args) : true;
			} catch (x) {
				wrongly(e, "command.throws", `can() threw "${told(x)}"`, "true, or why not", "return true or a sentence", x);
			}
			if (can !== true) {
				if (typeof can !== "string" || !can) wrongly(e, "command.can", `can() gave ${JSON.stringify(can) ?? "nothing"}`, "true, or why not, in words", `|| 'say here why not'`);
				return refuse(can);
			}
			const does = () => {
				try {
					return command.does(ctx, args);
				} catch (x) {
					return wrongly(e, "command.throws", `does() threw "${told(x)}"`, "what is to change", "ask in can() what must be so. The state is frozen: give back a new one in `set`", x);
				}
			};
			d = was1 || does();
			if (d && typeof d.then === "function") {
				/** @type {any} */ d.then(null, () => {});
				wrongly(e, "command.waits", "does() gave a promise", "an answer at once", `later: [{ effect: 'load', done: 'loaded' }], and the waiting in effects.load`);
			}
			if (!d || typeof d !== "object") wrongly(e, "command.done", "does() gave " + (JSON.stringify(d) ?? "nothing"), "an object", "return {}");
			for (const k of Object.keys(d)) if (!DONE.includes(k)) wrongly(e, "command.done", `"${k}" is not something a command gives back`, DONE.join(", "), near(k, DONE) || "leave it out");
			if (o.check && !quiet && !was1 && !same(JSON.parse(JSON.stringify(d)), JSON.parse(JSON.stringify(does())))) wrongly(e, "command.pure", "does() gave two answers to one question", "the same answer each time", "use ctx.now for the time, and no chance");
			if (w.looked) try {
				(w.did ||= {})[n] = plain(d, "what it gave");
			} catch (x) {
				wrongly(e, "command.done", told(x), "plain JSON", "an id in place of a thing", x);
			}
			if (d.set !== void 0) {
				const was = w.slices[owner], names = Object.keys(reg.states.get(owner) || {});
				/** @type {any} */ let set;
				try {
					set = plain(d.set, "set");
				} catch (x) {
					wrongly(e, "command.set", told(x), "plain JSON", "numbers, text, lists and objects", x);
				}
				for (const k of Object.keys(set)) if (!names.includes(k)) wrongly(e, "command.set", `there is no "${k}" in its state`, names.join(", ") || "a state", near(k, names) || `state: { ${k}: … } in the plug-in`);
				if (Object.keys(set).some((k) => !same(was[k], set[k]))) w.slices = {
					...w.slices,
					[owner]: plain(Object.fromEntries(names.map((k) => [k, Object.hasOwn(set, k) && !same(was[k], set[k]) ? set[k] : was[k]])))
				};
			}
			if (d.say !== void 0) {
				if (typeof d.say !== "string") wrongly(e, "command.say", "say is not text", "words", `say: 'Done'`);
				if (d.say) w.say.push(d.say);
			}
			for (const l of d.later || []) {
				const x = reg.effects.get(full(owner, l?.effect));
				if (!x) wrongly(e, "command.later", `there is no effect "${l?.effect}"`, "the name of one of its effects", near(String(l?.effect), Object.keys(partOf(owner)?.effects || {})) || `effects: { ${l?.effect}: { doc, does } }`);
				for (const k of Object.keys(l)) if (!LATER.includes(k)) wrongly(e, "command.later", `"${k}" is not something an effect is begun with`, LATER.join(", "), near(k, LATER) || "leave it out");
				for (const k of [l.done, l.failed]) if (k !== void 0 && !reg.find(k, owner)) wrongly(e, "command.later", `there is no command "${k}" to take the answer`, "the name of a command", near(k, [...reg.commands.keys()].map((q) => q.replace(owner + ":", ""))) || `commands: { ${k}: … }`);
				let input = null;
				try {
					input = plain(l.input === void 0 ? null : l.input, "input");
				} catch (z) {
					wrongly(e, "command.later", told(z), "plain JSON", "input: { id: … }", z);
				}
				const why = wrong(
					/** @type {any} */
					x.input,
					input
				);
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
				if (!q) wrongly(e, "command.back", `there is no command ${JSON.stringify(c?.[0])}`, "commands that take it back", `back: [['${e.name}', { … }]]`);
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
		* @param {readonly Doing[]} calls @param {boolean} inner */
		function work(calls, inner) {
			if (asking) throw Error("A command was run from inside can() or does(). Give it back in `run`");
			asking = true;
			const w = fresh();
			try {
				/** @type {Call[]} */ let back = [];
				/** what each came to that went by the world outside @type {any[]} */ const did = [];
				for (const c of calls) w.call = c, w.n = 0, w.did = null, back = [...step(c.command, c.args, "", inner, w, c.at), ...back], did.push(w.did || c.did || null);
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
		/** how it all stands: what another engine needs to go on from here */
		const stands = () => ({
			slices,
			past,
			future,
			begun,
			at,
			waiting: [...waiting].map(([n, { stop, fn, ...l }]) => [n, l])
		});
		/** @param {any} line what is about to be done, and is not done yet */
		function write(line) {
			const last = marks.at(-1);
			if (!marks.length || log.length - last.line >= most / 4) marks.push({
				line: log.length,
				was: stands()
			});
			else if (moves[line.command]) for (let q; log.length > last.line && (q = log.at(-1)).command && moves[line.command]?.includes(q.command);) log.pop();
			log.push(Object.freeze(line));
			if (log.length <= most) return;
			const n = (marks.find((m) => m.line >= log.length - most) || marks.at(-1)).line;
			log.splice(0, n);
			marks = marks.filter((m) => m.line >= n).map((m) => ({
				...m,
				line: m.line - n
			}));
		}
		/** the state is now this @param {Work} w @param {any} what */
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
				for (let e; e = news.shift();) for (const f of [...hears]) try {
					f(e);
				} catch (x) {
					blame(fault("listener.throws", "on", told(x), "a listener that does not throw", "catch it there", x));
				}
			} finally {
				telling = false;
			}
		}
		/** @param {any} l */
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
			if (o.still) return;
			Promise.resolve().then(() => stop.signal.aborted ? null : x.does(l.input, {
				signal: stop.signal,
				data: o.data
			})).then((a) => {
				let answer;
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
		* @param {number} id @param {{ answer?: any, why?: string }} got @param {unknown} [cause] @param {number} [when] @param {any} [did] */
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
				...got,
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
		* @param {boolean} back @param {number} now @param {{ over: number, each: any[] }} [did] from the log: how many were passed over, and what each came to */
		function turn(back, now, did) {
			const l = back ? past : future, none = back ? t`There is nothing to take back` : t`There is nothing to do again`;
			let first = "";
			for (let i = l.length - 1 - (did?.over || 0); i >= 0; --i) {
				const s = l[i];
				const { w, back: b, why, did: each } = work(back ? s.back.map(([command, args], j) => ({
					command,
					args,
					at: now,
					did: did?.each[j]
				})) : s.calls, true);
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
		/** @param {'undo' | 'redo'} name @param {number} now @param {any} [was] @returns {Ran} */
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
		/** @param {string} command @param {any} args @param {{ group?: string, inner?: boolean, at?: number, did?: any }} q @returns {Ran} */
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
			if (command === "undo" || command === "redo") return history(command, now, q.did);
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
			/** @type {any} */ const line = {
				at: now,
				command: e.id
			};
			if (Object.keys(read1).length || Array.isArray(read1)) line.args = read1;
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
			})), true);
			slices = was;
			const differs = r.w ? Object.keys(was).filter((k) => !partOf(k)?.passing && !same(
				was[k],
				/** @type {Work} */
				r.w.slices[k]
			)) : [];
			if (!r.w) blame(fault("command.back", at1, `it cannot be taken back: ${r.why}`, "commands that can be done after it", "back: [[…]]"));
			else if (differs.length) blame(fault("command.back", at1, `taking it back leaves another state in ${differs.map((k) => k || "the library").join(", ")}`, "the state that was", "give the old value to the command that sets it"));
		}
		/** @type {any} */ let self;
		const api = {
			run: (command, args, q = {}) => {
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
			/** for the library alone: also what only commands run @param {string} command @param {any} [args] */
			inner: (command, args) => run(command, args, { inner: true }),
			/** true, or why not. All of it is tried on the side, with what it runs, and nothing is changed
			* @param {string} command @param {any} [args] @returns {true | string} */
			can(command, args) {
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
			},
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
					return self.can("undo") === true;
				},
				get canRedo() {
					return self.can("redo") === true;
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
			/** @param {(e: { command?: string, effect?: string, args?: any, said: string, was: Slices, now: Slices }) => void} f */
			on(f) {
				hears.add(f);
				return () => {
					hears.delete(f);
				};
			},
			/** All that is asked for from outside, refused or done: for help (help.js), which learns as much from what did not work
			* @param {(q: import('./index.js').Asked) => void} f */
			heard(f) {
				askers.add(f);
				return () => {
					askers.delete(f);
				};
			},
			parts: o.parts,
			/** the engine as it would answer in another state, on the side @param {Slices} at */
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
					can: (c, a) => there(() => api.can(c, a)),
					aside: (c, a) => {
						const to = quietly(() => api.after(at, c, a)).to;
						return to ? api.from(to) : null;
					}
				};
			},
			/** where one command leads, on the side, or null @param {string} command @param {any} [args] */
			aside: (command, args) => api.from(slices).aside(command, args),
			/** for a replay: the answer to an effect, by its number @param {any} line */
			answer: (line) => settle(line.id, "why" in line ? { why: line.why } : { answer: line.answer ?? null }, void 0, line.at, line.did),
			/** for a replay @param {any} line */
			again(line) {
				at = Math.max(at, line.at);
				return run(line.command, line.args, {
					group: line.group,
					inner: line.inner,
					at: line.at,
					did: line.did
				});
			},
			/** how it all stood before the first line of the log */
			get base() {
				return marks[0]?.was ?? stands();
			},
			/** One command from any state, on the side: where it leads, what it begins, or why not. It is what a proof walks by
			* (graph.js). Nothing here is changed, but a command that is wrong is a fault
			* @param {Slices} from @param {string} command @param {any} [args] @param {boolean} [inner] */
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
					if (o.check) proven(reg.find(command, ""), w, back, 0);
					return {
						why,
						to: Object.freeze(w.slices),
						later: w.later.map((l) => ({
							...l,
							effect: full(l.owner, l.effect),
							done: l.done && reg.find(l.done, l.owner)?.id,
							failed: l.failed && reg.find(l.failed, l.owner)?.id
						}))
					};
				} finally {
					slices = was;
				}
			},
			/** for the engine that goes on from here: all that it needs. This one is closed by `close(engine)` then */
			hand: () => ({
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
			/** @param {any} [other] the engine that goes on from here, with those who listen, and with what is waited for */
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
		self = api;
		return api;
	}
	/** Plays a log again, with nothing asked: the effects have their answers from it. It throws when a line cannot be done
	* @param {Parameters<typeof createEngine>[0]} o @param {readonly LogLine[]} log
	* @param {any} [base] how it all stood before the first line, as `base` of the engine gives it. Without it, as at the start */
	function replay(o, log, base) {
		const e = createEngine({
			...o,
			still: true,
			...base ? { from: { hand: () => base } } : {}
		});
		for (const [i, line] of log.entries()) {
			const l = line;
			if ("effect" in line) {
				if (!e.answer(l)) throw Error(`line ${i}: nothing waits for the answer ${l.id} of ${l.effect}`);
			} else {
				const r = e.again(l);
				if (!r.ok) throw Error(`line ${i}: ${l.command} was done and now is not: ${r.why}`);
			}
		}
		return e;
	}
	// ui/lib/command-graph/graph.js
	/** @typedef {import('./index.js').WalkOptions} Options */
	/** @typedef {import('./index.js').Step} Step */
	/** @typedef {{ slices: any, waits: readonly any[] }} State what is so, and the effects that have not answered yet */
	/** @typedef {{ to?: State, why?: string, broken?: string }} Went */
	const TRIES = 200;
	const NEAR = 24;
	/** Inputs that a schema has: each choice, each number of a short range, and where there are too many the least and the most, with and without
	* what may be left out @param {any} s @param {(name: string) => readonly any[] | undefined} named what somebody said to try for a name
	* @param {(name: string) => void} some told of what has more than is tried here @param {string} [name] @returns {Generator<any>} */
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
			else if (s.type === "integer" && least !== void 0 && most !== void 0 && n <= NEAR) yield* Array.from({ length: n }, (_, i) => lo + i);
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
			/** @param {number} i @param {any} got @returns {Generator<any>} */
			const from = function* (i, got) {
				const at = l[i];
				if (!at) {
					yield got;
					return;
				}
				const [k, q] = at;
				if (!s.required?.includes(k)) yield* from(i + 1, got);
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
	* @param {readonly any[]} parts @param {Options} o */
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
		/** @param {State} s @param {Step} c @returns {Went} */
		function go(s, c) {
			if (c.outside) return next(s, s.waits, c.outside, c.args, true);
			const l = c.effect === void 0 ? null : s.waits[c.wait ?? 0], rest = l ? s.waits.filter((q) => q !== l) : s.waits;
			if (c.effect !== void 0 && l?.effect !== c.effect) return { why: "Nothing waits for that" };
			return next(s, rest, l ? c.why === void 0 ? l.done : l.failed : c.command, l ? {
				input: l.input,
				...c.why === void 0 ? { answer: c.answer ?? null } : { why: c.why }
			} : c.args, !!l);
		}
		/** @param {State} s @param {readonly any[]} rest what waits still @param {string | undefined} name @param {any} args @param {boolean} told by the world, which cannot be refused @returns {Went} */
		function next(s, rest, name, args, told) {
			faults.length = 0;
			const r = name === void 0 ? {
				to: s.slices,
				later: [],
				why: ""
			} : e.after(s.slices, name, args, told);
			if (faults[0]) return { broken: faults[0] };
			if (r.why) return told ? { broken: `${name} did not take an answer: ${r.why}` } : { why: r.why };
			const to = {
				slices: r.to,
				waits: [...rest.filter((q) => !r.later?.some((n) => n.key !== void 0 && n.key === q.key && n.owner === q.owner)), ...r.later || []]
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
			wrongIn
		};
	}
	/** Every state, from the first one out, so that what is found is found by the shortest way
	* @param {readonly any[]} parts @param {Options} [o] @returns {import('./index.js').Graph} */
	function explore(parts, o = {}) {
		const m = model(parts, o), most = o.most ?? 5e3, first = m.wrongIn(m.start);
		/** @type {{ state: State, by: Step | null, up: number }[]} */ const states = [{
			state: m.start,
			by: null,
			up: -1
		}];
		/** @type {any[]} */ const steps = [], able = /* @__PURE__ */ new Set();
		const key = (s) => JSON.stringify([o.see ? o.see(s.slices) : s.slices, s.waits]), seen = /* @__PURE__ */ new Map([[key(m.start), 0]]);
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
		if (first) return graph({
			why: first,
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
			if (c.command) able.add(c.command);
			const k = key(r.to);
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
	/** Far, by chance, where there are too many states to try all. The same seed goes the same way
	* @param {readonly any[]} parts @param {Options & { seed?: number, steps?: number }} [o] @returns {import('./index.js').Fuzzed} */
	function fuzz(parts, o = {}) {
		const m = model(parts, o);
		let s = m.start, refused = 0;
		const rnd = chance(o.seed ?? 1);
		const one = (l) => l[Math.floor(rnd() * l.length)];
		/** what breaks when these are done one after another, and those that are refused are left out @param {readonly Step[]} l */
		const breaks = (l) => {
			let q = m.start;
			for (const c of l) {
				const r = m.go(q, c);
				if (r.broken) return r.broken;
				if (r.to) q = r.to;
			}
			return "";
		};
		/** @type {Step[]} */ let way = [];
		for (let n = 0; n < (o.steps ?? 1e3); ++n) {
			const waits = m.answers(s);
			if (!m.commands.length && !waits.length) break;
			const q = !m.commands.length || waits.length && rnd() < .4 ? null : one(m.commands);
			const c = q ? {
				command: q.id,
				args: made(q.command.input, rnd, (name) => one(m.word(name)) ?? "x")
			} : one(waits), r = m.go(s, c);
			if (!r.broken) {
				if (r.to) {
					s = r.to;
					way.push(c);
				} else ++refused;
				continue;
			}
			way.push(c);
			for (let i = way.length - 2; i >= 0; --i) {
				const less = way.toSpliced(i, 1);
				if (breaks(less)) way = less;
			}
			for (let less; less = smaller(way).find(breaks);) way = less;
			return {
				tried: n + 1,
				refused,
				broken: {
					why: breaks(way),
					way
				}
			};
		}
		return {
			tried: o.steps ?? 1e3,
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
	// ui/lib/command-graph/hand.js
	/** @typedef {{ x: number, y: number }} Point */
	/** @typedef {{ shift?: boolean, alt?: boolean, own?: boolean, touch?: boolean }} Keys own: Cmd on a Mac, Ctrl elsewhere */
	/** @typedef {{
	*   box: () => { x: number, y: number, w: number, h: number },
	*   point?: (place: any) => Point | null,
	*   place?: (p: Point) => any,
	*   down?: (e: any) => void, move?: (e: any) => void, up?: (e: any) => void, over?: (e: any) => void,
	*   twice?: (e: any) => void, menu?: (e: any) => void,
	*   scroll?: (x: number, y: number) => void, pinch?: (by: number, p: Point) => void }} Surface
	* box: where its window is on the page. point: where a place is in that window (it may be outside), or null when there is none.
	* place: the place at a point, in plain JSON */
	/** @typedef {{ hand: string, on: string, at?: any, to?: any, via?: readonly any[], by?: any, keys?: Keys }} Motion via: the places that a drag goes by */
	/** @typedef {Motion & { ok: boolean, travel: number, did: string[], why?: string }} Line */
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
	/** @param {{ heard?: (f: (q: { command: string, ok: boolean }) => void) => any, goes?: (id: string) => boolean, log?: number }} [o]
	* heard: tells of each command that is asked for (an engine's, or a help's source). goes: does a command only go about, and change nothing? */
	function createHand(o = {}) {
		/** @type {Map<string, Surface>} */ const things = /* @__PURE__ */ new Map();
		/** @type {Line[]} */ const log = [];
		/** where the pointer is on the page @type {Point | null} */ let at = null;
		/** the commands that came of the motion under way @type {string[] | null} */ let did = null;
		/** (what is heard after a motion has ended, and before the next, came of it late: it had to wait for something) */
		const stop = o.heard?.((q) => {
			const l = did || log.at(-1)?.did;
			if (q.ok && l && l.at(-1) !== q.command) l.push(q.command);
		});
		const keep = (l) => {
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
		/** the point of a place that is in sight, or why not @param {Surface} s @param {{ w: number, h: number }} b @param {any} place @returns {Point | string} */
		function seen(s, b, place) {
			const p = s.point ? s.point(place) : {
				x: b.w / 2,
				y: b.h / 2
			};
			if (!p) return `There is no place ${JSON.stringify(place)} in it`;
			return p.x >= 0 && p.y >= 0 && p.x <= b.w && p.y <= b.h ? p : "It is out of sight. Scroll to it first";
		}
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
		/** @param {string} hand @param {(s: Surface, e: any) => void} f */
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
			/** a thing that can be pointed at. Gives back how it is taken away @param {string} name @param {Surface} s */
			put(name, s) {
				things.set(name, s);
				return () => {
					if (things.get(name) === s) things.delete(name);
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
			/** @param {string} on @param {any} from @param {any} to @param {Keys} [keys] @param {readonly any[]} [via] the places it goes by, for a stroke that is not straight */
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
			/** by: 2 is twice as large @param {string} on @param {number} by @param {any} [place] */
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
			/** scrolls until a place is in sight, and not at all when it is @param {string} on @param {any} place @param {number} [edge] */
			reach(on, place, edge = 24) {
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
					const r = m.hand === "drag" ? hand.drag(m.on, m.at, m.to, m.keys, m.via) : m.hand === "scroll" ? hand.scroll(m.on, m.by) : m.hand === "pinch" ? hand.pinch(m.on, m.by, m.at) : /** @type {any} */ hand[m.hand](m.on, m.at, m.keys);
					out.push(r);
					if (!r.ok) break;
				}
				return out;
			},
			/** Where the work went. made: motions that changed something. about: those that only went about (a tool, a scroll, a choice).
			* idle: presses and drags of which nothing came. between: how often the hand left one thing for another @param {readonly Line[]} [l] */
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
	// ui/lib/command-graph/help.js
	/** @typedef {import('./index.js').Asked} Asked */
	/** @typedef {import('./index.js').Hint} Hint */
	/** @typedef {import('./index.js').HelpSource} Source */
	/** @typedef {import('./index.js').Command<any, any, any>} Command */
	/** @typedef {{ id: string, owner: string, name: string, command: Command, keys?: readonly string[] }} Entry */
	/** @typedef {readonly [string, any?]} Call */
	const MOST = 500;
	const ROW = 3;
	const FAR = 300;
	const PATIENCE = 3;
	/** words that say nothing of what is wanted */
	const EMPTY = new Set("a an the to of in on at it is i me my this that and or for with how do can want would like please some".split(" "));
	/** @param {string} s */
	const words = (s) => (s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\p{N}#]+/gu) || []).map((w) => w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
	/** how near two words are: 1 the same, 0 not at all @param {string} a wanted @param {string} b @param {boolean} [slip] a slip of the pen is forgiven */
	const like = (a, b, slip) => a === b ? 1 : a.length > 2 && b.startsWith(a) ? .7 : b.length > 3 && a.startsWith(b) ? .6 : slip && a.length > 3 && b.length > 3 && near(a, [b]) ? .4 : 0;
	/** @param {readonly any[]} l @returns {number} */
	const given = (l) => l.reduce((n, v) => n + (v && typeof v === "object" ? given(Object.values(v)) : v === void 0 ? 0 : 1), 0);
	/** @param {Source} e an engine, or anything else that has commands of this shape
	* @param {{ start?: (ctx: any) => readonly Hint[], t?: import('./tongue.js').Tongue }} [o] start: what to offer when nothing was done yet */
	function createHelp(e, o = {}) {
		const t = o.t || tongue();
		/** the words of each command, read once @type {WeakMap<Command, { id: string[], say: [string[], number][], examples: { x: any, says: string[] }[] }>} */ const read = /* @__PURE__ */ new WeakMap();
		/** @type {Asked[]} */ const asked = [];
		/** hints that somebody does not want to see again @type {any[]} */ const quiet = [];
		/** what had been made when each hint that stands was first given, and how much is made by now @type {Map<string, number>} */ let given0 = /* @__PURE__ */ new Map();
		let made0 = 0;
		const stop = e.heard?.((q) => {
			asked.push(q);
			if (q.ok && q.changed && !q.back && !entry(q.command)?.command.goes) ++made0;
			if (asked.length > MOST) asked.shift();
		});
		/** @returns {Entry[]} */
		const all = () => [...new Map([...e.registry.commands.values()].filter((q) => q.command.touch !== "inner").map((q) => [q.id, q])).values()];
		const entry = (id, from = "") => e.registry.commands.get(full(from, id)) || e.registry.commands.get(id);
		/** hints of one command, by whole names, and only those that can be done now
		* @param {readonly any[] | undefined} l @param {string} from @param {Source} at @returns {Hint[]} */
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
		/** the calls that a command says would make it possible @param {Entry} q @param {any} args @param {Source} at @returns {Call[]} */
		const needs = (q, args, at) => (q.command.needs?.(at.context(q.owner), args) || []).map(([c, a]) => [entry(c, q.owner)?.id ?? c, a ?? {}]);
		/** What to do first so that this can be done: [] when it can be done now, null when no way was found. What the command says itself is
		* tried first, and then what the engine can try on the side, the shortest way
		* @param {string} id @param {any} [args] @param {Source} [at] @returns {Call[] | null} */
		function way(id, args = {}, at = e) {
			const q = entry(id);
			if (!q) return null;
			if (at.can(q.id, args) === true) return [];
			/** @param {Source} s @param {Entry} c @param {any} a @param {number} deep @returns {Call[] | null} */
			const said = (s, c, a, deep) => {
				if (s.can(c.id, a) === true) return [];
				if (!deep) return null;
				/** @type {Call[]} */ const l = [];
				for (const [n, b] of needs(c, a, s)) {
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
			const calls = all().filter((c) => c.id !== q.id && !["undo", "redo"].includes(c.id)).flatMap((c) => c.command.input?.required?.length ? (c.command.examples || []).map((x) => [c.id, x.args]) : [[c.id, {}]]);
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
		* @param {string} id @param {any} [args] */
		function about(id, args) {
			const q = entry(id);
			if (!q) return null;
			const c = q.command, s = c.input, example = c.examples?.[0], a = args ?? example?.args ?? {}, can = e.can(q.id, a);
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
		* see in how it all stands. Only what can be done, and never what was done just now @param {{ most?: number }} [q] @returns {Hint[]} */
		function next({ most = 3 } = {}) {
			const last = asked.at(-1), done = asked.findLast((q) => q.ok && !q.back), l = [];
			if (last && !last.ok) {
				const first = way(last.command, last.args)?.[0], q = entry(last.command);
				if (first) l.push(...sound([{
					command: first[0],
					args: first[1],
					why: t`Then ${q?.command.label || last.command} can be done`
				}], "", e));
				if (!q) for (const x of find(last.command.replace(/[.:]/g, " "), { most: 2 })) l.push({
					command: x.id,
					args: x.example?.args ?? {},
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
			if (q) l.push(...sound(q.command.next?.(e.context(q.owner), done.args ?? {}), q.owner, e));
			else l.push(...sound(o.start?.(e.context("")), "", e));
			for (const p of [...e.parts || []].sort((a, b) => Number(b.name === q?.owner) - Number(a.name === q?.owner))) l.push(...sound(p.hints?.(e.context(p.name)), p.name, e));
			const is = (a, b) => a.command === b.command && same(JSON.parse(JSON.stringify(a.args ?? {})), JSON.parse(JSON.stringify(b.args ?? {})));
			const good = l.filter((h, i) => !(done && is(h, done)) && !quiet.some((x) => is(h, x)) && l.findIndex((x) => is(h, x)) === i);
			const key = (h) => h.command + JSON.stringify(h.args ?? {}), standing = new Map(good.map((h) => [key(h), given0.get(key(h))]));
			given0 = new Map([...standing].flatMap(([k, v]) => v === void 0 ? [] : [[k, v]]));
			const out = good.filter((h) => made0 - (standing.get(key(h)) ?? made0) < PATIENCE).slice(0, most);
			for (const h of out) if (!given0.has(key(h))) given0.set(key(h), made0);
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
		* back, how much had to be given, and what would have spared it @param {readonly Asked[]} [l] */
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
	* possible, and each example can be done somewhere @param {readonly any[]} parts @param {import('./index.js').WalkOptions} [o] @returns {{ whole: boolean, wrong: string[] }} */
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
				if (at.can(q.id, x.args) === true) {
					shown.add(q.id + x.say);
					continue;
				}
				/** @type {any} */ let to = at;
				const l = q.command.needs?.(at.context(q.owner), x.args) || [];
				for (const [c, a] of l) to = to && to.aside(e.registry.find(c, q.owner)?.id ?? c, a);
				if (l.length && to?.can(q.id, x.args) !== true) wrong.add(`${q.id} needs ${l.map((c) => c[0]).join(", ")}, and then it cannot be done`);
			}
		}
		for (const c of g.steps) {
			const q = c.command && e.registry.find(c.command, "");
			if (q) {
				const at = e.from(
					/** @type {any} */
					g.states[c.to].state
				);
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
	* @template {{ id: string, keys?: string | readonly string[] }} C @param {Iterable<C>} commands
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
	// ui/lib/command-graph/rehearse.js
	/** What a guest can ask for, from the public words and inputs alone.
	* @param {import('./index.js').CommandList} graph */
	function sheet(graph) {
		const registry = "registry" in graph ? graph.registry : graph;
		const seen = /* @__PURE__ */ new Set(), lines = [];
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
		return ("graph" in s ? s.graph : s).heard((q) => {
			/** @type {import('./index.js').Take['steps'][number]} */
			const line = { ...q };
			const step = t.steps.push(line);
			try {
				if (q.args !== void 0) line.args = structuredClone(q.args);
				if (s.help) {
					line.next = structuredClone(s.help.next());
					if (!line.next.length) t.silent.push(step);
				}
			} catch (e) {
				t.error ??= told(e);
			}
			if (!q.ok) t.refused.push({
				command: q.command,
				why: q.why ?? "",
				answered: !!line.next?.length
			});
		});
	}
	/** One try. Even a player that stops short leaves a log and a measure of the work.
	* @template {import('./index.js').Stage} S
	* @param {import('./index.js').RehearsalOptions<S>} o
	* @param {import('./index.js').Task} task @param {import('./index.js').Player<S>} player */
	async function take(o, task, player) {
		/** @type {import('./index.js').Take} */
		const t = {
			task: task.name,
			player: player.name,
			held: !!task.held,
			done: false,
			steps: [],
			refused: [],
			silent: []
		};
		const fail = (e) => {
			t.error ??= told(e);
			t.done = false;
		};
		let s, stop;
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
			...t.steps[0]?.next && { silent: t.silent.length },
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
		const takes = [];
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
	// ui/lib/command-graph/tour.js
	/** every way between states, walked: each way begins at the start, and ends there when it can
	*  @param {import('./index.js').Machine} m @returns {import('./index.js').Tour} */
	function tour(m) {
		const left = /* @__PURE__ */ new Set(), of = (s) => m.states[s] || {}, key = (s, by) => s + "\n" + by;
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
		const ways = [], fresh = (s, by) => left.has(key(s, by));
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
	/** every two conditions together at least once @template {Record<string, readonly any[]>} T @param {T} of
	*  @param {(c: any) => boolean} [can] which of them can be at all @returns {{ [K in keyof T]: T[K][number] }[]} */
	function pairs(of, can = () => true) {
		const names = Object.keys(of);
		let all = [{}];
		for (const n of names) all = all.flatMap((c) => (of[n] || []).map((v) => ({
			...c,
			[n]: v
		})));
		all = all.filter(can);
		const two = (c) => names.flatMap((a, i) => names.slice(i + 1).map((b) => JSON.stringify([
			a,
			of[a]?.indexOf(c[a]),
			b,
			of[b]?.indexOf(c[b])
		])));
		const left = new Set(all.flatMap(two)), chosen = [];
		while (left.size || !chosen.length && all.length) {
			let best = all[0], most = -1;
			for (const c of all) {
				const n = two(c).filter((p) => left.has(p)).length;
				if (n > most) {
					most = n;
					best = c;
				}
			}
			chosen.push(best);
			for (const p of two(best)) left.delete(p);
			if (!most) break;
		}
		return chosen;
	}
	/** Walk the real thing over its tour. `start` makes it anew for each way, `does` has what each step is, and `look` says what is wrong
	*  after a step, or nothing. What is told is the first fault of each way, with the steps to it
	*  @param {import('./index.js').Walk} o @returns {Promise<import('./index.js').Walked>} */
	async function follow(o) {
		const { ways, never } = tour(o.machine), broken = [];
		let steps = 0;
		for (const way of ways) {
			const real = await o.start(), done = [];
			for (const step of way) {
				done.push(step.by);
				++steps;
				let why;
				try {
					const does = o.does[step.by];
					if (!does) throw new Error("nothing does " + step.by);
					await does(real, step);
					why = await o.look(real, step);
				} catch (e) {
					why = String(
						/** @type {any} */
						e?.message ?? e
					);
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
	/** @typedef {import('./index.js').StrollOptions} Options */
	/** @param {Options} o @returns {Promise<import('./index.js').Strolled>} */
	async function stroll(o) {
		const rnd = chance(o.seed ?? 1), acts = new Map(o.acts.map((a) => [a.name, a])), names = [...acts.keys()], often = o.acts.flatMap((a) => Array(a.often ?? 1).fill(a.name)), ran = {};
		let refused = 0;
		/** one step and what it broke, or null when it cannot be done now @param {any} real @param {{ act: string, args: any }} step @param {any} note */
		async function go(real, step, note) {
			const act = acts.get(step.act);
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
		/** what these break, from the start @param {readonly any[]} way */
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
			const act = acts.get(often[Math.floor(rnd() * often.length)]), step = {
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
	/** The commands of an engine as acts @param {any} engine @param {{ words?: (name: string) => readonly string[], only?: (id: string) => boolean }} [o] @returns {Act[]} */
	const acts = (engine, o = {}) => [...new Map([...engine.registry.commands.values()].map((q) => [q.id, q])).values()].filter((q) => q.command.touch !== "inner" && (o.only?.(q.id) ?? true)).map((q) => ({
		name: q.id,
		make: (rnd) => made(q.command.input, rnd, (n) => {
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
	exports.asItems = asItems;
	exports.clashes = clashes;
	exports.compare = compare;
	exports.createEngine = createEngine;
	exports.createHand = createHand;
	exports.createHelp = createHelp;
	exports.explore = explore;
	exports.follow = follow;
	exports.fuzz = fuzz;
	exports.keyName = keyName;
	exports.keyOf = keyOf;
	exports.pairs = pairs;
	exports.planted = planted;
	exports.ratchet = ratchet;
	exports.rehearse = rehearse;
	exports.replay = replay;
	exports.sheet = sheet;
	exports.smells = smells;
	exports.stroll = stroll;
	exports.tour = tour;
	exports.vouch = vouch;
	return exports;
})({});
