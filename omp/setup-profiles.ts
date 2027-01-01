// Sets up two omp profiles from the upstream cubbit/harness submodule plus ./personal.
//   cubbit: upstream's own installer, untouched, then the personal plugins on top.
//   o:      personal config and models (./personal/profiles/o), upstream's plugin catalog, then the personal plugins.
// Both get the personal MCP approvals (./personal/mcp-approvals.yml).
// Runs on the Bun embedded in omp: BUN_BE_BUN=1 omp setup-profiles.ts [--force]
import { YAML } from "bun";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const here = import.meta.dir;
const upstream = join(here, "cubbit-harness");
const personal = join(here, "personal");
const force = process.argv.includes("--force");
const machineAt = process.argv.indexOf("--machine");
const machine = machineAt >= 0 ? process.argv[machineAt + 1] : undefined;

const env = { ...process.env };
delete env.BUN_BE_BUN; // children must be the real omp
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

interface Catalog {
	name: string;
	plugins: { name: string; version: string }[];
}
const upstreamCatalog = readJson<Catalog>(join(upstream, ".omp-plugin/marketplace.json"));
const personalCatalog = readJson<Catalog>(join(personal, ".omp-plugin/marketplace.json"));
const extraMarketplaces = readJson<{ marketplaces: string[] }>(join(upstream, "harness.json")).marketplaces;

function output(cmd: string[], inherit = false): { out: string; code: number } {
	const r = Bun.spawnSync(cmd, { env, ...(inherit ? { stdio: ["inherit", "inherit", "inherit"] as const } : { stdout: "pipe", stderr: "pipe" }) });
	return { out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim(), code: r.exitCode };
}
function run(cmd: string[]): string {
	const { out, code } = output(cmd);
	if (code !== 0) throw new Error(`${cmd.join(" ")} exited ${code}\n${out}`);
	return out;
}

function registerMarketplace(omp: string[], source: string, name: string): void {
	const added = output([...omp, "plugin", "marketplace", "add", source]).out;
	if (added.includes("Added marketplace")) console.log(`added marketplace ${source}`);
	else if (!added.includes("already exists")) throw new Error(added);
	else if (name) run([...omp, "plugin", "marketplace", "update", name]); // refresh a local checkout that moved
}

function installPlugins(omp: string[], catalog: Catalog, names?: string[]): void {
	const list = JSON.parse(run([...omp, "plugin", "list", "--json"])) as { marketplace: { id: string; entries: { version: string }[] }[] };
	const installed = new Map(list.marketplace.map((p) => [p.id, p.entries[0].version]));
	for (const plugin of catalog.plugins.filter((p) => !names || names.includes(p.name))) {
		const id = `${plugin.name}@${catalog.name}`;
		const have = installed.get(id);
		if (have === plugin.version) {
			console.log(`ok ${id} ${have}`);
			continue;
		}
		const { out } = output([...omp, "plugin", "install", "--force", id]);
		if (!out.includes("Installed")) throw new Error(out);
		console.log(have ? `upgraded ${id} ${have} -> ${plugin.version}` : `installed ${id} ${plugin.version}`);
	}
}

// Honcho second brain, for every profile (personal/honcho, never part of the upstream harness):
//   mcp.json:  copied once (omp may rewrite it). Its OAuth login lives in the profile's agent.db: run the profile, then /mcp, once.
//   index.ts:  the recorder extension, kept in sync with the repo copy. It names its agent peer after the profile directory.
//              Not where `brain` (frapposelli/infra) is installed, which replaces it: both would store everything twice.
//              Delete it here once every machine has brain.
//   statusline.yml: appended to the profile's config.yml unless it already has a statusLine, so the extension's status glyph
//              shows inside the status bar (the `status` segment) rather than in a footer row.
function seedHoncho(agentDir: string): void {
	mkdirSync(agentDir, { recursive: true });
	const mcp = join(agentDir, "mcp.json");
	if (!existsSync(mcp)) {
		copyFileSync(join(personal, "honcho/mcp.json"), mcp);
		console.log(`wrote ${mcp}`);
	}
	if (!existsSync(join(agentDir, "extensions/brain.ts"))) {
		const src = join(personal, "honcho/index.ts");
		const dst = join(agentDir, "extensions/honcho-memory/index.ts");
		mkdirSync(dirname(dst), { recursive: true });
		if (!existsSync(dst) || readFileSync(dst, "utf8") !== readFileSync(src, "utf8")) {
			copyFileSync(src, dst);
			console.log(`wrote ${dst}`);
		}
	}
	const config = join(agentDir, "config.yml");
	if (existsSync(config)) {
		const text = readFileSync(config, "utf8");
		if (!/^statusLine:/m.test(text)) {
			appendFileSync(config, `${text === "" || text.endsWith("\n") ? "" : "\n"}\n${readFileSync(join(personal, "honcho/statusline.yml"), "utf8")}`);
			console.log(`added statusLine to ${config}`);
		}
	}
}

type ApprovalConfig = { tools?: { approval?: Record<string, string> } } | null;

