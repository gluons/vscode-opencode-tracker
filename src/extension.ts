import * as vscode from 'vscode';
import {
	DEFAULT_RESET_AT_DATE_TIME_FORMAT,
	DEFAULT_USAGE_CHART_STYLE,
	UsageViewProvider
} from './usageViewProvider';
import { fetchUsage } from './api';

export function activate(context: vscode.ExtensionContext): void {
	const provider = new UsageViewProvider(
		context.secrets,
		() => vscode.commands.executeCommand('opencodeGo.configure'),
		token =>
			fetchUsage(
				token,
				globalThis.fetch,
				context.extension.packageJSON.version
			),
		() =>
			vscode.workspace
				.getConfiguration('opencodeGoUsageTracker')
				.get(
					'resetAtDateTimeFormat',
					DEFAULT_RESET_AT_DATE_TIME_FORMAT
				),
		async () =>
			(await vscode.window.showWarningMessage(
				'Sign out of OpenCode Go?',
				{
					modal: true,
					detail: 'The API key stored for this editor will be removed. You can connect it again at any time.'
				},
				'Sign Out'
			)) === 'Sign Out',
		() =>
			vscode.workspace
				.getConfiguration('opencodeGoUsageTracker')
				.get('chartStyle', DEFAULT_USAGE_CHART_STYLE)
	);

	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(
			UsageViewProvider.viewType,
			provider
		),
		vscode.workspace.onDidChangeConfiguration(event => {
			if (event.affectsConfiguration('opencodeGoUsageTracker')) {
				provider.updateView();
			}
		}),
		vscode.commands.registerCommand('opencodeGo.configure', async () => {
			const revision = provider.getCredentialRevision();
			const token = await vscode.window.showInputBox({
				title: 'OpenCode Go API Key',
				prompt: 'Enter an eligible OpenCode API key',
				password: true,
				ignoreFocusOut: true
			});
			if (token === undefined) {
				return;
			}
			if (!token.trim()) {
				void vscode.window.showErrorMessage(
					'An API key cannot be empty.'
				);
				return;
			}
			try {
				if (await provider.saveKey(token.trim(), revision)) {
					void vscode.window.showInformationMessage(
						'OpenCode Go API key saved.'
					);
				} else {
					void vscode.window.showInformationMessage(
						'The API key was not saved because sign out occurred.'
					);
				}
			} catch {
				void vscode.window.showErrorMessage(
					'Could not save the OpenCode Go API key.'
				);
			}
		}),
		vscode.commands.registerCommand('opencodeGo.refresh', () =>
			provider.refresh()
		)
	);
}

export function deactivate(): void {
	// No cleanup is needed; subscriptions are disposed by VS Code.
}
