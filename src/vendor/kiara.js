// node_modules/@kapoorlabs/kiara-ts/dist/errors.js
var KiaraError = class extends Error {
	code;
	details;
	constructor(code, message, details) {
		super(message);
		this.name = "KiaraError";
		this.code = code;
		this.details = details;
	}
};
var SchemaValidationError = class extends KiaraError {
	constructor(message, code, details) {
		super(code, message, details);
		this.name = "SchemaValidationError";
	}
};
var QueryValidationError = class extends KiaraError {
	constructor(message, code, details) {
		super(code, message, details);
		this.name = "QueryValidationError";
	}
};
var NormalizationError = class extends KiaraError {
	constructor(message, code, details) {
		super(code, message, details);
		this.name = "NormalizationError";
	}
};
var StoreStateError = class extends KiaraError {
	constructor(message, details) {
		super("STORE_INVALID_STATE", message, details);
		this.name = "StoreStateError";
	}
};
// node_modules/@kapoorlabs/kiara-ts/dist/schema/define-schema.js
var KNOWN_SECONDARY_TYPES = /* @__PURE__ */ new Set([
	"commaSeparatedStrings",
	"commaSeparatedNumbers",
	"commaSeparatedDates",
	"commaSeparatedDateTimes",
	"commaSeparatedNumericRanges",
	"commaSeparatedDateRanges",
	"commaSeparatedDateTimeRanges",
	"dateFormat",
	"dateTimeFormat",
	"dateRange",
	"dateTimeRange",
	"numericRange"
]);
function normalizeSecondaryType(field) {
	if (field.secondaryType !== void 0 && field.secondaryTypes !== void 0) throw new SchemaValidationError(`Field "${field.name}" cannot define both secondaryType and secondaryTypes.`, "SCHEMA_INVALID_SECONDARY_TYPE", { field: field.name });
	if (field.secondaryType !== void 0) {
		if (!KNOWN_SECONDARY_TYPES.has(field.secondaryType)) throw new SchemaValidationError(`Field "${field.name}" uses unsupported secondaryType "${field.secondaryType}".`, "SCHEMA_INVALID_SECONDARY_TYPE", {
			field: field.name,
			secondaryType: field.secondaryType
		});
		return field.secondaryType;
	}
	if (field.secondaryTypes === void 0) return;
	if (field.secondaryTypes.length !== 1) throw new SchemaValidationError(`Field "${field.name}" must define exactly one secondary type when secondaryTypes is provided.`, "SCHEMA_INVALID_SECONDARY_TYPE", {
		field: field.name,
		secondaryTypes: field.secondaryTypes
	});
	const secondaryType = field.secondaryTypes[0];
	if (secondaryType === void 0) throw new SchemaValidationError(`Field "${field.name}" must define exactly one secondary type when secondaryTypes is provided.`, "SCHEMA_INVALID_SECONDARY_TYPE", {
		field: field.name,
		secondaryTypes: field.secondaryTypes
	});
	if (!KNOWN_SECONDARY_TYPES.has(secondaryType)) throw new SchemaValidationError(`Field "${field.name}" uses unsupported secondaryType "${secondaryType}".`, "SCHEMA_INVALID_SECONDARY_TYPE", {
		field: field.name,
		secondaryType
	});
	return secondaryType;
}
function normalizeField(field) {
	if (typeof field.name !== "string" || field.name.trim() === "") throw new SchemaValidationError("Field name must be a non-empty string.", "SCHEMA_INVALID_FIELD_NAME", { field });
	if (field.kind === "enum") {
		if (field.enumValues === void 0 || field.enumValues.length === 0) throw new SchemaValidationError(`Enum field "${field.name}" must define enumValues.`, "SCHEMA_INVALID_ENUM", { field: field.name });
		if (new Set(field.enumValues).size !== field.enumValues.length) throw new SchemaValidationError(`Enum field "${field.name}" contains duplicate enumValues.`, "SCHEMA_INVALID_ENUM", {
			field: field.name,
			enumValues: field.enumValues
		});
	} else if (field.enumValues !== void 0) throw new SchemaValidationError(`Only enum fields may define enumValues. Field "${field.name}" has kind "${field.kind}".`, "SCHEMA_INVALID_ENUM", {
		field: field.name,
		kind: field.kind
	});
	const secondaryType = normalizeSecondaryType(field);
	const { secondaryTypes: _secondaryTypes, ...rest } = field;
	if (secondaryType === void 0) return rest;
	return {
		...rest,
		secondaryType
	};
}
function defineSchema(fields, options = {}) {
	if (fields.length === 0) throw new SchemaValidationError("Schema must define at least one field.", "SCHEMA_EMPTY", { entityName: options.entityName });
	const normalizedFields = [];
	const fieldMap = /* @__PURE__ */ new Map();
	for (const rawField of fields) {
		const field = normalizeField(rawField);
		if (fieldMap.has(field.name)) throw new SchemaValidationError(`Duplicate field "${field.name}" in schema.`, "SCHEMA_DUPLICATE_FIELD", { field: field.name });
		fieldMap.set(field.name, field);
		normalizedFields.push(field);
	}
	const schema = {
		fields: normalizedFields,
		fieldMap
	};
	if (options.entityName !== void 0) Object.assign(schema, { entityName: options.entityName });
	if (options.resultFactory !== void 0) Object.assign(schema, { resultFactory: options.resultFactory });
	if (options.valueAccessor !== void 0) Object.assign(schema, { valueAccessor: options.valueAccessor });
	return schema;
}
// node_modules/@kapoorlabs/kiara-ts/dist/schema/field-factories.js
function textField(name, options = {}) {
	return {
		name,
		kind: "text",
		...options
	};
}
function numberField(name, options = {}) {
	return {
		name,
		kind: "number",
		...options
	};
}
// node_modules/@kapoorlabs/kiara-ts/dist/normalization/numeric.js
var JAVA_LONG_MAX = 9223372036854775807n;
var JAVA_LONG_MIN = -9223372036854775808n;
var JAVA_LONG_MAX_AS_NUMBER = Number(JAVA_LONG_MAX);
var JAVA_LONG_MIN_AS_NUMBER = Number(JAVA_LONG_MIN);
function coerceNumber(value) {
	if (typeof value === "number") return value;
	if (typeof value === "bigint") return Number(value);
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (trimmed.length === 0) throw new NormalizationError("Cannot normalize an empty numeric string.", "NORMALIZATION_INVALID_NUMBER", { value });
		const parsed = Number(trimmed);
		if (!Number.isNaN(parsed)) return parsed;
	}
	throw new NormalizationError("Value cannot be normalized as a number.", "NORMALIZATION_INVALID_NUMBER", {
		valueType: typeof value,
		value
	});
}
function normalizeNativeNumber(value) {
	const coerced = coerceNumber(value);
	if (!Number.isFinite(coerced)) throw new NormalizationError("Native numeric mode rejects non-finite numbers.", "NORMALIZATION_INVALID_NUMBER", { value: coerced });
	return coerced;
}
function normalizeJavaLongKey(value) {
	const coerced = coerceNumber(value);
	if (Number.isNaN(coerced)) return 0n;
	if (coerced >= JAVA_LONG_MAX_AS_NUMBER) return JAVA_LONG_MAX;
	if (coerced <= JAVA_LONG_MIN_AS_NUMBER) return JAVA_LONG_MIN;
	return BigInt(Math.trunc(coerced));
}
function normalizeText(value, caseInsensitive) {
	if (typeof value !== "string") throw new NormalizationError("Value cannot be normalized as text.", "NORMALIZATION_INVALID_TEXT", {
		valueType: typeof value,
		value
	});
	return caseInsensitive ? value.toLocaleLowerCase("en-US") : value;
}
Object.freeze({
	min: JAVA_LONG_MIN,
	max: JAVA_LONG_MAX
});
// node_modules/@kapoorlabs/kiara-ts/dist/normalization/date.js
var DEFAULT_DATE_FORMAT = "yyyy-MM-dd";
var DEFAULT_DATE_TIME_FORMAT = "yyyy-MM-dd HH:mm:ss";
var SUPPORTED_DATE_FORMATS = /* @__PURE__ */ new Set([DEFAULT_DATE_FORMAT]);
var SUPPORTED_DATE_TIME_FORMATS = /* @__PURE__ */ new Set([DEFAULT_DATE_TIME_FORMAT, "yyyy-MM-dd'T'HH:mm:ss"]);
function ensureSupportedFormat(format, supported, kind) {
	if (format === void 0) return;
	if (!supported.has(format)) throw new QueryValidationError(`Unsupported ${kind} format "${format}".`, "QUERY_INVALID_CONDITION", {
		format,
		kind
	});
}
function toEpochDay(date) {
	return Math.floor(date.getTime() / 864e5);
}
function parseStrictDate(value) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (match === null) return;
	const [, yearText, monthText, dayText] = match;
	const year = Number(yearText);
	const month = Number(monthText);
	const day = Number(dayText);
	const utc = new Date(Date.UTC(year, month - 1, day));
	if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return;
	return utc;
}
function parseStrictDateTime(value) {
	const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value);
	if (match === null) return;
	const [, yearText, monthText, dayText, hourText, minuteText, secondText] = match;
	const year = Number(yearText);
	const month = Number(monthText);
	const day = Number(dayText);
	const hour = Number(hourText);
	const minute = Number(minuteText);
	const second = Number(secondText);
	if (hour > 23 || minute > 59 || second > 59) return;
	const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
	if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day || utc.getUTCHours() !== hour || utc.getUTCMinutes() !== minute || utc.getUTCSeconds() !== second) return;
	return utc;
}
function parseLooseDate(value) {
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) return;
	return parsed;
}
function normalizeDateToEpochDay(value, format) {
	if (typeof value !== "string") throw new QueryValidationError("Date value must be a string.", "QUERY_INVALID_CONDITION", {
		valueType: typeof value,
		value
	});
	ensureSupportedFormat(format, SUPPORTED_DATE_FORMATS, "date");
	const strict = parseStrictDate(value);
	if (strict !== void 0) return toEpochDay(strict);
	const loose = parseLooseDate(value);
	if (loose !== void 0) return toEpochDay(loose);
	throw new QueryValidationError(`Invalid date value "${value}".`, "QUERY_INVALID_CONDITION", {
		value,
		format: format ?? DEFAULT_DATE_FORMAT
	});
}
function normalizeDateTimeToEpochSecond(value, format) {
	if (typeof value !== "string") throw new QueryValidationError("Date-time value must be a string.", "QUERY_INVALID_CONDITION", {
		valueType: typeof value,
		value
	});
	ensureSupportedFormat(format, SUPPORTED_DATE_TIME_FORMATS, "dateTime");
	const strict = parseStrictDateTime(value);
	if (strict !== void 0) return Math.floor(strict.getTime() / 1e3);
	const loose = parseLooseDate(value);
	if (loose !== void 0) return Math.floor(loose.getTime() / 1e3);
	throw new QueryValidationError(`Invalid date-time value "${value}".`, "QUERY_INVALID_CONDITION", {
		value,
		format: format ?? DEFAULT_DATE_TIME_FORMAT
	});
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/types.js
var NormalizationProfile = {
	JAVA: "java",
	NATIVE: "native"
};
// node_modules/@kapoorlabs/kiara-ts/dist/normalization/range.js
function splitBounds(value, errorContext) {
	const [rawLower, rawUpper] = value.split("->").map((part) => part.trim());
	if (rawLower === void 0 || rawUpper === void 0 || rawLower === "" || rawUpper === "") throw new QueryValidationError(`Invalid ${errorContext} "${value}". Expected "lower->upper".`, "QUERY_INVALID_CONDITION", { value });
	return {
		lower: rawLower,
		upper: rawUpper
	};
}
function parseNumericRangeValue(value, profile, numericStartPos = 0) {
	const trimmed = value.trim();
	const startPos = Math.max(0, numericStartPos);
	if (startPos >= trimmed.length) throw new QueryValidationError(`Invalid range "${value}" for numericStartPos=${numericStartPos}.`, "QUERY_INVALID_CONDITION", {
		value,
		numericStartPos
	});
	const prefix = trimmed.slice(0, startPos);
	const bounds = splitBounds(trimmed.slice(startPos), "numeric range");
	if (profile === NormalizationProfile.JAVA) {
		const lower = normalizeJavaLongKey(bounds.lower);
		const upper = normalizeJavaLongKey(bounds.upper);
		if (lower > upper) throw new QueryValidationError(`Range "${value}" has lower bound greater than upper bound.`, "QUERY_INVALID_CONDITION", { value });
		return {
			prefix,
			lower,
			upper
		};
	}
	const lower = normalizeNativeNumber(bounds.lower);
	const upper = normalizeNativeNumber(bounds.upper);
	if (lower > upper) throw new QueryValidationError(`Range "${value}" has lower bound greater than upper bound.`, "QUERY_INVALID_CONDITION", { value });
	return {
		prefix,
		lower,
		upper
	};
}
function parseDateRangeValue(value, format) {
	const bounds = splitBounds(value, "date range");
	const lower = normalizeDateToEpochDay(bounds.lower, format);
	const upper = normalizeDateToEpochDay(bounds.upper, format);
	if (lower > upper) throw new QueryValidationError(`Date range "${value}" has lower bound greater than upper bound.`, "QUERY_INVALID_CONDITION", {
		value,
		format
	});
	return {
		lower,
		upper
	};
}
function parseDateTimeRangeValue(value, format) {
	const bounds = splitBounds(value, "date-time range");
	const lower = normalizeDateTimeToEpochSecond(bounds.lower, format);
	const upper = normalizeDateTimeToEpochSecond(bounds.upper, format);
	if (lower > upper) throw new QueryValidationError(`Date-time range "${value}" has lower bound greater than upper bound.`, "QUERY_INVALID_CONDITION", {
		value,
		format
	});
	return {
		lower,
		upper
	};
}
// node_modules/@kapoorlabs/kiara-ts/dist/query/operator.js
var Operator = {
	EQUAL: "EQUAL",
	NOT_EQUAL: "NOT_EQUAL",
	LESS_THAN: "LESS_THAN",
	LESS_THAN_EQUAL: "LESS_THAN_EQUAL",
	GREATER_THAN: "GREATER_THAN",
	GREATER_THAN_EQUAL: "GREATER_THAN_EQUAL",
	BETWEEN: "BETWEEN",
	CONTAINS_EITHER: "CONTAINS_EITHER",
	CONTAINS_ALL: "CONTAINS_ALL",
	CONTAINS_EITHER_INCLUDING_NULL: "CONTAINS_EITHER_INCLUDING_NULL",
	NOT_CONTAINS: "NOT_CONTAINS"
};
// node_modules/@kapoorlabs/kiara-ts/dist/query/condition.js
function createCondition(input) {
	if (input.operator === Operator.BETWEEN) {
		if (input.lowerValue === void 0 || input.upperValue === void 0) throw new QueryValidationError(`BETWEEN condition on "${input.field}" must include both lowerValue and upperValue.`, "QUERY_INVALID_CONDITION", {
			field: input.field,
			operator: input.operator
		});
		return {
			field: input.field,
			operator: Operator.BETWEEN,
			lowerValue: input.lowerValue,
			upperValue: input.upperValue
		};
	}
	const operator = input.operator ?? Operator.EQUAL;
	if (input.values.length === 0) throw new QueryValidationError(`Condition on "${input.field}" must include at least one value.`, "QUERY_INVALID_CONDITION", {
		field: input.field,
		operator
	});
	return {
		field: input.field,
		operator,
		values: [...input.values]
	};
}
function validateConditions(conditions) {
	if (conditions.length === 0) throw new QueryValidationError("Structured search requires at least one condition.", "QUERY_EMPTY_CONDITIONS");
	for (const condition of conditions) {
		if (condition.field === "") throw new QueryValidationError("Condition field name must be non-empty.", "QUERY_INVALID_CONDITION", { condition });
		if (condition.operator === Operator.BETWEEN) {
			if (condition.lowerValue === void 0 || condition.upperValue === void 0) throw new QueryValidationError(`BETWEEN condition on "${condition.field}" must include lowerValue and upperValue.`, "QUERY_INVALID_CONDITION", { condition });
			continue;
		}
		if (condition.values === void 0 || condition.values.length === 0) throw new QueryValidationError(`Condition on "${condition.field}" must include values.`, "QUERY_INVALID_CONDITION", { condition });
	}
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/ordered-index.js
function compareNumeric$1(left, right) {
	return left < right ? -1 : left > right ? 1 : 0;
}
function bound(entries, value, key, upper, work) {
	let low = 0;
	let high = entries.length;
	while (low < high) {
		const mid = low + Math.floor((high - low) / 2);
		const entry = entries[mid];
		if (work) work.boundaryComparisons += 1;
		const comparison = compareNumeric$1(key(entry), value);
		if (comparison < 0 || upper && comparison === 0) low = mid + 1;
		else high = mid;
	}
	return low;
}
var IntervalIndex = class {
	root;
	constructor(entries) {
		const ordered = [...entries].sort((a, b) => compareNumeric$1(a.lower, b.lower));
		const build = (start, end) => {
			if (start >= end) return void 0;
			const mid = start + Math.floor((end - start) / 2);
			const entry = ordered[mid];
			const left = build(start, mid);
			const right = build(mid + 1, end);
			let maximum = entry.upper;
			if (left && compareNumeric$1(left.maximum, maximum) > 0) maximum = left.maximum;
			if (right && compareNumeric$1(right.maximum, maximum) > 0) maximum = right.maximum;
			return {
				entry,
				maximum,
				left,
				right
			};
		};
		this.root = build(0, ordered.length);
	}
	containing(point, work) {
		const result = /* @__PURE__ */ new Set();
		for (const ids of this.containingGroups(point, work)) for (const id of ids) {
			if (work) work.postingEntriesVisited += 1;
			result.add(id);
		}
		return result;
	}
	containingGroups(point, work) {
		const result = [];
		const stack = this.root ? [this.root] : [];
		while (stack.length) {
			const node = stack.pop();
			if (work) work.intervalNodesVisited += 1;
			if (compareNumeric$1(node.maximum, point) < 0) continue;
			if (node.left) stack.push(node.left);
			if (compareNumeric$1(node.entry.lower, point) > 0) continue;
			if (compareNumeric$1(node.entry.upper, point) >= 0) result.push(node.entry.nodeIds);
			if (node.right) stack.push(node.right);
		}
		return result;
	}
};
// node_modules/@kapoorlabs/kiara-ts/dist/store/execution-index.js
var indexes = /* @__PURE__ */ new WeakMap();
function registerExecutionIndex(data, index) {
	indexes.set(data, index);
}
function getExecutionIndex(data) {
	const index = indexes.get(data);
	if (!index) throw new StoreStateError("Prepared execution indexes are unavailable.");
	return index;
}
function scalarKey(value) {
	if (value === null) return "null";
	switch (typeof value) {
		case "string": return `s:${value}`;
		case "boolean": return `b:${value ? "1" : "0"}`;
		case "number": return `n:${value}`;
		case "bigint": return `i:${value.toString()}`;
	}
}
function collectionKey(values) {
	return JSON.stringify(values.map(scalarKey));
}
function append(map, key, nodeId) {
	const ids = map.get(key);
	if (ids) {
		if (ids[ids.length - 1] !== nodeId) ids.push(nodeId);
	} else map.set(key, [nodeId]);
}
function buildExecutionIndex(data, rows) {
	const nodes = [{
		id: 0,
		fieldName: null,
		level: 0,
		parentId: null,
		children: /* @__PURE__ */ new Map(),
		value: void 0,
		terminalRows: [],
		firstRow: rows[0]?.id ?? Infinity,
		start: 0,
		end: 0,
		terminalStart: 0,
		terminalEnd: 0
	}];
	const sourceNodes = /* @__PURE__ */ new Map();
	for (const row of rows) {
		let parent = nodes[0];
		for (const field of data.schema.fields) {
			const value = row.values.get(field.name);
			const identity = value.isCollection ? `collection:${value.collectionValues === void 0 ? "missing" : collectionKey(value.collectionValues)}` : scalarKey(value.scalar ?? null);
			let id = parent.children.get(identity);
			if (id === void 0) {
				id = nodes.length;
				parent.children.set(identity, id);
				nodes.push({
					id,
					fieldName: field.name,
					level: parent.level + 1,
					parentId: parent.id,
					children: /* @__PURE__ */ new Map(),
					value,
					terminalRows: [],
					firstRow: row.id,
					start: 0,
					end: 0,
					terminalStart: 0,
					terminalEnd: 0
				});
				append(sourceNodes, field.name, id);
			}
			parent = nodes[id];
		}
		parent.terminalRows.push(row.id);
	}
	let clock = 0;
	const traversal = [{
		node: nodes[0],
		exit: false
	}];
	const fieldNodes = /* @__PURE__ */ new Map();
	const terminals = [];
	while (traversal.length) {
		const { node, exit } = traversal.pop();
		if (exit) {
			node.end = clock++;
			node.terminalEnd = terminals.length;
			continue;
		}
		node.start = clock++;
		node.terminalStart = terminals.length;
		if (node.terminalRows.length) terminals.push(node.id);
		if (node.fieldName !== null) append(fieldNodes, node.fieldName, node.id);
		traversal.push({
			node,
			exit: true
		});
		for (const id of [...node.children.values()].reverse()) traversal.push({
			node: nodes[id],
			exit: false
		});
	}
	const fields = /* @__PURE__ */ new Map();
	for (const field of data.schema.fields) {
		if (field.ignoreIndex) continue;
		const ids = fieldNodes.get(field.name) ?? [];
		const equality = /* @__PURE__ */ new Map();
		const fullKeys = /* @__PURE__ */ new Map();
		const numericKeys = /* @__PURE__ */ new Map();
		const buckets = /* @__PURE__ */ new Map();
		const missing = [];
		const rangeNodes = [];
		for (const id of ids) {
			const value = nodes[id].value;
			const tokens = value.isCollection ? value.collectionValues ?? [] : [value.scalar ?? null];
			for (const token of new Set(tokens)) {
				const key = scalarKey(token);
				append(equality, key, id);
				if (!value.isCollection && (typeof token === "number" || typeof token === "bigint")) numericKeys.set(key, token);
			}
			if (value.collectionValues !== void 0) append(fullKeys, collectionKey(value.collectionValues), id);
			else missing.push(id);
			if (value.rangeValues?.length) rangeNodes.push(id);
			for (const range of value.rangeValues ?? []) {
				let bucket = buckets.get(range.prefix);
				if (!bucket) {
					bucket = /* @__PURE__ */ new Map();
					buckets.set(range.prefix, bucket);
				}
				const key = `${scalarKey(range.lower)}:${scalarKey(range.upper)}`;
				const entry = bucket.get(key);
				if (entry) {
					if (entry.nodeIds.at(-1) !== id) entry.nodeIds.push(id);
				} else bucket.set(key, {
					lower: range.lower,
					upper: range.upper,
					nodeIds: [id]
				});
			}
		}
		const numeric = [...numericKeys].map(([key, value]) => ({
			key: value,
			nodeIds: equality.get(key)
		})).sort((a, b) => compareNumeric$1(a.key, b.key));
		const numericCounts = [0];
		for (const entry of numeric) numericCounts.push(numericCounts.at(-1) + entry.nodeIds.length);
		fields.set(field.name, {
			nodes: ids,
			sourceNodes: sourceNodes.get(field.name) ?? [],
			equality,
			fullKeys,
			missing,
			rangeNodes,
			numeric,
			numericCounts,
			intervals: new Map([...buckets].map(([prefix, entries]) => [prefix, new IntervalIndex([...entries.values()])]))
		});
	}
	return {
		nodes,
		fields,
		terminals
	};
}
function terminalRows(index, roots, work, limit, sourceOrdered = false, collapseDuplicateRows = false) {
	if (limit !== void 0 && limit <= 0) return [];
	if (limit !== void 0 && Number.isFinite(limit)) return limitedTerminalRows(index, roots, limit, work, sourceOrdered, collapseDuplicateRows);
	const result = [];
	for (const id of roots) {
		const node = index.nodes[id];
		if (work) work.trieNodesVisited += 1;
		for (let i = node.terminalStart; i < node.terminalEnd; i++) {
			const leaf = index.nodes[index.terminals[i]];
			if (work && leaf.id !== node.id) work.trieNodesVisited += 1;
			if (collapseDuplicateRows) {
				const rowId = leaf.terminalRows[0];
				if (rowId !== void 0) result.push(rowId);
			} else for (const rowId of leaf.terminalRows) result.push(rowId);
		}
	}
	return result.sort((a, b) => a - b);
}
function limitedTerminalRows(index, roots, limit, work, sourceOrdered = false, collapseDuplicateRows = false) {
	const iterator = roots[Symbol.iterator]();
	let nextRoot = sourceOrdered ? iterator.next() : void 0;
	const heap = sourceOrdered ? [] : [...roots].map((id) => ({
		id,
		position: -1,
		first: index.nodes[id].firstRow
	}));
	if (work) work.heapEntriesQueued += heap.length;
	const siftDown = (start) => {
		let parent = start;
		while (parent * 2 + 1 < heap.length) {
			let child = parent * 2 + 1;
			if (child + 1 < heap.length && heap[child + 1].first < heap[child].first) child += 1;
			if (heap[parent].first <= heap[child].first) break;
			[heap[parent], heap[child]] = [heap[child], heap[parent]];
			parent = child;
		}
	};
	const push = (entry) => {
		if (work) work.heapEntriesQueued += 1;
		heap.push(entry);
		let child = heap.length - 1;
		while (child > 0) {
			const parent = Math.floor((child - 1) / 2);
			if (heap[parent].first <= entry.first) break;
			heap[child] = heap[parent];
			child = parent;
		}
		heap[child] = entry;
	};
	for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i--) siftDown(i);
	const result = [];
	while ((heap.length || nextRoot && !nextRoot.done) && result.length < limit) {
		if (nextRoot && !nextRoot.done && (!heap.length || index.nodes[nextRoot.value].firstRow <= heap[0].first)) {
			push({
				id: nextRoot.value,
				position: -1,
				first: index.nodes[nextRoot.value].firstRow
			});
			nextRoot = iterator.next();
			continue;
		}
		const entry = heap[0];
		const tail = heap.pop();
		if (heap.length) {
			heap[0] = tail;
			siftDown(0);
		}
		const node = index.nodes[entry.id];
		if (entry.siblings) {
			const sibling = entry.siblings.next();
			if (!sibling.done) push({
				id: sibling.value,
				position: -1,
				first: index.nodes[sibling.value].firstRow,
				siblings: entry.siblings
			});
		}
		if (entry.position >= 0) {
			result.push(entry.first);
			if (!collapseDuplicateRows) {
				const next = node.terminalRows[entry.position + 1];
				if (next !== void 0) push({
					id: node.id,
					position: entry.position + 1,
					first: next
				});
			}
		} else {
			if (work) work.trieNodesVisited += 1;
			if (!node.terminalRows.length && node.terminalEnd - node.terminalStart === 1) {
				const leafId = index.terminals[node.terminalStart];
				push({
					id: leafId,
					position: -1,
					first: index.nodes[leafId].firstRow
				});
				continue;
			}
			const first = node.terminalRows[0];
			if (first !== void 0) push({
				id: node.id,
				position: 0,
				first
			});
			const siblings = node.children.values();
			const child = siblings.next();
			if (!child.done) push({
				id: child.value,
				position: -1,
				first: index.nodes[child.value].firstRow,
				siblings
			});
		}
	}
	return result;
}
function diagnosticTrie(index) {
	return { nodes: Object.freeze(index.nodes.map((node) => {
		const value = node.value;
		const key = value?.isCollection ? value.collectionValues?.join(",") ?? null : value?.scalar ?? null;
		let rowIds;
		const children = /* @__PURE__ */ new Map();
		for (const childId of node.children.values()) {
			const child = index.nodes[childId];
			const value = child.value;
			const encoded = value.isCollection ? value.collectionValues?.map(scalarKey).join("|") ?? "null" : scalarKey(value.scalar ?? null);
			const label = `${child.fieldName}:${encoded}`;
			children.set(children.has(label) ? `${label}#${childId}` : label, childId);
		}
		return {
			id: node.id,
			level: node.level,
			fieldName: node.fieldName,
			key,
			parentId: node.parentId,
			childIds: children,
			get rowIds() {
				return rowIds ??= Object.freeze(terminalRows(index, [node.id]));
			}
		};
	})) };
}
function normalizedRowsFromTrie(index, rows) {
	const result = [];
	for (const leaf of index.nodes) {
		if (!leaf.terminalRows.length) continue;
		const entries = [];
		let node = leaf;
		while (node.fieldName !== null && node.value !== void 0) {
			entries.push([node.fieldName, node.value]);
			node = index.nodes[node.parentId];
		}
		entries.reverse();
		for (const id of leaf.terminalRows) result.push({
			id,
			source: rows[id],
			values: new Map(entries)
		});
	}
	return Object.freeze(result.sort((a, b) => a.id - b.id));
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/index-builder.js
function isCollectionField(field) {
	return field.secondaryType === "commaSeparatedStrings" || field.secondaryType === "commaSeparatedNumbers" || field.secondaryType === "commaSeparatedDates" || field.secondaryType === "commaSeparatedDateTimes" || field.secondaryType === "commaSeparatedNumericRanges" || field.secondaryType === "commaSeparatedDateRanges" || field.secondaryType === "commaSeparatedDateTimeRanges";
}
function isRangeField(field) {
	return field.secondaryType === "numericRange" || field.secondaryType === "commaSeparatedNumericRanges" || field.secondaryType === "dateRange" || field.secondaryType === "commaSeparatedDateRanges" || field.secondaryType === "dateTimeRange" || field.secondaryType === "commaSeparatedDateTimeRanges";
}
function canonicalizeNumericRange(range) {
	return `${range.prefix}${String(range.lower)}->${String(range.upper)}`;
}
function normalizeRangeInput(field, input, profile) {
	if (field.secondaryType === "dateRange" || field.secondaryType === "commaSeparatedDateRanges") {
		const parsed = parseDateRangeValue(input, field.format);
		return {
			prefix: "",
			lower: parsed.lower,
			upper: parsed.upper
		};
	}
	if (field.secondaryType === "dateTimeRange" || field.secondaryType === "commaSeparatedDateTimeRanges") {
		const parsed = parseDateTimeRangeValue(input, field.format);
		return {
			prefix: "",
			lower: parsed.lower,
			upper: parsed.upper
		};
	}
	const parsed = parseNumericRangeValue(input, profile, field.numericStartPos ?? 0);
	return {
		prefix: parsed.prefix,
		lower: parsed.lower,
		upper: parsed.upper
	};
}
function encodeScalar(value) {
	if (value === null) return "null";
	switch (typeof value) {
		case "string": return `s:${value}`;
		case "boolean": return `b:${value ? "1" : "0"}`;
		case "number": return `n:${value}`;
		case "bigint": return `i:${value.toString()}`;
		default: return "unknown";
	}
}
function parseCollectionString(value) {
	return value.split(",").map((token) => token.trim()).filter((token) => token.length > 0);
}
function normalizeScalarValue(field, value, profile) {
	if (value === null || value === void 0) return null;
	if (field.secondaryType === "dateFormat") return normalizeDateToEpochDay(value, field.format);
	if (field.secondaryType === "dateTimeFormat") return normalizeDateTimeToEpochSecond(value, field.format);
	if (field.secondaryType === "commaSeparatedStrings") {
		if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects string collection values.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			valueType: typeof value
		});
		return normalizeText(value, field.caseInsensitive === true);
	}
	if (field.secondaryType === "commaSeparatedNumbers") return profile === NormalizationProfile.JAVA ? normalizeJavaLongKey(value) : normalizeNativeNumber(value);
	if (field.secondaryType === "commaSeparatedDates") return normalizeDateToEpochDay(value, field.format);
	if (field.secondaryType === "commaSeparatedDateTimes") return normalizeDateTimeToEpochSecond(value, field.format);
	if (field.secondaryType === "numericRange") {
		if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects a numeric range string.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			valueType: typeof value
		});
		return canonicalizeNumericRange(normalizeRangeInput(field, value, profile));
	}
	if (field.secondaryType === "commaSeparatedNumericRanges") {
		if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects numeric range string tokens.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			valueType: typeof value
		});
		return canonicalizeNumericRange(normalizeRangeInput(field, value, profile));
	}
	if (field.secondaryType === "dateRange" || field.secondaryType === "dateTimeRange") {
		if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects a range string value.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			valueType: typeof value
		});
		return canonicalizeNumericRange(normalizeRangeInput(field, value, profile));
	}
	if (field.secondaryType === "commaSeparatedDateRanges" || field.secondaryType === "commaSeparatedDateTimeRanges") {
		if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects range string tokens.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			valueType: typeof value
		});
		return canonicalizeNumericRange(normalizeRangeInput(field, value, profile));
	}
	switch (field.kind) {
		case "text":
		case "enum":
			if (typeof value !== "string") throw new QueryValidationError(`Field "${field.name}" expects a string value.`, "QUERY_INVALID_CONDITION", {
				field: field.name,
				valueType: typeof value
			});
			return normalizeText(value, field.caseInsensitive === true);
		case "boolean":
			if (typeof value === "boolean") return value;
			if (typeof value === "string") {
				const normalized = value.trim().toLowerCase();
				if (normalized === "true") return true;
				if (normalized === "false") return false;
			}
			throw new QueryValidationError(`Field "${field.name}" expects a boolean value.`, "QUERY_INVALID_CONDITION", {
				field: field.name,
				valueType: typeof value
			});
		case "number":
		case "long":
			if (profile === NormalizationProfile.JAVA) return normalizeJavaLongKey(value);
			if (field.kind === "long") {
				if (typeof value === "bigint") return value;
				return BigInt(Math.trunc(normalizeNativeNumber(value)));
			}
			return normalizeNativeNumber(value);
		default: throw new QueryValidationError(`Field "${field.name}" has unsupported kind "${String(field.kind)}".`, "QUERY_INVALID_CONDITION");
	}
}
function normalizeFieldValue(field, value, profile) {
	if (!isCollectionField(field)) return {
		isCollection: false,
		scalar: normalizeScalarValue(field, value, profile),
		collectionValues: void 0,
		rangeValues: isRangeField(field) && typeof value === "string" ? [normalizeRangeInput(field, value, profile)] : void 0
	};
	if (value === null || value === void 0) return {
		isCollection: true,
		scalar: void 0,
		collectionValues: void 0,
		rangeValues: void 0
	};
	if (typeof value !== "string") throw new QueryValidationError(`Collection field "${field.name}" expects a comma-separated string.`, "QUERY_INVALID_CONDITION", {
		field: field.name,
		valueType: typeof value
	});
	const tokens = parseCollectionString(value);
	if (field.secondaryType === "commaSeparatedStrings") return {
		isCollection: true,
		scalar: void 0,
		collectionValues: tokens.map((token) => normalizeText(token, field.caseInsensitive === true)),
		rangeValues: void 0
	};
	if (field.secondaryType === "commaSeparatedNumbers") return {
		isCollection: true,
		scalar: void 0,
		collectionValues: tokens.map((token) => profile === NormalizationProfile.JAVA ? normalizeJavaLongKey(token) : normalizeNativeNumber(token)),
		rangeValues: void 0
	};
	if (field.secondaryType === "commaSeparatedDates") return {
		isCollection: true,
		scalar: void 0,
		collectionValues: tokens.map((token) => normalizeDateToEpochDay(token, field.format)),
		rangeValues: void 0
	};
	if (field.secondaryType === "commaSeparatedDateTimes") return {
		isCollection: true,
		scalar: void 0,
		collectionValues: tokens.map((token) => normalizeDateTimeToEpochSecond(token, field.format)),
		rangeValues: void 0
	};
	if (field.secondaryType === "commaSeparatedNumericRanges" || field.secondaryType === "commaSeparatedDateRanges" || field.secondaryType === "commaSeparatedDateTimeRanges") {
		const ranges = tokens.map((token) => normalizeRangeInput(field, token, profile));
		return {
			isCollection: true,
			scalar: void 0,
			collectionValues: ranges.map((range) => canonicalizeNumericRange(range)),
			rangeValues: ranges
		};
	}
	return {
		isCollection: true,
		scalar: void 0,
		collectionValues: tokens.map((token) => normalizeScalarValue(field, token, profile)),
		rangeValues: void 0
	};
}
function indexScalarValue(index, value, rowId) {
	const encoded = encodeScalar(value);
	const equalityRows = index.equality.get(encoded) ?? /* @__PURE__ */ new Set();
	equalityRows.add(rowId);
	index.equality.set(encoded, equalityRows);
	if (typeof value === "number" || typeof value === "bigint") {
		const numericRows = index.numericOrder.get(encoded) ?? {
			key: value,
			rowIds: /* @__PURE__ */ new Set()
		};
		numericRows.rowIds.add(rowId);
		index.numericOrder.set(encoded, numericRows);
	}
}
function indexCollectionValues(index, values, rowId) {
	for (const token of values) {
		const encoded = encodeScalar(token);
		const tokenRows = index.equality.get(encoded) ?? /* @__PURE__ */ new Set();
		tokenRows.add(rowId);
		index.equality.set(encoded, tokenRows);
	}
	const fullKey = values.map((token) => encodeScalar(token)).join("|");
	const fullRows = index.collectionFullKeys.get(fullKey) ?? /* @__PURE__ */ new Set();
	fullRows.add(rowId);
	index.collectionFullKeys.set(fullKey, fullRows);
}
function compareNumeric(a, b) {
	if (typeof a === "bigint" && typeof b === "bigint") return a < b ? -1 : a > b ? 1 : 0;
	const an = Number(a);
	const bn = Number(b);
	return an < bn ? -1 : an > bn ? 1 : 0;
}
function freezeIndex(index) {
	const equality = /* @__PURE__ */ new Map();
	for (const [key, rowIds] of index.equality) equality.set(key, Object.freeze([...rowIds]));
	const collectionFullKeys = /* @__PURE__ */ new Map();
	for (const [key, rowIds] of index.collectionFullKeys) collectionFullKeys.set(key, Object.freeze([...rowIds]));
	const numericOrder = [...index.numericOrder.values()].map((entry) => ({
		key: entry.key,
		rowIds: Object.freeze([...entry.rowIds])
	})).sort((left, right) => compareNumeric(left.key, right.key));
	const rangeEntries = [...index.rangeEntries.entries()].map(([rowId, ranges]) => ({
		rowId,
		ranges: Object.freeze([...ranges])
	}));
	return {
		field: index.field,
		equality,
		numericOrder,
		collectionFullKeys,
		rangeEntries: Object.freeze(rangeEntries)
	};
}
function toMutableFieldIndex(field) {
	return {
		field,
		equality: /* @__PURE__ */ new Map(),
		numericOrder: /* @__PURE__ */ new Map(),
		collectionFullKeys: /* @__PURE__ */ new Map(),
		rangeEntries: /* @__PURE__ */ new Map()
	};
}
function legacyIndexes(schema, rows) {
	const mutableIndexes = /* @__PURE__ */ new Map();
	for (const field of schema.fields) {
		if (field.ignoreIndex) continue;
		mutableIndexes.set(field.name, toMutableFieldIndex(field));
	}
	for (const row of rows) for (const [name, value] of row.values) {
		const index = mutableIndexes.get(name);
		if (!index) continue;
		if (value.isCollection) {
			if (value.collectionValues?.length) indexCollectionValues(index, value.collectionValues, row.id);
		} else indexScalarValue(index, value.scalar ?? null, row.id);
		if (value.rangeValues?.length) index.rangeEntries.set(row.id, [...value.rangeValues]);
	}
	return new Map([...mutableIndexes].map(([name, index]) => [name, freezeIndex(index)]));
}
function preparedData(schema, sourceRows, profile, execution) {
	const rows = Object.freeze([...sourceRows]);
	let normalized;
	let rowById;
	let rowIds;
	let indexes;
	let trie;
	const getNormalized = () => normalized ??= normalizedRowsFromTrie(execution, rows);
	const data = {
		schema,
		normalizationProfile: profile,
		rows,
		get normalizedRows() {
			return getNormalized();
		},
		get rowById() {
			return rowById ??= new Map(getNormalized().map((row) => [row.id, row]));
		},
		get rowIds() {
			return rowIds ??= Object.freeze(getNormalized().map((row) => row.id));
		},
		get indexes() {
			return indexes ??= legacyIndexes(schema, getNormalized());
		},
		get trie() {
			return trie ??= diagnosticTrie(execution);
		}
	};
	registerExecutionIndex(data, execution);
	return data;
}
function buildPreparedStoreData(schema, sourceRows, profile) {
	const normalizedRows = [];
	for (let rowId = 0; rowId < sourceRows.length; rowId += 1) {
		const source = sourceRows[rowId];
		if (source === void 0) continue;
		const sourceRecord = source;
		const values = /* @__PURE__ */ new Map();
		for (const field of schema.fields) {
			const rawValue = sourceRecord[field.name];
			let normalized;
			try {
				normalized = normalizeFieldValue(field, rawValue, profile);
			} catch (error) {
				if (error instanceof QueryValidationError) throw new QueryValidationError(`Failed to normalize row ${rowId} for field "${String(field.name)}": ${error.message}`, "QUERY_INVALID_CONDITION", {
					rowId,
					field: field.name,
					...error.details ?? {}
				});
				if (error instanceof NormalizationError) throw new NormalizationError(`Failed to normalize row ${rowId} for field "${String(field.name)}": ${error.message}`, error.code, {
					rowId,
					field: field.name,
					...error.details ?? {}
				});
				throw error;
			}
			values.set(field.name, normalized);
		}
		const normalizedRow = {
			id: rowId,
			source,
			values
		};
		normalizedRows.push(normalizedRow);
	}
	return preparedData(schema, sourceRows, profile, buildExecutionIndex({ schema }, normalizedRows));
}
function normalizeConditionValue(field, value, profile) {
	return normalizeScalarValue(field, value, profile);
}
// node_modules/@kapoorlabs/kiara-ts/dist/query/operator-compatibility.js
var COMPARISON_OPERATORS = /* @__PURE__ */ new Set([
	Operator.LESS_THAN,
	Operator.LESS_THAN_EQUAL,
	Operator.GREATER_THAN,
	Operator.GREATER_THAN_EQUAL,
	Operator.BETWEEN
]);
var CONTAINS_OPERATORS = /* @__PURE__ */ new Set([
	Operator.CONTAINS_EITHER,
	Operator.CONTAINS_ALL,
	Operator.CONTAINS_EITHER_INCLUDING_NULL,
	Operator.NOT_CONTAINS
]);
function isCollectionSecondaryType(secondaryType) {
	return secondaryType === "commaSeparatedStrings" || secondaryType === "commaSeparatedNumbers" || secondaryType === "commaSeparatedDates" || secondaryType === "commaSeparatedDateTimes";
}
function isRangeSecondaryType(secondaryType) {
	return secondaryType === "numericRange" || secondaryType === "dateRange" || secondaryType === "dateTimeRange" || secondaryType === "commaSeparatedNumericRanges" || secondaryType === "commaSeparatedDateRanges" || secondaryType === "commaSeparatedDateTimeRanges";
}
function throwUnsupported(field, operator) {
	throw new QueryValidationError(`Operator "${operator}" is not supported for field "${field.name}" (kind=${field.kind}, secondaryType=${field.secondaryType ?? "none"}).`, "QUERY_INVALID_CONDITION", {
		field: field.name,
		kind: field.kind,
		secondaryType: field.secondaryType,
		operator
	});
}
function validateOperatorCompatibility(field, operator) {
	if (isRangeSecondaryType(field.secondaryType)) {
		if (COMPARISON_OPERATORS.has(operator)) throw new QueryValidationError(`Range secondary type "${field.secondaryType}" does not support comparison operators.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			operator,
			secondaryType: field.secondaryType
		});
		if (operator === Operator.EQUAL || operator === Operator.NOT_EQUAL || operator === Operator.CONTAINS_EITHER || operator === Operator.CONTAINS_ALL || operator === Operator.CONTAINS_EITHER_INCLUDING_NULL || operator === Operator.NOT_CONTAINS) return;
		throw new QueryValidationError(`Range secondary type "${field.secondaryType}" supports EQUAL, NOT_EQUAL, CONTAINS_EITHER, CONTAINS_ALL, CONTAINS_EITHER_INCLUDING_NULL and NOT_CONTAINS.`, "QUERY_INVALID_CONDITION", {
			field: field.name,
			operator,
			secondaryType: field.secondaryType
		});
	}
	if (isCollectionSecondaryType(field.secondaryType)) return;
	if (field.kind === "text" || field.kind === "enum" || field.kind === "boolean") {
		if (operator === Operator.NOT_CONTAINS) throwUnsupported(field, operator);
		return;
	}
	if ((field.kind === "number" || field.kind === "long") && operator === Operator.NOT_CONTAINS) throwUnsupported(field, operator);
	if ((field.secondaryType === "dateFormat" || field.secondaryType === "dateTimeFormat") && operator === Operator.NOT_CONTAINS) throwUnsupported(field, operator);
	if (CONTAINS_OPERATORS.has(operator) || COMPARISON_OPERATORS.has(operator) || operator === Operator.EQUAL || operator === Operator.NOT_EQUAL) return;
	throwUnsupported(field, operator);
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/posting-plan.js
function replay(source) {
	const cached = [];
	const iterator = source[Symbol.iterator]();
	let done = false;
	return { *[Symbol.iterator]() {
		let position = 0;
		while (true) if (position < cached.length) yield cached[position++];
		else {
			if (done) return;
			const next = iterator.next();
			if (next.done) {
				done = true;
				return;
			}
			cached.push(next.value);
		}
	} };
}
function* matchingNodes(plan, work) {
	const seen = /* @__PURE__ */ new Set();
	for (const group of plan.candidates ?? plan.groups) for (let i = group.start; i < group.end; i++) {
		const id = group.ids[i];
		if (work) work.postingEntriesVisited += 1;
		if (seen.has(id)) continue;
		if (group.accepts) {
			if (work) work.predicateChecks += 1;
			if (!group.accepts(id)) continue;
		}
		seen.add(id);
		yield id;
	}
}
function hasMatches(plan, work) {
	return !matchingNodes(plan, work)[Symbol.iterator]().next().done;
}
function postingPlan(index, field, lists, work, matches) {
	const unique = [...new Set(lists)].filter((ids) => ids.length);
	const position = (id) => index.nodes[id].start;
	return {
		field,
		level: field.nodes.length ? index.nodes[field.nodes[0]].level : 0,
		estimate: Math.min(field.nodes.length, unique.reduce((sum, ids) => sum + ids.length, 0)),
		groupCount: unique.length,
		singleGroup: unique.length === 1,
		groups: unique.map((ids) => ({
			ids,
			start: 0,
			end: ids.length
		})),
		matches: matches ?? ((id) => unique.some((ids) => {
			return ids[bound(ids, position(id), position, false, work)] === id;
		}))
	};
}
function numericPlan(index, field, start, end, work) {
	end = Math.max(start, end);
	const entries = field.numeric;
	const lower = entries[start]?.key;
	const upper = entries[end - 1]?.key;
	return {
		field,
		level: field.nodes.length ? index.nodes[field.nodes[0]].level : 0,
		numeric: {
			start,
			end
		},
		groupCount: end - start,
		singleGroup: end - start === 1,
		estimate: field.numericCounts[end] - field.numericCounts[start],
		groups: replay({ *[Symbol.iterator]() {
			for (let i = start; i < end; i++) {
				if (work) work.keysVisited += 1;
				const ids = entries[i].nodeIds;
				yield {
					ids,
					start: 0,
					end: ids.length
				};
			}
		} }),
		matches(id) {
			const value = index.nodes[id].value?.scalar;
			return start < end && lower !== void 0 && upper !== void 0 && (typeof value === "number" || typeof value === "bigint") && compareNumeric$1(value, lower) >= 0 && compareNumeric$1(value, upper) <= 0;
		}
	};
}
function filterPlan(base, matches, estimate = base.estimate, accepts = matches) {
	return {
		...base,
		matches,
		estimate,
		candidates: void 0,
		groups: replay({ *[Symbol.iterator]() {
			for (const group of base.groups) yield {
				...group,
				accepts: group.accepts ? (id) => group.accepts(id) && accepts(id) : accepts
			};
		} })
	};
}
function* combineSingleGroups(index, left, right, subtract, work) {
	const firstGroup = left.groups[Symbol.iterator]().next();
	const secondGroup = right.groups[Symbol.iterator]().next();
	if (firstGroup.done || secondGroup.done) return;
	const a = firstGroup.value;
	const b = secondGroup.value;
	let j = b.start;
	for (let i = a.start; i < a.end; i++) {
		const id = a.ids[i];
		const position = index.nodes[id].start;
		if (work) work.postingEntriesVisited += 1;
		while (j < b.end) {
			if (work) work.postingEntriesVisited += 1;
			if (index.nodes[b.ids[j]].start >= position) break;
			j++;
		}
		if (j < b.end && b.ids[j] === id) {
			if (!subtract || b.accepts) yield {
				ids: a.ids,
				start: i,
				end: i + 1,
				accepts: (value) => (!a.accepts || a.accepts(value)) && (subtract ? !!b.accepts && !b.accepts(value) : !b.accepts || b.accepts(value))
			};
		} else if (subtract) yield {
			...a,
			start: i,
			end: i + 1
		};
		else if (j === b.end) return;
	}
}
function subtractPlans(index, base, excluded, work) {
	const plan = filterPlan(base, (id) => base.matches(id) && !excluded.matches(id), Math.max(1, base.estimate - excluded.estimate));
	return base.singleGroup && excluded.singleGroup ? {
		...plan,
		candidates: replay(combineSingleGroups(index, base, excluded, true, work))
	} : plan;
}
function joinPlans(index, left, right, work) {
	if (left.level === right.level) {
		const base = left.numeric && right.numeric ? numericPlan(index, left.field, Math.max(left.numeric.start, right.numeric.start), Math.min(left.numeric.end, right.numeric.end), work) : left.estimate <= right.estimate ? left : right;
		const matches = (id) => left.matches(id) && right.matches(id);
		const filtered = filterPlan(base, matches, Math.min(base.estimate, left.estimate, right.estimate), base === left ? right.matches : base === right ? left.matches : matches);
		const scanCost = left.estimate + right.estimate;
		const probeCost = Math.min(left.estimate, right.estimate) * Math.log2(2 + Math.max(left.estimate, right.estimate));
		return !(left.numeric && right.numeric) && left.singleGroup && right.singleGroup && scanCost < probeCost ? {
			...filtered,
			candidates: replay(combineSingleGroups(index, left, right, false, work))
		} : filtered;
	}
	const [parent, child] = left.level < right.level ? [left, right] : [right, left];
	const ancestorMatches = (id) => {
		let node = index.nodes[id];
		while (node.level > parent.level) {
			if (work) work.ancestryNodesVisited += 1;
			node = index.nodes[node.parentId];
		}
		return parent.matches(node.id);
	};
	const matches = (id) => child.matches(id) && ancestorMatches(id);
	const estimate = Math.min(child.estimate, Math.max(1, child.estimate * parent.estimate / Math.max(1, parent.field.nodes.length)));
	if (parent.estimate * child.groupCount * Math.log2(2 + child.estimate / Math.max(1, child.groupCount)) >= child.estimate * (child.level - parent.level + 1)) return filterPlan(child, matches, estimate, ancestorMatches);
	const position = (id) => index.nodes[id].start;
	return {
		...child,
		matches,
		estimate,
		groupCount: parent.estimate * child.groupCount,
		singleGroup: false,
		candidates: void 0,
		groups: replay({ *[Symbol.iterator]() {
			for (const id of matchingNodes(parent, work)) {
				const ancestor = index.nodes[id];
				for (const group of child.groups) {
					const start = Math.max(group.start, bound(group.ids, ancestor.start, position, false, work));
					const end = Math.min(group.end, bound(group.ids, ancestor.end, position, false, work));
					if (start < end) yield {
						...group,
						start,
						end
					};
				}
			}
		} })
	};
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/search-engine.js
function isCollection(type) {
	return type === "commaSeparatedStrings" || type === "commaSeparatedNumbers" || type === "commaSeparatedDates" || type === "commaSeparatedDateTimes";
}
function isRange(type) {
	return type === "numericRange" || type === "commaSeparatedNumericRanges" || type === "dateRange" || type === "commaSeparatedDateRanges" || type === "dateTimeRange" || type === "commaSeparatedDateTimeRanges";
}
function compareOrdered(left, right) {
	if (left === null && right === null) return 0;
	if (left === null) return -1;
	if (right === null) return 1;
	const leftText = typeof left === "boolean" ? String(left) : String(left);
	const rightText = typeof right === "boolean" ? String(right) : String(right);
	return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}
function rangePoint(field, value, profile) {
	if (typeof value === "number" || typeof value === "bigint") return {
		prefix: "",
		point: value
	};
	if (typeof value !== "string") throw new QueryValidationError(`Range query value for field "${field.name}" must be string/number/bigint.`, "QUERY_INVALID_CONDITION", {
		field: field.name,
		valueType: typeof value
	});
	const date = field.secondaryType === "dateRange" || field.secondaryType === "commaSeparatedDateRanges";
	const dateTime = field.secondaryType === "dateTimeRange" || field.secondaryType === "commaSeparatedDateTimeRanges";
	if (value.includes("->")) {
		if (date) return {
			prefix: "",
			point: parseDateRangeValue(value, field.format).lower
		};
		if (dateTime) return {
			prefix: "",
			point: parseDateTimeRangeValue(value, field.format).lower
		};
		const parsed = parseNumericRangeValue(value, profile, field.numericStartPos ?? 0);
		return {
			prefix: parsed.prefix,
			point: parsed.lower
		};
	}
	if (date) return {
		prefix: "",
		point: normalizeDateToEpochDay(value, field.format)
	};
	if (dateTime) return {
		prefix: "",
		point: normalizeDateTimeToEpochSecond(value, field.format)
	};
	const start = Math.max(0, field.numericStartPos ?? 0);
	const point = profile === NormalizationProfile.JAVA ? normalizeJavaLongKey(start ? value.slice(start) : value) : normalizeNativeNumber(start ? value.slice(start) : value);
	if (typeof point !== "number" && typeof point !== "bigint") throw new QueryValidationError(`Range query value for field "${field.name}" must resolve to a numeric point.`, "QUERY_INVALID_CONDITION", {
		field: field.name,
		value
	});
	return {
		prefix: start ? value.slice(0, start) : "",
		point
	};
}
function orderedConditions(data, conditions) {
	const fieldOrder = new Map(data.schema.fields.map((field, index) => [field.name, index]));
	const ordered = [];
	for (let i = 0; i < conditions.length; i++) {
		const condition = conditions[i];
		const schemaField = data.schema.fieldMap.get(condition.field);
		if (!schemaField) throw new QueryValidationError(`Unknown field "${condition.field}" in condition.`, "QUERY_INVALID_CONDITION", { field: condition.field });
		if (schemaField.ignoreIndex) throw new QueryValidationError(`Field "${condition.field}" is marked ignoreIndex and cannot be used in search conditions.`, "QUERY_INVALID_CONDITION", {
			field: condition.field,
			operator: condition.operator
		});
		const order = fieldOrder.get(condition.field);
		if (order === void 0) throw new QueryValidationError(`Unknown field "${condition.field}" in condition.`, "QUERY_INVALID_CONDITION", { field: condition.field });
		ordered.push({
			condition,
			order
		});
	}
	return ordered.sort((left, right) => left.order - right.order);
}
function buildSearchPlan(data, index, conditions, work) {
	const sorted = orderedConditions(data, conditions);
	let plan;
	for (let i = 0; i < sorted.length;) {
		const current = sorted[i];
		let groupPlan = select(data, index, current.condition, work);
		i += 1;
		while (i < sorted.length && sorted[i].order === current.order) {
			const next = select(data, index, sorted[i].condition, work);
			groupPlan = joinPlans(index, groupPlan, next, work);
			i += 1;
		}
		if (!hasMatches(groupPlan, work)) return void 0;
		plan = plan ? joinPlans(index, plan, groupPlan, work) : groupPlan;
		if (!hasMatches(plan, work)) return void 0;
	}
	return plan;
}
function select(data, execution, condition, work) {
	const field = data.schema.fieldMap.get(condition.field);
	validateOperatorCompatibility(field, condition.operator);
	const index = execution.fields.get(condition.field);
	const result = (groups, matches) => postingPlan(execution, index, groups, work, matches);
	const exclude = (selected, ranges = false) => {
		const universe = ranges ? index.rangeNodes : index.nodes;
		return subtractPlans(execution, result([universe], (id) => !ranges || !!execution.nodes[id].value?.rangeValues?.length), selected, work);
	};
	const normalize = (value) => normalizeConditionValue(field, value, data.normalizationProfile);
	const lookup = (values) => {
		const keys = new Set(values);
		return result([...keys].map((key) => index.equality.get(scalarKey(key)) ?? []), (id) => {
			const value = execution.nodes[id].value;
			return value.isCollection ? (value.collectionValues ?? []).some((token) => keys.has(token)) : keys.has(value.scalar ?? null);
		});
	};
	const type = field.secondaryType;
	if (isRange(type) && (condition.operator === Operator.CONTAINS_EITHER || condition.operator === Operator.CONTAINS_ALL || condition.operator === Operator.NOT_CONTAINS)) {
		const points = (condition.values ?? []).map((value) => {
			const { prefix, point } = rangePoint(field, value, data.normalizationProfile);
			const groups = index.intervals.get(prefix)?.containingGroups(point, work) ?? [];
			return result(groups, (id) => (execution.nodes[id].value?.rangeValues ?? []).some((range) => range.prefix === prefix && range.lower <= point && point <= range.upper));
		});
		if (condition.operator === Operator.CONTAINS_ALL) return points.length ? points.reduce((left, right) => joinPlans(execution, left, right, work)) : result([]);
		const matches = ((condition.values ?? []).length === 1 ? points[0] : result(points.flatMap((plan) => [...plan.groups].map((group) => group.ids)), (id) => points.some((plan) => plan.matches(id)))) ?? result([]);
		if (condition.operator === Operator.NOT_CONTAINS) return exclude(matches, true);
		return matches;
	}
	if (condition.operator === Operator.BETWEEN || condition.operator === Operator.LESS_THAN || condition.operator === Operator.LESS_THAN_EQUAL || condition.operator === Operator.GREATER_THAN || condition.operator === Operator.GREATER_THAN_EQUAL) {
		const between = condition.operator === Operator.BETWEEN;
		const first = normalize(between ? condition.lowerValue : condition.values?.[0]);
		const second = between ? normalize(condition.upperValue) : first;
		const numericBounds = (typeof first === "number" || typeof first === "bigint") && (typeof second === "number" || typeof second === "bigint");
		if (numericBounds && !isCollection(type)) {
			const entries = index.numeric;
			const key = (entry) => entry.key;
			let start = 0;
			let end = entries.length;
			if (between || condition.operator === Operator.GREATER_THAN || condition.operator === Operator.GREATER_THAN_EQUAL) start = bound(entries, first, key, condition.operator === Operator.GREATER_THAN, work);
			if (between || condition.operator === Operator.LESS_THAN || condition.operator === Operator.LESS_THAN_EQUAL) end = bound(entries, second, key, between || condition.operator === Operator.LESS_THAN_EQUAL, work);
			return numericPlan(execution, index, start, end, work);
		}
		const compare = numericBounds ? (left, right) => {
			if (typeof left !== "number" && typeof left !== "bigint" || typeof right !== "number" && typeof right !== "bigint") return NaN;
			return compareNumeric$1(left, right);
		} : compareOrdered;
		const include = (value) => {
			const lower = compare(value, first);
			const upper = compare(value, second);
			if (Number.isNaN(lower) || Number.isNaN(upper)) return false;
			if (between) return lower >= 0 && upper <= 0;
			if (condition.operator === Operator.LESS_THAN) return lower < 0;
			if (condition.operator === Operator.LESS_THAN_EQUAL) return lower <= 0;
			if (condition.operator === Operator.GREATER_THAN) return lower > 0;
			return lower >= 0;
		};
		const matches = (id) => {
			const node = execution.nodes[id].value;
			if (!node) return false;
			return (node.isCollection ? node.collectionValues ?? [] : [node.scalar ?? null]).some((value) => include(value));
		};
		return result([index.nodes.filter((id) => matches(id))], matches);
	}
	const values = (condition.values ?? []).map(normalize);
	switch (condition.operator) {
		case Operator.EQUAL: return lookup(values);
		case Operator.NOT_EQUAL: {
			if (!isCollection(type)) return exclude(lookup(values));
			const groups = [];
			for (const value of condition.values ?? []) if (value === null || value === void 0) groups.push(index.missing);
			else {
				const tokens = typeof value === "string" ? value.split(",").map((token) => token.trim()).filter(Boolean) : [value];
				const key = collectionKey((tokens.length ? tokens : [value]).map(normalize));
				groups.push(index.fullKeys.get(key) ?? []);
			}
			return exclude(result(groups));
		}
		case Operator.CONTAINS_EITHER:
		case Operator.CONTAINS_EITHER_INCLUDING_NULL:
		case Operator.CONTAINS_ALL:
		case Operator.NOT_CONTAINS: {
			if (condition.operator === Operator.NOT_CONTAINS && !isCollection(type)) throw new QueryValidationError(`${condition.operator} is supported only for collection fields. Field "${condition.field}" is not one.`, "QUERY_INVALID_CONDITION");
			if (condition.operator === Operator.CONTAINS_ALL) {
				const groups = values.map((value) => lookup([value]));
				return groups.length ? groups.reduce((left, right) => joinPlans(execution, left, right, work)) : result([]);
			}
			const selected = lookup(values);
			if (condition.operator === Operator.CONTAINS_EITHER_INCLUDING_NULL && values.includes(null)) return result([...values.map((value) => index.equality.get(scalarKey(value)) ?? []), index.missing], (id) => selected.matches(id) || execution.nodes[id].value.collectionValues === void 0);
			return condition.operator === Operator.NOT_CONTAINS ? exclude(selected) : selected;
		}
		default: return result([]);
	}
}
function executeSearchIds(data, conditions, work, limit) {
	validateConditions(conditions);
	const index = getExecutionIndex(data);
	const plan = buildSearchPlan(data, index, conditions, work);
	if (!plan) return [];
	const collapseDuplicateRows = data.normalizationProfile === NormalizationProfile.JAVA;
	if (limit !== void 0 && Number.isFinite(limit) && limit > 0 && plan.estimate > 0 && Math.ceil(limit) * plan.field.nodes.length < plan.estimate * plan.estimate) {
		const selected = plan;
		const budget = Math.max(Math.ceil(limit), Math.ceil(plan.estimate));
		let exhaustedBudget = false;
		const ids = terminalRows(index, { *[Symbol.iterator]() {
			let visited = 0;
			for (const id of selected.field.sourceNodes) {
				if (visited++ >= budget) {
					exhaustedBudget = true;
					return;
				}
				if (work) {
					work.sourceOrderNodesVisited += 1;
					work.predicateChecks += 1;
				}
				if (selected.matches(id)) yield id;
			}
		} }, work, limit, true, collapseDuplicateRows);
		if (!exhaustedBudget) return ids;
	}
	return terminalRows(index, matchingNodes(plan, work), work, limit, false, collapseDuplicateRows);
}
function executeSearch(data, conditions, limit, work) {
	const ids = executeSearchIds(data, conditions, work, limit);
	return (limit === void 0 ? ids : limit <= 0 ? [] : ids.slice(0, Math.ceil(limit))).map((id) => {
		if (work) work.sourceRowsVisited += 1;
		return data.rows[id];
	});
}
function normalizeLegacyLimit(limit) {
	if (limit === void 0 || !Number.isFinite(limit)) return void 0;
	if (limit <= 0) return 0;
	return Math.ceil(limit);
}
function javaNumericString(value) {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) return String(value);
	const formatted = numeric.toFixed(2);
	return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
}
function legacyFieldValue(data, rowId, position) {
	const field = data.schema.fields[position];
	const value = data.rows[rowId][field.name];
	if (value === null || value === void 0) return null;
	if (field.kind === "number" || field.kind === "long") return javaNumericString(value);
	return String(value);
}
function executeLegacyProjection(data, conditions, selectedFields, limit) {
	validateConditions(conditions);
	const maxResults = normalizeLegacyLimit(limit);
	if (maxResults === 0) return [];
	const index = getExecutionIndex(data);
	const plan = buildSearchPlan(data, index, conditions);
	if (!plan) return [];
	const selectedPositions = [...new Set(selectedFields.map((field) => data.schema.fields.findIndex((candidate) => candidate.name === field)))].filter((position) => position >= 0).sort((left, right) => left - right);
	if (!selectedPositions.length) return [];
	const selected = new Set(selectedPositions);
	const firstSelected = selectedPositions[0];
	const lastSelected = selectedPositions[selectedPositions.length - 1];
	const roots = /* @__PURE__ */ new Set();
	const results = [];
	const pushResult = (entry) => {
		results.push(entry);
		return maxResults !== void 0 && results.length >= maxResults;
	};
	const writeField = (target, nodeId, position) => {
		const key = String(data.schema.fields[position].name).toUpperCase();
		target[key] = legacyFieldValue(data, index.nodes[nodeId].firstRow, position);
	};
	const appendPostfix = (nodeId, nextPosition, current) => {
		if (maxResults !== void 0 && results.length >= maxResults) return true;
		if (nextPosition > lastSelected) return pushResult({ ...current });
		for (const childId of index.nodes[nodeId].children.values()) {
			let snapshot = current;
			if (selected.has(nextPosition)) {
				snapshot = { ...current };
				writeField(snapshot, childId, nextPosition);
			}
			if (appendPostfix(childId, nextPosition + 1, snapshot)) return true;
		}
		return false;
	};
	for (const rootId of matchingNodes(plan)) {
		if (roots.has(rootId)) continue;
		roots.add(rootId);
		const root = index.nodes[rootId];
		const rootPosition = root.level - 1;
		const projection = {};
		if (firstSelected <= rootPosition) {
			let node = root;
			while (node.fieldName !== null) {
				const position = node.level - 1;
				if (selected.has(position)) writeField(projection, node.id, position);
				if (node.parentId === null) break;
				node = index.nodes[node.parentId];
			}
		}
		if (appendPostfix(rootId, rootPosition + 1, projection)) break;
	}
	return results;
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/store-state.js
var StoreState = {
	LOADING: "loading",
	PREPARING: "preparing",
	READY: "ready",
	FAILED: "failed"
};
// node_modules/@kapoorlabs/kiara-ts/dist/store/trie-diagnostics.js
function formatKey(key) {
	if (key === null) return "null";
	if (typeof key === "number") return Number.isFinite(key) ? key.toFixed(2) : String(key);
	if (typeof key === "bigint") return `${key.toString()}.00`;
	return String(key);
}
function rowMarker(rowIds) {
	if (rowIds.length === 0) return "~";
	return `~${rowIds.join(",")}`;
}
function toLine(node) {
	const parent = node.parentId === null ? "null" : String(node.parentId);
	const fieldName = node.fieldName ?? "null";
	const key = formatKey(node.key);
	return `#${node.id}|${parent}|${fieldName}|${key}|${rowMarker(node.rowIds)}`;
}
function bfsOrder(trie) {
	const nodeById = /* @__PURE__ */ new Map();
	for (const node of trie.nodes) nodeById.set(node.id, node);
	const order = [];
	const visited = /* @__PURE__ */ new Set();
	const queue = [...trie.nodes.filter((node) => node.parentId === null).sort((left, right) => left.id - right.id)];
	while (queue.length > 0) {
		const current = queue.shift();
		if (current === void 0 || visited.has(current.id)) continue;
		visited.add(current.id);
		order.push(current);
		const children = [...current.childIds.values()].map((id) => nodeById.get(id)).filter((node) => node !== void 0).sort((left, right) => left.id - right.id);
		queue.push(...children);
	}
	if (visited.size !== trie.nodes.length) {
		const remaining = trie.nodes.filter((node) => !visited.has(node.id)).sort((left, right) => left.id - right.id);
		for (const node of remaining) order.push(node);
	}
	return order;
}
function serializeTrieSnapshot(trie) {
	return bfsOrder(trie).map((node) => toLine(node)).join("\n");
}
// node_modules/@kapoorlabs/kiara-ts/dist/store/store.js
var Store = class {
	schema;
	normalizationProfile;
	state = StoreState.LOADING;
	rows = [];
	preparedRows = [];
	preparedData;
	constructor(schema, options = {}) {
		this.schema = schema;
		this.normalizationProfile = options.normalizationProfile ?? NormalizationProfile.JAVA;
	}
	getState() {
		return this.state;
	}
	getLoadedRowCount() {
		return this.rows.length;
	}
	beginLoading() {
		if (this.state === StoreState.PREPARING) throw new StoreStateError("Cannot start loading while store preparation is in progress.", { state: this.state });
		this.state = StoreState.LOADING;
		this.rows = [];
		this.preparedRows = [];
		this.preparedData = void 0;
	}
	loadRow(row) {
		if (this.state !== StoreState.LOADING) throw new StoreStateError("Rows can be loaded only while the store is in loading state.", { state: this.state });
		this.rows.push(row);
	}
	loadRows(rows) {
		if (this.state !== StoreState.LOADING) throw new StoreStateError("Rows can be loaded only while the store is in loading state.", { state: this.state });
		for (const row of rows) this.rows.push(row);
	}
	prepare() {
		if (this.state !== StoreState.LOADING) throw new StoreStateError("Store can only be prepared from loading state.", { state: this.state });
		this.state = StoreState.PREPARING;
		try {
			this.preparedData = buildPreparedStoreData(this.schema, this.rows, this.normalizationProfile);
			this.preparedRows = Object.freeze([...this.rows]);
			this.state = StoreState.READY;
		} catch (error) {
			this.state = StoreState.FAILED;
			throw error;
		}
	}
	queryAll(limit) {
		if (this.state !== StoreState.READY) throw new StoreStateError("Store query is allowed only after preparation is complete.", { state: this.state });
		if (limit === void 0) return this.preparedRows;
		if (limit <= 0) return [];
		return this.preparedRows.slice(0, limit);
	}
	search(conditions, limit) {
		if (this.state !== StoreState.READY) throw new StoreStateError("Store query is allowed only after preparation is complete.", { state: this.state });
		if (this.preparedData === void 0) throw new StoreStateError("Store is ready but prepared indexes are unavailable.", { state: this.state });
		return executeSearch(this.preparedData, conditions, limit);
	}
	searchProjection(conditions, fields, limit) {
		if (fields.length === 0) throw new QueryValidationError("Typed projection requires at least one selected field.", "QUERY_INVALID_CONDITION");
		for (const field of fields) if (!this.schema.fieldMap.has(field)) throw new QueryValidationError(`Unknown projection field "${field}".`, "QUERY_INVALID_CONDITION", { field });
		return this.search(conditions, limit).map((row) => {
			const projected = {};
			for (const field of fields) projected[field] = row[field];
			return projected;
		});
	}
	searchLegacyProjection(conditions, fields, limit) {
		const selectedFields = fields === void 0 || fields.length === 0 ? this.schema.fields.map((field) => field.name) : fields;
		for (const field of selectedFields) if (!this.schema.fieldMap.has(field)) throw new QueryValidationError(`Unknown projection field "${field}".`, "QUERY_INVALID_CONDITION", { field });
		if (this.state !== StoreState.READY) throw new StoreStateError("Store query is allowed only after preparation is complete.", { state: this.state });
		if (this.preparedData === void 0) throw new StoreStateError("Store is ready but prepared indexes are unavailable.", { state: this.state });
		return executeLegacyProjection(this.preparedData, conditions, selectedFields, limit);
	}
	getPreparedTrieSnapshot() {
		if (this.state !== StoreState.READY || this.preparedData === void 0) throw new StoreStateError("Trie snapshot is available only after preparation.", { state: this.state });
		return this.preparedData.trie;
	}
	getPreparedData() {
		if (this.state !== StoreState.READY || this.preparedData === void 0) throw new StoreStateError("Prepared store data is available only after preparation.", { state: this.state });
		return this.preparedData;
	}
	getDiagnosticTrieSerialization() {
		if (this.state !== StoreState.READY || this.preparedData === void 0) throw new StoreStateError("Trie snapshot is available only after preparation.", { state: this.state });
		return serializeTrieSnapshot(this.preparedData.trie);
	}
};
// node_modules/@kapoorlabs/kiara-ts/dist/text/keyword-utils.js
function sanitizeKeywordText(input) {
	return input.replace(/[,.:;?+=\-*&^%$#@!~'"`"|\\/]/g, " ").replace(/[\[\]{}()]/g, "").replace(/\s+/g, " ").trim();
}
function extractKeywordTokens(input, caseInsensitive = true) {
	const sanitized = sanitizeKeywordText(input);
	const normalized = caseInsensitive ? sanitized.toLocaleLowerCase("en-US") : sanitized;
	if (normalized.length === 0) return [];
	return normalized.split(" ").filter((token) => token.length > 0);
}
// node_modules/@kapoorlabs/kiara-ts/dist/text/dictionary-trie.js
function createNode() {
	return {
		children: /* @__PURE__ */ new Map(),
		terminal: false
	};
}
var DictionaryTrie = class {
	root;
	words;
	normalizeCase;
	constructor(options = {}) {
		this.root = createNode();
		this.words = /* @__PURE__ */ new Set();
		this.normalizeCase = options.normalizeCase ?? true;
	}
	normalize(word) {
		return this.normalizeCase ? word.toLocaleLowerCase("en-US") : word;
	}
	addWord(word) {
		const normalized = this.normalize(word.trim());
		if (normalized.length === 0) return;
		if (this.words.has(normalized)) return;
		this.words.add(normalized);
		let node = this.root;
		for (const char of normalized) {
			let child = node.children.get(char);
			if (child === void 0) {
				child = createNode();
				node.children.set(char, child);
				delete node.orderedChildren;
			}
			node = child;
		}
		node.terminal = true;
	}
	addWords(words) {
		for (const word of words) this.addWord(word);
	}
	addText(input) {
		this.addWords(extractKeywordTokens(input, this.normalizeCase));
	}
	hasWord(word) {
		return this.words.has(this.normalize(word.trim()));
	}
	getOrderedChildren(node) {
		node.orderedChildren ??= [...node.children.entries()].sort((left, right) => left[0].localeCompare(right[0], "en-US"));
		return node.orderedChildren;
	}
	predict(prefix, limit = 10) {
		if (limit <= 0) return [];
		const normalizedPrefix = this.normalize(prefix.trim());
		let node = this.root;
		for (const char of normalizedPrefix) {
			const child = node.children.get(char);
			if (child === void 0) return [];
			node = child;
		}
		const predictions = [];
		const queue = [{
			node,
			word: normalizedPrefix
		}];
		while (queue.length > 0 && predictions.length < limit) {
			const current = queue.shift();
			if (current.node.terminal) {
				predictions.push(current.word);
				if (predictions.length >= limit) return predictions;
			}
			for (const [char, child] of this.getOrderedChildren(current.node)) queue.push({
				node: child,
				word: current.word + char
			});
		}
		return predictions;
	}
	getOneEditCandidate(input, accepts = () => true) {
		const normalized = this.normalize(input.trim());
		if (normalized.length <= 3) return null;
		let editDistance = 0;
		let charPos = 0;
		let currentNode = this.root;
		let built = "";
		while (charPos < normalized.length) {
			if (editDistance > 1) return null;
			const currentChar = normalized[charPos];
			const direct = currentNode.children.get(currentChar);
			if (direct !== void 0) {
				currentNode = direct;
				built += currentChar;
				charPos += 1;
				continue;
			}
			const nextChar = charPos < normalized.length - 1 ? normalized[charPos + 1] : void 0;
			if (nextChar !== void 0) {
				const deletion = currentNode.children.get(nextChar);
				if (deletion !== void 0) {
					editDistance += 1;
					currentNode = deletion;
					built += nextChar;
					charPos += 2;
					continue;
				}
			}
			const nextLevel = /* @__PURE__ */ new Map();
			for (const [firstChar, firstNode] of this.getOrderedChildren(currentNode)) {
				if (firstNode.terminal) nextLevel.set("*", {
					node: firstNode,
					prefix: firstChar
				});
				for (const [secondChar, secondNode] of this.getOrderedChildren(firstNode)) nextLevel.set(secondChar, {
					node: secondNode,
					prefix: `${firstChar}${secondChar}`
				});
			}
			const insertion = nextLevel.get(currentChar);
			if (insertion !== void 0) {
				editDistance += 1;
				currentNode = insertion.node;
				built += insertion.prefix;
				charPos += 1;
				continue;
			}
			if (nextChar !== void 0) {
				const update = nextLevel.get(nextChar);
				if (update !== void 0) {
					editDistance += 1;
					currentNode = update.node;
					built += update.prefix;
					charPos += 2;
					continue;
				}
			}
			if (charPos === normalized.length - 1) {
				editDistance += 1;
				const terminal = nextLevel.get("*");
				if (terminal !== void 0) {
					currentNode = terminal.node;
					built += terminal.prefix;
				}
				break;
			}
			return null;
		}
		if (!currentNode.terminal) {
			const next = this.getOrderedChildren(currentNode)[0];
			if (next === void 0) return null;
			editDistance += 1;
			currentNode = next[1];
			built += next[0];
		}
		if (editDistance > 1) return null;
		if (!accepts(built)) return null;
		return built;
	}
};
// node_modules/@kapoorlabs/kiara-ts/dist/text/stemming.js
var vowels = /* @__PURE__ */ new Set([
	"a",
	"e",
	"i",
	"o",
	"u"
]);
var snowballEarlyExceptions = /* @__PURE__ */ new Map([
	["skis", "ski"],
	["skies", "sky"],
	["dying", "die"],
	["lying", "lie"],
	["tying", "tie"],
	["idly", "idl"],
	["gently", "gentl"],
	["ugly", "ugli"],
	["early", "earli"],
	["only", "onli"],
	["singly", "singl"]
]);
var snowballInvariantExceptions = /* @__PURE__ */ new Set([
	"sky",
	"news",
	"howe",
	"atlas",
	"cosmos",
	"bias",
	"andes"
]);
var snowballStep1aStopWords = /* @__PURE__ */ new Set([
	"inning",
	"outing",
	"canning",
	"herring",
	"earring",
	"proceed",
	"exceed",
	"succeed"
]);
function isConsonant(word, index) {
	const char = word[index];
	if (char === void 0) return false;
	if (vowels.has(char)) return false;
	if (char === "y") {
		if (index === 0) return true;
		return !isConsonant(word, index - 1);
	}
	return true;
}
function containsVowel(word) {
	for (let index = 0; index < word.length; index += 1) if (!isConsonant(word, index)) return true;
	return false;
}
function measure(word) {
	let count = 0;
	let inVowelRun = false;
	for (let index = 0; index < word.length; index += 1) {
		if (!isConsonant(word, index)) {
			inVowelRun = true;
			continue;
		}
		if (inVowelRun) {
			count += 1;
			inVowelRun = false;
		}
	}
	return count;
}
function endsWithDoubleConsonant(word) {
	if (word.length < 2) return false;
	if (word[word.length - 1] !== word[word.length - 2]) return false;
	return isConsonant(word, word.length - 1);
}
function endsWithCvc(word) {
	if (word.length < 3) return false;
	const last = word[word.length - 1];
	if (last === "w" || last === "x" || last === "y") return false;
	return isConsonant(word, word.length - 1) && !isConsonant(word, word.length - 2) && isConsonant(word, word.length - 3);
}
function applySuffixStep(word, rules, minimumMeasure) {
	for (const [suffix, replacement] of rules) {
		if (!word.endsWith(suffix)) continue;
		const stem = word.slice(0, word.length - suffix.length);
		if (measure(stem) > minimumMeasure) return `${stem}${replacement}`;
	}
	return word;
}
function stemEnglishToken(token) {
	let word = token.toLocaleLowerCase("en-US");
	if (word.length <= 2) return word;
	const earlyException = snowballEarlyExceptions.get(word);
	if (earlyException !== void 0) return earlyException;
	if (snowballInvariantExceptions.has(word)) return word;
	if (word.endsWith("sses")) word = `${word.slice(0, -4)}ss`;
	else if (word.endsWith("ies")) word = `${word.slice(0, -3)}i`;
	else if (word.endsWith("ss")) {} else if (word.endsWith("s")) word = word.slice(0, -1);
	if (snowballStep1aStopWords.has(word)) return word;
	let applyStep1bAdjustments = false;
	if (word.endsWith("eed")) {
		const stem = word.slice(0, -3);
		if (measure(stem) > 0) word = `${stem}ee`;
	} else if (word.endsWith("ed")) {
		const stem = word.slice(0, -2);
		if (containsVowel(stem)) {
			word = stem;
			applyStep1bAdjustments = true;
		}
	} else if (word.endsWith("ing")) {
		const stem = word.slice(0, -3);
		if (containsVowel(stem)) {
			word = stem;
			applyStep1bAdjustments = true;
		}
	}
	if (applyStep1bAdjustments) {
		if (word.endsWith("at") || word.endsWith("bl") || word.endsWith("iz")) word = `${word}e`;
		else if (endsWithDoubleConsonant(word)) {
			const last = word[word.length - 1];
			if (last !== "l" && last !== "s" && last !== "z") word = word.slice(0, -1);
		} else if (measure(word) === 1 && endsWithCvc(word)) word = `${word}e`;
	}
	if (word.endsWith("y")) {
		const stem = word.slice(0, -1);
		if (containsVowel(stem)) word = `${stem}i`;
	}
	word = applySuffixStep(word, [
		["ational", "ate"],
		["tional", "tion"],
		["enci", "ence"],
		["anci", "ance"],
		["izer", "ize"],
		["abli", "able"],
		["alli", "al"],
		["entli", "ent"],
		["eli", "e"],
		["ousli", "ous"],
		["ization", "ize"],
		["ation", "ate"],
		["ator", "ate"],
		["alism", "al"],
		["iveness", "ive"],
		["fulness", "ful"],
		["ousness", "ous"],
		["aliti", "al"],
		["iviti", "ive"],
		["biliti", "ble"],
		["logi", "log"]
	], 0);
	word = applySuffixStep(word, [
		["icate", "ic"],
		["ative", ""],
		["alize", "al"],
		["iciti", "ic"],
		["ical", "ic"],
		["ful", ""],
		["ness", ""]
	], 0);
	for (const suffix of [
		"al",
		"ance",
		"ence",
		"er",
		"ic",
		"able",
		"ible",
		"ant",
		"ement",
		"ment",
		"ent",
		"ion",
		"ou",
		"ism",
		"ate",
		"iti",
		"ous",
		"ive",
		"ize"
	]) {
		if (!word.endsWith(suffix)) continue;
		const stem = word.slice(0, word.length - suffix.length);
		if (suffix === "ion") {
			const last = stem[stem.length - 1];
			if (last !== "s" && last !== "t") continue;
		}
		if (measure(stem) > 1) word = stem;
		break;
	}
	if (word.endsWith("e")) {
		const stem = word.slice(0, -1);
		const stemMeasure = measure(stem);
		if (stemMeasure > 1 || stemMeasure === 1 && !endsWithCvc(stem)) word = stem;
	}
	if (measure(word) > 1 && endsWithDoubleConsonant(word) && word.endsWith("l")) word = word.slice(0, -1);
	return word;
}
// node_modules/@kapoorlabs/kiara-ts/dist/query/keyword-search.js
var MAX_COMBINATION_KEYWORDS = 20;
var preparedFields = /* @__PURE__ */ new WeakMap();
function getKeywordField(data, name) {
	let fields = preparedFields.get(data);
	if (!fields) {
		fields = /* @__PURE__ */ new Map();
		preparedFields.set(data, fields);
	}
	const cached = fields.get(name);
	if (cached) return cached;
	const raw = /* @__PURE__ */ new Map();
	const tokens = /* @__PURE__ */ new Map();
	const schemaField = data.schema.fieldMap.get(name);
	const caseInsensitive = schemaField?.caseInsensitive === true;
	const correctionCapable = schemaField?.oneEditAway === true || schemaField?.predictable === true;
	const dictionary = new DictionaryTrie({ normalizeCase: caseInsensitive });
	const stemmed = schemaField?.stemmedIndex;
	const append = (map, token, id) => {
		const ids = map.get(token);
		if (ids) ids.push(id);
		else map.set(token, [id]);
	};
	for (let id = 0; id < data.rows.length; id++) {
		const value = data.rows[id]?.[name];
		if (typeof value !== "string") continue;
		const words = new Set(extractKeywordTokens(value, caseInsensitive));
		for (const word of words) {
			append(raw, word, id);
			if (correctionCapable) dictionary.addWord(stemmed ? stemEnglishToken(word) : word);
		}
		const indexed = new Set(words);
		if (stemmed) for (const word of words) indexed.add(stemEnglishToken(word));
		for (const token of indexed) append(tokens, token, id);
	}
	const field = {
		raw,
		tokens,
		dictionary
	};
	fields.set(name, field);
	return field;
}
function hasRow(ids, id) {
	return ids !== void 0 && ids[bound(ids, id, (value) => value, false)] === id;
}
function normalizeLimit(limit) {
	if (limit === void 0 || !Number.isFinite(limit)) return void 0;
	if (limit <= 0) return 0;
	return Math.ceil(limit);
}
function intersectSortedLists(lists) {
	if (lists.length === 0) return [];
	let anchor = lists[0];
	for (let i = 1; i < lists.length; i++) if (lists[i].length < anchor.length) anchor = lists[i];
	const result = [];
	for (const id of anchor) if (lists.every((list) => list === anchor || hasRow(list, id))) result.push(id);
	return result;
}
function isMinimumNumericField(secondaryType) {
	return secondaryType === "dateFormat" || secondaryType === "dateTimeFormat" || secondaryType === "numericRange" || secondaryType === "dateRange" || secondaryType === "dateTimeRange" || secondaryType === "commaSeparatedNumbers" || secondaryType === "commaSeparatedDates" || secondaryType === "commaSeparatedDateTimes" || secondaryType === "commaSeparatedNumericRanges" || secondaryType === "commaSeparatedDateRanges" || secondaryType === "commaSeparatedDateTimeRanges";
}
var KeywordSearch = class {
	store;
	maxKeywords;
	constructor(store, maxKeywords = 10) {
		this.store = store;
		this.maxKeywords = maxKeywords;
	}
	resolveFields(fields) {
		if (fields === void 0) return this.store.schema.fields.filter((field) => (field.kind === "text" || field.kind === "enum") && !field.ignoreIndex).map((field) => field.name);
		for (const field of fields) {
			const schemaField = this.store.schema.fieldMap.get(field);
			if (!schemaField) throw new QueryValidationError(`Unknown keyword-search field "${field}".`, "QUERY_INVALID_CONDITION", { field });
			if (schemaField.ignoreIndex) throw new QueryValidationError(`Field "${field}" is marked ignoreIndex and cannot participate in keyword search.`, "QUERY_INVALID_CONDITION", { field });
		}
		return [...fields];
	}
	search(input, options, minimum) {
		this.store.queryAll(0);
		const data = this.store.getPreparedData();
		const ids = options.conditions?.length ? executeSearchIds(data, options.conditions) : void 0;
		const names = this.resolveFields(options.fields);
		const fields = names.map((name) => getKeywordField(data, name));
		const stemmedFields = names.map((name) => this.store.schema.fieldMap.get(name)?.stemmedIndex === true);
		const caseInsensitiveFields = names.map((name) => this.store.schema.fieldMap.get(name)?.caseInsensitive === true);
		const limit = normalizeLimit(options.limit);
		const eligible = ids === void 0 ? void 0 : new Set(ids);
		const allowed = (postings) => postings !== void 0 && (eligible === void 0 ? postings.length > 0 : postings.some((id) => eligible.has(id)));
		const rawTokens = [...new Set(typeof input === "string" ? extractKeywordTokens(input, false) : input.flatMap((token) => extractKeywordTokens(token, false)))];
		const truncated = rawTokens.length > this.maxKeywords;
		const selected = rawTokens.slice(0, this.maxKeywords);
		const correctedKeywords = {};
		const fieldMatches = (token) => {
			const matches = [];
			for (let i = 0; i < fields.length; i++) {
				const field = fields[i];
				const normalizedToken = caseInsensitiveFields[i] ? token.toLocaleLowerCase("en-US") : token;
				const direct = field.raw.get(normalizedToken);
				if (allowed(direct)) {
					matches.push({
						fieldIndex: i,
						postings: direct
					});
					continue;
				}
				if (!stemmedFields[i]) continue;
				const stemmedToken = stemEnglishToken(normalizedToken);
				const stemmed = field.tokens.get(stemmedToken);
				if (allowed(stemmed)) matches.push({
					fieldIndex: i,
					postings: stemmed
				});
			}
			return matches;
		};
		const usedKeywords = [];
		const keywordMatches = [];
		for (const token of selected) {
			let keyword = token;
			let matches = fieldMatches(keyword);
			if (!matches.length) {
				const correction = fields.map((field) => field.dictionary.getOneEditCandidate(token)).filter((word) => word !== null).sort((a, b) => a.localeCompare(b, "en-US"))[0];
				if (correction !== void 0) {
					keyword = correction;
					correctedKeywords[token] = correction;
					matches = fieldMatches(correction);
				}
			}
			if (!matches.length) continue;
			usedKeywords.push(keyword);
			keywordMatches.push({
				keyword,
				fieldMatches: matches
			});
		}
		if (!keywordMatches.length || limit === 0) return {
			results: [],
			matchedKeywords: [],
			correctedKeywords,
			usedKeywords,
			truncated
		};
		if (keywordMatches.length > MAX_COMBINATION_KEYWORDS) {
			const scores = /* @__PURE__ */ new Map();
			for (const match of keywordMatches) {
				const keywordRows = /* @__PURE__ */ new Set();
				for (const fieldMatch of match.fieldMatches) for (const rowId of fieldMatch.postings) keywordRows.add(rowId);
				for (const rowId of keywordRows) scores.set(rowId, (scores.get(rowId) ?? 0) + 1);
			}
			let maxScore = 0;
			for (const score of scores.values()) maxScore = Math.max(maxScore, score);
			let resultIds = [...scores].filter(([, score]) => score === maxScore).map(([rowId]) => rowId).sort((left, right) => left - right);
			if (limit !== void 0) resultIds = resultIds.slice(0, limit);
			const matchedKeywords = resultIds.length === 0 ? [] : [...new Set(keywordMatches.map((match) => match.keyword))];
			if (minimum) {
				const target = matchedKeywords.length;
				resultIds = resultIds.filter((id) => {
					const row = data.rows[id];
					const distinct = /* @__PURE__ */ new Set();
					for (const field of data.schema.fields) {
						if (field.kind === "number" || field.kind === "long" || isMinimumNumericField(field.secondaryType)) continue;
						const value = row[field.name];
						if (value !== null && value !== void 0) distinct.add(String(value));
					}
					return distinct.size === target;
				});
			}
			return {
				results: resultIds.map((id) => data.rows[id]),
				matchedKeywords: resultIds.length ? matchedKeywords : [],
				correctedKeywords,
				usedKeywords,
				truncated
			};
		}
		const evaluate = (candidate) => {
			const perField = [];
			for (const lists of candidate.fieldLists.values()) {
				const idsForField = intersectSortedLists(lists);
				if (!idsForField.length) return [];
				perField.push(idsForField);
			}
			let resultIds = intersectSortedLists(perField);
			if (eligible) resultIds = resultIds.filter((id) => eligible.has(id));
			if (limit !== void 0) resultIds = resultIds.slice(0, limit);
			return resultIds;
		};
		let chosen;
		const stacks = Array.from({ length: keywordMatches.length }, () => []);
		const collect = (index, fieldLists, fieldIntersections, keywords) => {
			if (index >= keywordMatches.length) {
				if (!keywords.length) return false;
				const snapshot = /* @__PURE__ */ new Map();
				for (const [field, lists] of fieldLists) snapshot.set(field, [...lists]);
				const candidate = {
					keywords: [...keywords],
					fieldLists: snapshot
				};
				if (keywords.length === keywordMatches.length) {
					const idsForCandidate = evaluate(candidate);
					if (idsForCandidate.length) {
						chosen = {
							keywords: [...new Set(candidate.keywords)],
							ids: idsForCandidate
						};
						return true;
					}
				}
				stacks[keywords.length - 1].push(candidate);
				return false;
			}
			const match = keywordMatches[index];
			for (const fieldMatch of match.fieldMatches) {
				const fieldIndex = fieldMatch.fieldIndex;
				const lists = fieldLists.get(fieldIndex);
				if (lists) lists.push(fieldMatch.postings);
				else fieldLists.set(fieldIndex, [fieldMatch.postings]);
				const previousIntersection = fieldIntersections.get(fieldIndex);
				const nextIntersection = previousIntersection === void 0 ? fieldMatch.postings : intersectSortedLists([previousIntersection, fieldMatch.postings]);
				if (nextIntersection.length === 0) {
					if (lists) lists.pop();
					else fieldLists.delete(fieldIndex);
					continue;
				}
				fieldIntersections.set(fieldIndex, nextIntersection);
				keywords.push(match.keyword);
				if (collect(index + 1, fieldLists, fieldIntersections, keywords)) return true;
				keywords.pop();
				const after = fieldLists.get(fieldIndex);
				after.pop();
				if (!after.length) fieldLists.delete(fieldIndex);
				if (previousIntersection === void 0) fieldIntersections.delete(fieldIndex);
				else fieldIntersections.set(fieldIndex, previousIntersection);
			}
			return collect(index + 1, fieldLists, fieldIntersections, keywords);
		};
		collect(0, /* @__PURE__ */ new Map(), /* @__PURE__ */ new Map(), []);
		for (let bucket = stacks.length - 1; bucket >= 0 && chosen === void 0; bucket--) {
			const candidates = stacks[bucket];
			for (let i = 0; i < candidates.length; i++) {
				const idsForCandidate = evaluate(candidates[i]);
				if (!idsForCandidate.length) continue;
				chosen = {
					keywords: [...new Set(candidates[i].keywords)],
					ids: idsForCandidate
				};
				break;
			}
		}
		if (!chosen) return {
			results: [],
			matchedKeywords: [],
			correctedKeywords,
			usedKeywords,
			truncated
		};
		let resultIds = [...chosen.ids];
		let matchedKeywords = [...chosen.keywords];
		if (minimum) {
			const target = matchedKeywords.length;
			resultIds = resultIds.filter((id) => {
				const row = data.rows[id];
				const distinct = /* @__PURE__ */ new Set();
				for (const field of data.schema.fields) {
					if (field.kind === "number" || field.kind === "long" || isMinimumNumericField(field.secondaryType)) continue;
					const value = row[field.name];
					if (value !== null && value !== void 0) distinct.add(String(value));
				}
				return distinct.size === target;
			});
			if (!resultIds.length) matchedKeywords = [];
		}
		return {
			results: resultIds.map((id) => data.rows[id]),
			matchedKeywords,
			correctedKeywords,
			usedKeywords,
			truncated
		};
	}
	bestMatch(input, options = {}) {
		return this.search(input, options, false);
	}
	minimumMatch(input, options = {}) {
		return this.search(input, options, true);
	}
};
Operator.EQUAL, Operator.EQUAL, Operator.NOT_EQUAL, Operator.GREATER_THAN, Operator.GREATER_THAN_EQUAL, Operator.LESS_THAN, Operator.LESS_THAN_EQUAL;
export { DictionaryTrie, KeywordSearch, NormalizationProfile, Operator, Store, createCondition, defineSchema, numberField, textField };
