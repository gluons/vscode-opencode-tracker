import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchUsage, parseUsageResponse, UsageError } from '../src/api';

const validUsage = {
	usage: {
		rolling: {
			status: 'ok',
			percent: 30,
			resetsAt: '2026-11-21T15:00:00.000Z'
		},
		weekly: {
			status: 'rate-limited',
			percent: 100,
			resetsAt: '2026-11-23T00:00:00.000Z'
		},
		monthly: {
			status: 'ok',
			percent: 50,
			resetsAt: '2026-12-01T00:00:00.000Z'
		}
	}
};

test('parses all three meters', () => {
	const usage = parseUsageResponse(validUsage);
	assert.equal(usage.rolling.percent, 30);
	assert.equal(usage.weekly.status, 'rate-limited');
	assert.equal(usage.monthly.percent, 50);
});

test('rejects malformed meter percent', () => {
	assert.throws(
		() =>
			parseUsageResponse({
				usage: {
					rolling: {
						status: 'ok',
						percent: 101,
						resetsAt: '2026-11-21T15:00:00.000Z'
					},
					weekly: validUsage.usage.weekly,
					monthly: validUsage.usage.monthly
				}
			}),
		(error: unknown) =>
			error instanceof UsageError && error.code === 'malformed'
	);
});

test('handles authentication and entitlement responses', async () => {
	await assert.rejects(
		fetchUsage('bad', async () => new Response(null, { status: 401 })),
		(error: unknown) =>
			error instanceof UsageError && error.code === 'unauthorized'
	);
	await assert.rejects(
		fetchUsage(
			'not-covered',
			async () => new Response(null, { status: 403 })
		),
		(error: unknown) =>
			error instanceof UsageError && error.code === 'forbidden'
	);
});

test('handles malformed JSON and network failures', async () => {
	await assert.rejects(
		fetchUsage(
			'token',
			async () => new Response('not json', { status: 200 })
		),
		(error: unknown) =>
			error instanceof UsageError && error.code === 'malformed'
	);
	await assert.rejects(
		fetchUsage('token', async () => {
			throw new Error('offline');
		}),
		(error: unknown) =>
			error instanceof UsageError && error.code === 'network'
	);
});

test('fetches usage with bearer authorization and client version', async () => {
	let authorization = '';
	let userAgent = '';
	const usage = await fetchUsage(
		'secret',
		async (_input, init) => {
			const headers = new Headers(init?.headers);
			authorization = headers.get('Authorization') ?? '';
			userAgent = headers.get('User-Agent') ?? '';
			return new Response(JSON.stringify(validUsage), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			});
		},
		'1.2.3'
	);
	assert.equal(authorization, 'Bearer secret');
	assert.equal(userAgent, 'vscode-opencode-go-usage/1.2.3');
	assert.equal(usage.rolling.percent, 30);
});