// The personal MCP servers' tools run without a prompt (personal/mcp-approvals.yml): merged into tools.approval of the
// profile's config.yml. A tool already listed keeps its policy. Missing entries go in as text, so the file's comments
// survive; the result is parsed back before it is written.
function seedApprovals(agentDir: string): void {
	const config = join(agentDir, "config.yml");
	if (!existsSync(config)) return;
	const wanted = (YAML.parse(readFileSync(join(personal, "mcp-approvals.yml"), "utf8")) as ApprovalConfig)?.tools?.approval ?? {};
	const text = readFileSync(config, "utf8");
	const have = (YAML.parse(text) as ApprovalConfig)?.tools?.approval ?? {};
	const missing = Object.keys(wanted).filter((tool) => !Object.hasOwn(have, tool));
	if (missing.length === 0) return;
	const entries = missing.map((tool) => `    ${tool}: ${wanted[tool]}`);
	const lines = text.split("\n");
	const tools = lines.findIndex((line) => /^tools:\s*(#.*)?$/.test(line));
	let next: string;
	if (tools < 0) {
		next = `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}tools:\n  approval:\n${entries.join("\n")}\n`;
	} else {
		// The tools block ends at the next top-level key; comment and blank lines do not end it.
		let end = lines.findIndex((line, i) => i > tools && /^[^\s#]/.test(line));
		if (end < 0) end = lines.length;
		const approval = lines.findIndex((line, i) => i > tools && i < end && /^ {2}approval:\s*(#.*)?$/.test(line));
		if (approval >= 0) lines.splice(approval + 1, 0, ...entries);
		else lines.splice(tools + 1, 0, "  approval:", ...entries);
		next = lines.join("\n");
	}
	let merged: Record<string, string> = {};
	try {
		merged = (YAML.parse(next) as ApprovalConfig)?.tools?.approval ?? {};
	} catch {
		// Checked below.
	}
	const complete = Object.keys(wanted).every((tool) => Object.hasOwn(merged, tool)) && Object.entries(have).every(([tool, policy]) => merged[tool] === policy);
	if (!complete) throw new Error(`could not add the MCP approvals to ${config}: copy tools.approval from personal/mcp-approvals.yml by hand`);
	writeFileSync(config, next);
	console.log(`added ${missing.length} MCP approvals to ${config}`);
}

// Machine-local files, only with --machine <name>: machines/<name>/<file>.example is copied once to <file> in the profile
// (edit the copy; it is never overwritten). cubbit's models.yml belongs to the harness and is replaced on every install, so
// profiles that don't own it get AGENTS.md only.
function seedMachine(agentDir: string, harnessOwnsModels: boolean): void {
	if (!machine) return;
	const dir = join(here, "machines", machine);
	if (!existsSync(dir)) throw new Error(`no such machine: ${dir}`);
	for (const name of ["AGENTS.md", ...(harnessOwnsModels ? [] : ["models.yml"])]) {
		const src = join(dir, `${name}.example`);
		const dst = join(agentDir, name);
		if (!existsSync(src) || existsSync(dst)) continue;
		copyFileSync(src, dst);
		console.log(`seeded ${dst} from ${machine}/${name}.example: edit it for this machine`);
	}
}

// cubbit: upstream installer as shipped (prompts for the Mimir key on a terminal).
console.log("== cubbit");
if (output([join(upstream, "bin/cubbit-harness"), "install", ...(force ? ["--force"] : [])], true).code !== 0) throw new Error("cubbit-harness install failed");
const cubbitDir = join(homedir(), ".omp", "profiles", "cubbit", "agent");
seedHoncho(cubbitDir);
seedApprovals(cubbitDir);
seedMachine(cubbitDir, true);
const cubbit = ["omp", "--profile", "cubbit"];
registerMarketplace(cubbit, personal, personalCatalog.name);
installPlugins(cubbit, personalCatalog);

// o: seeded config and models (copied once; --force replaces), same plugins as upstream, plus the personal ones.
// A machine that brings its own models.yml.example (--machine) gets that instead of the personal models.yml.
console.log("\n== o");
const agentDir = join(homedir(), ".omp", "profiles", "o", "agent");
mkdirSync(agentDir, { recursive: true });
const machineModels = machine !== undefined && existsSync(join(here, "machines", machine, "models.yml.example"));
for (const name of ["config.yml", "autorouter.json", ...(machineModels ? [] : ["models.yml"])]) {
	const src = join(personal, "profiles/o", name);
	const dst = join(agentDir, name);
	if (existsSync(dst) && !force) continue;
	if (existsSync(dst)) copyFileSync(dst, `${dst}.${new Date().toISOString().replace(/[:.]/g, "-")}.bak`);
	copyFileSync(src, dst);
	console.log(`wrote ${dst}`);
}
seedHoncho(agentDir);
seedApprovals(agentDir);
seedMachine(agentDir, false);
const o = ["omp", "--profile", "o"];
registerMarketplace(o, upstream, upstreamCatalog.name);
for (const extra of extraMarketplaces) registerMarketplace(o, extra, "");
registerMarketplace(o, personal, personalCatalog.name);
installPlugins(o, upstreamCatalog);
installPlugins(o, personalCatalog);
