#!/usr/bin/env node
// Runs the app against a local PocketBase dev instance instead of production.
//
//   node scripts/dev-local.mjs          start PocketBase and Vite (stays in the foreground)
//   node scripts/dev-local.mjs stop     stop what a start in this checkout runs
//   node scripts/dev-local.mjs reset    stop, then delete the local database (seeded anew on next start)
//
// PocketBase is downloaded into .pocketbase/ on first start. Its schema and made-up sample
// data come from pocketbase/pb_migrations/. Both take the first free port from 8090 and 5173,
// so several checkouts can run side by side; .dev-local.json holds the addresses and PIDs.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PB_VERSION = process.env.POCKETBASE_VERSION || '0.40.6';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pbHome = path.join(root, '.pocketbase');
const pbDir = path.join(pbHome, 'pb_data');
const stateFile = path.join(root, '.dev-local.json');
const isWin = process.platform === 'win32';
const pbBin = path.join(
	pbHome,
	`pocketbase-${PB_VERSION}`,
	isWin ? 'pocketbase.exe' : 'pocketbase'
);

const command = process.argv[2] || 'start';
if (command === 'stop') stop();
else if (command === 'reset') {
	stop();
	fs.rmSync(pbDir, { recursive: true, force: true });
	console.log('Local database deleted; the next start seeds it anew.');
} else if (command === 'start') await start();
else {
	console.error(`Unknown command: ${command} (start, stop or reset)`);
	process.exit(1);
}

function readState() {
	try {
		return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
	} catch {
		return null;
	}
}

function alive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

function kill(pid) {
	if (!pid || !alive(pid)) return;
	try {
		if (isWin) execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
		else process.kill(pid, 'SIGTERM');
	} catch {
		/* already gone */
	}
}

function stop() {
	const state = readState();
	if (!state) return;
	for (const pid of [state.pids?.vite, state.pids?.pocketbase, state.pids?.runner]) kill(pid);
	fs.rmSync(stateFile, { force: true });
	console.log('Stopped.');
}

function portFree(port) {
	return new Promise((resolve) => {
		const server = net.createServer();
		server.once('error', () => resolve(false));
		server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
	});
}

async function freePort(from) {
	for (let port = from; port < from + 100; port++) if (await portFree(port)) return port;
	throw new Error(`No free port from ${from}`);
}

async function ensurePocketBase() {
	if (fs.existsSync(pbBin)) return;
	const os = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
	const arch = { x64: 'amd64', arm64: 'arm64' }[process.arch];
	if (!os || !arch) throw new Error(`No PocketBase build for ${process.platform}/${process.arch}`);
	const url = `https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_${os}_${arch}.zip`;
	console.log(`Downloading PocketBase ${PB_VERSION} …`);
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
	const dir = path.dirname(pbBin);
	fs.mkdirSync(dir, { recursive: true });
	const zip = path.join(dir, 'pocketbase.zip');
	fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
	if (process.platform === 'linux') execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
	else {
		// Windows' own bsdtar reads zip files; a GNU tar earlier in PATH (Git Bash) does not.
		const tar = isWin
			? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
			: 'tar';
		execFileSync(tar, ['-xf', zip, '-C', dir]);
	}
	fs.rmSync(zip);
	if (!isWin) fs.chmodSync(pbBin, 0o755);
}

async function waitFor(url, ms) {
	const until = Date.now() + ms;
	while (Date.now() < until) {
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			/* not up yet */
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`${url} did not answer within ${ms / 1000} s`);
}

async function start() {
	const running = readState();
	if (running && alive(running.pids?.runner)) {
		console.log(`Already running: app ${running.app}, PocketBase ${running.pocketbase}`);
		return;
	}
	await ensurePocketBase();
	const pbPort = await freePort(8090);
	const appPort = await freePort(5173);
	const pbUrl = `http://127.0.0.1:${pbPort}`;
	const appUrl = `http://localhost:${appPort}`;

	const children = [];
	const shutdown = () => {
		for (const child of children) kill(child.pid);
		const state = readState();
		if (state?.pids?.runner === process.pid) fs.rmSync(stateFile, { force: true });
		process.exit(0);
	};
	process.on('SIGINT', shutdown);
	process.on('SIGTERM', shutdown);

	const pb = spawn(
		pbBin,
		[
			'serve',
			`--http=127.0.0.1:${pbPort}`,
			`--dir=${pbDir}`,
			`--migrationsDir=${path.join(root, 'pocketbase', 'pb_migrations')}`
		],
		{
			cwd: root,
			stdio: 'inherit',
			env: { ...process.env, SAB_SEED_DIR: path.join(root, 'pocketbase', 'seed-files') }
		}
	);
	children.push(pb);
	pb.on('exit', (code) => {
		console.error(`PocketBase exited (${code}).`);
		shutdown();
	});
	await waitFor(`${pbUrl}/api/health`, 30000);

	const vite = spawn(
		process.execPath,
		[
			path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
			'dev',
			'--port',
			String(appPort),
			'--strictPort'
		],
		{
			cwd: root,
			stdio: 'inherit',
			env: { ...process.env, VITE_POCKETBASE_URL: `${pbUrl}/` }
		}
	);
	children.push(vite);
	vite.on('exit', (code) => {
		console.error(`Vite exited (${code}).`);
		shutdown();
	});
	await waitFor(appUrl, 60000);

	const state = {
		app: appUrl,
		pocketbase: pbUrl,
		admin: `${pbUrl}/_/`,
		pids: { runner: process.pid, pocketbase: pb.pid, vite: vite.pid }
	};
	fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
	console.log(`\nApp:        ${appUrl}  (login: demo / demo12345)`);
	console.log(`PocketBase: ${state.admin}  (admin@sab.local / admin12345)\n`);
}
