const vscode = acquireVsCodeApi();
const post = (id, command) => {
	document.getElementById(id)?.addEventListener('click', () => {
		vscode.postMessage({ command });
	});
};
post('configure', 'configure');
post('refresh', 'refresh');
post('signOut', 'signOut');

const reduceMotion = window.matchMedia(
	'(prefers-reduced-motion: reduce)'
).matches;
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const formatPercent = value => String(Math.round(value * 10) / 10);
const delayFor = element => {
	const index = Number(
		element.closest('.meter')?.style.getPropertyValue('--i') ?? 0
	);
	return Number.isFinite(index) ? index * 90 : 0;
};

for (const element of document.querySelectorAll('[data-count]')) {
	const target = Number(element.getAttribute('data-count'));
	if (!Number.isFinite(target)) continue;
	if (reduceMotion) {
		element.textContent = formatPercent(target);
		continue;
	}
	const start = performance.now() + delayFor(element);
	const duration = 1000;
	const step = now => {
		const progress = Math.min(1, Math.max(0, (now - start) / duration));
		element.textContent =
			progress < 1
				? String(Math.round(target * easeOutCubic(progress)))
				: formatPercent(target);
		if (progress < 1) requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
}

for (const ring of document.querySelectorAll('.ring-value')) {
	const target = Number(ring.getAttribute('data-offset'));
	if (!Number.isFinite(target)) continue;
	if (reduceMotion) {
		ring.style.strokeDashoffset = target;
		continue;
	}
	requestAnimationFrame(() =>
		requestAnimationFrame(() => {
			ring.style.strokeDashoffset = target;
		})
	);
}

for (const bar of document.querySelectorAll('.bar-value')) {
	const target = Number(bar.getAttribute('data-percent'));
	if (!Number.isFinite(target)) continue;
	if (reduceMotion) {
		bar.style.width = `${target}%`;
		continue;
	}
	requestAnimationFrame(() =>
		requestAnimationFrame(() => {
			bar.style.width = `${target}%`;
		})
	);
}
