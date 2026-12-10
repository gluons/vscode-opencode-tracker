import assert from 'node:assert/strict';
import test from 'node:test';
import type * as vscode from 'vscode';
import { UsageError, type Usage } from '../src/api';
import { SECRET_KEY, UsageViewProvider } from '../src/usageViewProvider';

const meter = {
	status: 'ok' as const,
	percent: 42,
	resetsAt: '2026-12-01T00:00:00.000Z'
};
const usage: Usage = { rolling: meter, weekly: meter, monthly: meter };

function createView() {
	let onMessage: ((message: { command: string }) => void) | undefined;
	const webview = {
		html: '',
		options: {},
		cspSource: 'test',
		onDidReceiveMessage(listener: (message: { command: string }) => void) {
			onMessage = listener;
			return { dispose() {} };
		}
	};
	return {
		webview,
		view: { webview } as vscode.WebviewView,
		send(command: string) {
			assert.ok(onMessage);
			onMessage({ command });
		}
	};
}

function resolveView(provider: UsageViewProvider, view: vscode.WebviewView) {
	provider.resolveWebviewView(
		view,
		{} as vscode.WebviewViewResolveContext,
		{} as vscode.CancellationToken
	);
}

test('sign out button removes the secret and returns to the unconfigured view', async () => {
	let key: string | undefined = 'test-key';
	const deleted: string[] = [];
	const secrets = {
		async get() {
			return key;
		},
		async store(_name: string, value: string) {
			key = value;
		},
		async delete(name: string) {
			deleted.push(name);
			key = undefined;
		}
	};
	const provider = new UsageViewProvider(
		secrets,
		async () => {},
		async () => usage
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	assert.match(view.webview.html, /42% used/);
	assert.match(view.webview.html, /<button id="signOut">Sign out<\/button>/);

	view.send('signOut');
	await new Promise<void>(resolve => setImmediate(resolve));
	assert.deepEqual(deleted, [SECRET_KEY]);
	assert.equal(key, undefined);
	assert.match(view.webview.html, /Connect an OpenCode Go API key/);
	assert.doesNotMatch(view.webview.html, /42% used|<button id="signOut">/);

	await provider.refresh();
	assert.match(view.webview.html, /Connect an OpenCode Go API key/);
});

test('reset times use the configured date and time format', async () => {
	const provider = new UsageViewProvider(
		{
			async get() {
				return 'test-key';
			},
			async store() {},
			async delete() {}
		},
		async () => {},
		async () => usage,
		() => 'YYYY-MM-DD HH:mm:ss MMM [<local>]'
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	const date = new Date(meter.resetsAt);
	const expected = [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, '0'),
		String(date.getDate()).padStart(2, '0')
	].join('-');
	const time = [
		String(date.getHours()).padStart(2, '0'),
		String(date.getMinutes()).padStart(2, '0'),
		String(date.getSeconds()).padStart(2, '0')
	].join(':');
	const month = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec'
	][date.getMonth()];

	assert.equal(
		(
			view.webview.html.match(
				new RegExp(
					`Resets ${expected} ${time} ${month} &lt;local&gt;`,
					'g'
				)
			) ?? []
		).length,
		3
	);
});

