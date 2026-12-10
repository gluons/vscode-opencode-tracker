export type MeterStatus = 'ok' | 'rate-limited';

export interface Meter {
	status: MeterStatus;
	percent: number;
	resetsAt: string;
}

export interface Usage {
	rolling: Meter;
	weekly: Meter;
	monthly: Meter;
}

export type UsageErrorCode =
	'missing-token' | 'unauthorized' | 'forbidden' | 'network' | 'malformed';

export class UsageError extends Error {
	constructor(
		public readonly code: UsageErrorCode,
		message: string
	) {
		super(message);
		this.name = 'UsageError';
	}
}

export type FetchLike = (
	input: string | URL,
	init?: RequestInit
) => Promise<Response>;

export function parseUsageResponse(value: unknown): Usage {
	if (!value || typeof value !== 'object') {
		throw new UsageError(
			'malformed',
			'The usage API returned an invalid response.'
		);
	}

	const usage = (value as { usage?: unknown }).usage;
	if (!usage || typeof usage !== 'object') {
		throw new UsageError(
			'malformed',
			'The usage API response does not contain usage data.'
		);
	}

	const source = usage as Record<string, unknown>;
	return {
		rolling: parseMeter(source.rolling),
		weekly: parseMeter(source.weekly),
		monthly: parseMeter(source.monthly)
	};
}

function parseMeter(value: unknown): Meter {
	if (!value || typeof value !== 'object') {
		throw new UsageError(
			'malformed',
			'The usage API returned incomplete meter data.'
		);
	}

	const meter = value as Record<string, unknown>;
	if (
		(meter.status !== 'ok' && meter.status !== 'rate-limited') ||
		typeof meter.percent !== 'number' ||
		!Number.isFinite(meter.percent) ||
		meter.percent < 0 ||
		meter.percent > 100 ||
		typeof meter.resetsAt !== 'string' ||
		Number.isNaN(Date.parse(meter.resetsAt))
	) {
		throw new UsageError(
			'malformed',
			'The usage API returned malformed meter data.'
		);
	}

	return {
		status: meter.status,
		percent: meter.percent,
		resetsAt: meter.resetsAt
	};
}

export async function fetchUsage(
	token: string,
	fetchImpl: FetchLike = globalThis.fetch,
	clientVersion = 'unknown'
): Promise<Usage> {
	if (!token.trim()) {
		throw new UsageError(
			'missing-token',
			'Configure an OpenCode Go API key first.'
		);
	}

	let response: Response;
	try {
		response = await fetchImpl(
			'https://opencode.ai/inference/go/v1/usage',
			{
				method: 'GET',
				headers: {
					Authorization: `Bearer ${token}`,
					Accept: 'application/json',
					'User-Agent': `vscode-opencode-go-usage/${clientVersion}`
				}
			}
		);
	} catch {
		throw new UsageError(
			'network',
			'Could not connect to the OpenCode usage API.'
		);
	}

	if (response.status === 401) {
		throw new UsageError('unauthorized', 'The API key is invalid.');
	}
	if (response.status === 403) {
		throw new UsageError(
			'forbidden',
			'This API key is not covered by an active OpenCode Go subscription.'
		);
	}
	if (!response.ok) {
		throw new UsageError(
			'network',
			`The usage API returned HTTP ${response.status}.`
		);
	}

	let value: unknown;
	try {
		value = await response.json();
	} catch {
		throw new UsageError(
			'malformed',
			'The usage API returned invalid JSON.'
		);
	}

	return parseUsageResponse(value);
}