test('reset times default to DD/MM/YYYY HH:mm:ss', async () => {
	const provider = new UsageViewProvider(
		{
			async get() {
				return 'test-key';
			},
			async store() {},
			async delete() {}
		},
		async () => {},
		async () => usage
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	const date = new Date(meter.resetsAt);
	const datePart = [
		String(date.getDate()).padStart(2, '0'),
		String(date.getMonth() + 1).padStart(2, '0'),
		date.getFullYear()
	].join('/');
	const timePart = [
		String(date.getHours()).padStart(2, '0'),
		String(date.getMinutes()).padStart(2, '0'),
		String(date.getSeconds()).padStart(2, '0')
	].join(':');

	assert.equal(
		(
			view.webview.html.match(
				new RegExp(`Resets ${datePart} ${timePart}`, 'g')
			) ?? []
		).length,
		3
	);
});

test('chart style defaults to rings and switches to bars without refetching usage', async () => {
	let chartStyle = 'ring';
	let usageRequests = 0;
	const provider = new UsageViewProvider(
		{
			async get() {
				return 'test-key';
			},
			async store() {},
			async delete() {}
		},
		async () => {},
		async () => {
			usageRequests += 1;
			return usage;
		},
		undefined,
		undefined,
		() => chartStyle
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	assert.match(view.webview.html, /class="gauge"/);

	chartStyle = 'bar';
	provider.updateView();
	assert.match(view.webview.html, /class="meter bar-meter"/);
	assert.match(view.webview.html, /class="bar-track" role="progressbar"/);
	assert.match(view.webview.html, /aria-valuetext="42% used"/);
	assert.equal(
		(view.webview.html.match(/class="bar-track"/g) ?? []).length,
		3
	);
	assert.doesNotMatch(view.webview.html, /class="gauge"/);
	assert.equal(usageRequests, 1);
});

test('a sign out failure keeps the key and reports the error', async () => {
	const secrets = {
		async get() {
			return 'test-key';
		},
		async store() {},
		async delete() {
			throw new Error('secret details must not be shown');
		}
	};
	const provider = new UsageViewProvider(
		secrets,
		async () => {},
		async () => usage
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	await provider.signOut();
	assert.match(view.webview.html, /Could not remove the API key/);
	assert.match(view.webview.html, /<button id="signOut">Sign out<\/button>/);
	assert.doesNotMatch(view.webview.html, /secret details must not be shown/);
});

test('sign out remains available when the API key is invalid', async () => {
	let key: string | undefined = 'test-key';
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				key = value;
			},
			async delete() {
				key = undefined;
			}
		},
		async () => {},
		async () => {
			throw new UsageError('unauthorized', 'The API key is invalid.');
		}
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	assert.match(view.webview.html, /The API key is invalid/);
	assert.match(view.webview.html, /<button id="signOut">Sign out<\/button>/);
	await provider.signOut();
	assert.equal(key, undefined);
	assert.match(view.webview.html, /Connect an OpenCode Go API key/);
});

test('a request completing after sign out cannot restore usage', async () => {
	let key: string | undefined = 'test-key';
	let finishRequest: ((value: Usage) => void) | undefined;
	let requestStarted: (() => void) | undefined;
	const started = new Promise<void>(resolve => {
		requestStarted = resolve;
	});
	const pending = new Promise<Usage>(resolve => {
		finishRequest = resolve;
	});
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				key = value;
			},
			async delete() {
				key = undefined;
			}
		},
		async () => {},
		async () => {
			requestStarted?.();
			return pending;
		}
	);
	const view = createView();
	resolveView(provider, view.view);
	await started;
	assert.match(view.webview.html, /<button id="signOut">Sign out<\/button>/);
	await provider.signOut();
	finishRequest?.(usage);
	await new Promise<void>(resolve => setImmediate(resolve));
	assert.match(view.webview.html, /Connect an OpenCode Go API key/);
	assert.doesNotMatch(view.webview.html, /42% used|<button id="signOut">/);
});

test('sign out asks for confirmation and keeps the key when declined', async () => {
	let key: string | undefined = 'test-key';
	const deleted: string[] = [];
	let prompts = 0;
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				key = value;
			},
			async delete(name: string) {
				deleted.push(name);
				key = undefined;
			}
		},
		async () => {},
		async () => usage,
		undefined,
		async () => {
			++prompts;
			return false;
		}
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();
	assert.match(view.webview.html, /42% used/);

	view.send('signOut');
	await new Promise<void>(resolve => setImmediate(resolve));
	assert.equal(prompts, 1);
	assert.deepEqual(deleted, []);
	assert.equal(key, 'test-key');
	assert.match(view.webview.html, /42% used/);
	assert.match(view.webview.html, /<button id="signOut">Sign out<\/button>/);
});

test('sign out removes the key when confirmed', async () => {
	let key: string | undefined = 'test-key';
	const deleted: string[] = [];
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				key = value;
			},
			async delete(name: string) {
				deleted.push(name);
				key = undefined;
			}
		},
		async () => {},
		async () => usage,
		undefined,
		async () => true
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();

	await provider.requestSignOut();
	assert.deepEqual(deleted, [SECRET_KEY]);
	assert.equal(key, undefined);
	assert.match(view.webview.html, /Connect an OpenCode Go API key/);
});

test('a failed confirmation leaves the API key in place', async () => {
	let key: string | undefined = 'test-key';
	const deleted: string[] = [];
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store() {},
			async delete(name: string) {
				deleted.push(name);
			}
		},
		async () => {},
		async () => usage,
		undefined,
		async () => {
			throw new Error('dialog failed');
		}
	);
	const view = createView();
	resolveView(provider, view.view);
	await provider.refresh();

	await provider.requestSignOut();
	assert.deepEqual(deleted, []);
	assert.equal(key, 'test-key');
	assert.match(view.webview.html, /42% used/);
});

test('sign out prevents an earlier key prompt from saving afterward', async () => {
	let key: string | undefined = 'old-key';
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				key = value;
			},
			async delete() {
				key = undefined;
			}
		},
		async () => {},
		async () => usage
	);
	const revision = provider.getCredentialRevision();
	await provider.signOut();
	assert.equal(await provider.saveKey('new-key', revision), false);
	assert.equal(key, undefined);
});

test('sign out waits for an in-progress key save before deleting the key', async () => {
	let key: string | undefined = 'old-key';
	let finishSave: (() => void) | undefined;
	const provider = new UsageViewProvider(
		{
			async get() {
				return key;
			},
			async store(_name: string, value: string) {
				await new Promise<void>(resolve => {
					finishSave = resolve;
				});
				key = value;
			},
			async delete() {
				key = undefined;
			}
		},
		async () => {},
		async () => usage
	);
	const saving = provider.saveKey(
		'new-key',
		provider.getCredentialRevision()
	);
	const signingOut = provider.signOut();
	finishSave?.();
	assert.equal(await saving, false);
	await signingOut;
	assert.equal(key, undefined);
});
