import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from '../dev/run-examples.mjs';

const require = createRequire(import.meta.url);
const { TOOLS } = require('../dev/mock-server.cjs');

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const SKILLS = readdirSync(join(ROOT, 'skills')).filter((d) => statSync(join(ROOT, 'skills', d)).isDirectory()).sort();
const readme = read('README.md');

// The frontmatter these skills use: "key: value" lines and one nested map (metadata).
function parseSkill(text) {
	const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
	assert.ok(m, 'SKILL.md starts with YAML frontmatter between --- lines');
	const meta = {};
	let parent = null;
	for (const line of m[1].split('\n')) {
		const nested = /^ {2}([a-z-]+): (.*)$/.exec(line);
		const top = /^([a-z-]+):(?: (.*))?$/.exec(line);
		if (nested && parent) meta[parent][nested[1]] = nested[2].replace(/^"(.*)"$/, '$1');
		else if (top && top[2] === undefined) { parent = top[1]; meta[parent] = {}; }
		else if (top) { parent = null; meta[top[1]] = top[2]; }
		else assert.fail(`frontmatter line not understood: ${line}`);
	}
	return { meta, body: m[2] };
}

test('the repository has the three skills', () => {
	assert.deepEqual(SKILLS, ['post-report', 'schedule-everywhere', 'weekly-plan']);
});

for (const name of SKILLS) {
	const { meta, body } = parseSkill(read(`skills/${name}/SKILL.md`));

	test(`${name}: frontmatter follows the Agent Skills specification`, () => {
		for (const key of Object.keys(meta)) assert.ok(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'].includes(key), `${key} is a field of the specification`);
		assert.equal(meta.name, name, 'name is the folder name');
		assert.match(meta.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
		assert.ok(meta.name.length <= 64);
		assert.ok(meta.description.length >= 1 && meta.description.length <= 1024, `description has ${meta.description.length} characters`);
		assert.match(meta.description, /Use when /, 'the description says when to use the skill');
		assert.ok(!/[<>]/.test(meta.description));
		// The values are unquoted YAML: a colon followed by a space, or a space followed by #, would break them.
		for (const value of [meta.description, meta.compatibility]) assert.ok(!value.includes(': ') && !value.includes(' #'), 'safe as an unquoted YAML value');
		assert.equal(meta.license, 'MIT');
		assert.ok(meta.compatibility.length <= 500);
		for (const value of Object.values(meta.metadata)) assert.equal(typeof value, 'string');
		assert.ok(body.split('\n').length < 500, 'SKILL.md stays under 500 lines');
		assert.deepEqual(readdirSync(join(ROOT, 'skills', name)), ['SKILL.md']);
	});

	test(`${name}: says how to connect, by MCP or by the CLI, and where the key comes from`, () => {
		assert.match(body, /## Connect to Kreatix/);
		assert.ok(body.includes('https://api.kreatix.cc/mcp'));
		assert.ok(body.includes('Authorization: Bearer'));
		assert.ok(body.includes('npx github:abrahimceylan/kreatix-cli'));
		assert.ok(body.includes('KREATIX_API_KEY'));
		assert.ok(body.includes('https://kreatix.cc/settings/agent'));
		assert.ok(!/kx_live_[A-Za-z0-9_-]{32}/.test(body), 'no key in a skill');
	});

	test(`${name}: never invents numbers, and asks before it changes anything`, () => {
		assert.match(body, /Never invent|Nothing is estimated/);
		if (name !== 'post-report') {
			assert.match(body, /Schedule nothing until the user says yes/);
			assert.match(body, /Never choose TikTok privacy or confirm the music terms for the user/);
			assert.match(body, /Do not retry in a loop/);
		} else {
			assert.match(body, /changes nothing in the account/);
			assert.ok(!body.includes('schedule_post'));
		}
	});

	test(`${name}: every tool, field and value it names exists on the Kreatix server`, () => {
		const toolNames = TOOLS.map((t) => t.name);
		// Words in backticks that look like tool names.
		for (const m of body.matchAll(/`((?:list|schedule|reschedule|cancel|get)_[a-z_]+)`/g)) assert.ok(toolNames.includes(m[1]), `${m[1]} is a Kreatix tool`);
		// JSON blocks are tool arguments: each must fit exactly one tool's input schema.
		const blocks = [...body.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1]));
		assert.ok(blocks.length >= 1);
		for (const args of blocks) {
			const tool = TOOLS.find((t) => Object.keys(args).every((k) => k in t.inputSchema.properties) && (t.inputSchema.required || []).every((k) => k in args) && Object.keys(args).length);
			assert.ok(tool, `arguments ${JSON.stringify(args)} fit a tool`);
			for (const [key, value] of Object.entries(args)) {
				const schema = tool.inputSchema.properties[key];
				if (schema.enum) assert.ok(schema.enum.includes(value), `${key}: ${value}`);
				if (schema.maxLength) assert.ok(value.length <= schema.maxLength);
			}
		}
		// Values written out in the text.
		const schedule = TOOLS.find((t) => t.name === 'schedule_post').inputSchema.properties;
		for (const m of body.matchAll(/`((?:PUBLIC|MUTUAL|FOLLOWER|SELF)_[A-Z_]+)`/g)) assert.ok(schedule.tiktok_privacy.enum.includes(m[1]), m[1]);
		for (const m of body.matchAll(/`([a-z]+_[a-z_]+)`/g)) {
			const known = toolNames.includes(m[1]) || TOOLS.some((t) => m[1] in t.inputSchema.properties)
				|| ['can_post', 'needs_reconnect', 'post_id', 'media_url', 'thumbnail_url', 'duplicate_on_page', 'top_posts', 'top_channels', 'by_platform', 'follower_change', 'engagement_rate_pct', 'views_in_period', 'likes_in_period', 'last_updated', 'mcp__kreatix__'].includes(m[1]);
			assert.ok(known, `\`${m[1]}\` is a tool, a tool field or a field of an answer`);
		}
		const periods = TOOLS.find((t) => t.name === 'get_stats').inputSchema.properties.period.enum;
		if (name === 'post-report') for (const p of periods) assert.ok(body.includes(`\`${p}\``), `period ${p}`);
	});
}

test('schedule-everywhere: the caption limits are the ones the server states', () => {
	const { body } = parseSkill(read('skills/schedule-everywhere/SKILL.md'));
	const schedule = TOOLS.find((t) => t.name === 'schedule_post').inputSchema.properties;
	assert.match(schedule.caption.description, /at most 30 hashtags and 20 @mentions; X shows the first 280 characters/);
	assert.equal(schedule.caption.maxLength, 5000);
	assert.equal(schedule.youtube_title.maxLength, 100);
	assert.equal(schedule.channel_ids.maxItems, 50);
	assert.match(body, /\| Instagram \| 2,200 characters, at most 30 hashtags and 20 @mentions \|/);
	assert.match(body, /\| X \| 280 characters \|/);
	assert.match(body, /\| YouTube \| Title up to 100 characters/);
	assert.match(body, /\| Facebook \| 5,000 characters/);
	assert.match(body, /up to 100 posts an hour and up to 50 channels in one call/);
	for (const platform of ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'X', 'LinkedIn', 'Pinterest']) assert.match(body, new RegExp(`\\n\\| ${platform} \\| `), `a limit row for ${platform}`);
});

test('the examples are what the skill steps return from the mock server', async () => {
	const fresh = await build();
	assert.deepEqual(readdirSync(join(ROOT, 'examples')).sort(), Object.keys(fresh).sort());
	for (const [file, text] of Object.entries(fresh)) {
		assert.equal(read(`examples/${file}`), text, `examples/${file} is up to date (npm run examples)`);
		assert.match(text, /^# Sample run: /);
		assert.match(text, /\*\*Sample, not live data\.\*\*/);
		assert.match(text, /made up/);
		assert.match(text, /No real Kreatix account was read or changed/);
	}
	for (const name of SKILLS) assert.ok(fresh[`${name}.md`], `a sample run for ${name}`);
});

test('the README covers what, install, connect and the three skills', () => {
	assert.match(readme, /npx skills add abrahimceylan\/kreatix-skills/);
	assert.match(readme, /## Connect to Kreatix/);
	assert.ok(readme.includes('https://api.kreatix.cc/mcp'));
	assert.ok(readme.includes('npx github:abrahimceylan/kreatix-cli'));
	assert.ok(readme.includes('https://kreatix.cc/settings/agent'));
	for (const name of SKILLS) {
		assert.ok(readme.includes(`### ${name}`), `README section for ${name}`);
		assert.ok(readme.includes(`(skills/${name}/SKILL.md)`));
		assert.ok(readme.includes(`(examples/${name}.md)`));
	}
	assert.match(read('LICENSE'), /^MIT License\n\nCopyright \(c\) 2026 Kreatix\n/);
	const pkg = JSON.parse(read('package.json'));
	assert.equal(pkg.private, true, 'this repository is not an npm package');
	assert.equal(pkg.dependencies, undefined);
	assert.equal(pkg.devDependencies, undefined);
	assert.ok(existsSync(join(ROOT, 'dev/mock-server.cjs')));
});

// Built from code points so this file holds none of the characters it looks for.
const chars = (...codes) => String.fromCodePoint(...codes);
const LONG_DASH = new RegExp(`[${chars(0x2012)}-${chars(0x2015)}${chars(0x2212)}]`);
const PRICE = new RegExp(`[$${chars(0x20ac)}${chars(0x20ba)}${chars(0xa3)}]\\s?\\d|\\d\\s?(USD|TL|EUR)\\b`);
const HYPE = /\b(best|cheapest|cheaper|fastest|amazing|powerful|seamless|effortless|free trial|trial)\b/i;

function files(dir, out = []) {
	for (const name of readdirSync(dir)) {
		if (name === 'node_modules' || name === '.git') continue;
		const p = join(dir, name);
		if (statSync(p).isDirectory()) files(p, out);
		else out.push(p);
	}
	return out;
}

test('house style: no long dashes, no emoji, no exclamation marks, no hype, no prices', () => {
	for (const file of files(ROOT)) {
		const text = readFileSync(file, 'utf8');
		assert.ok(!LONG_DASH.test(text), `long dash in ${file}`);
		assert.ok(!/\p{Extended_Pictographic}/u.test(text), `emoji in ${file}`);
		if (!file.endsWith('.md')) continue;
		assert.ok(!text.includes('!'), `exclamation mark in ${file}`);
		assert.ok(!HYPE.test(text), `hype or trial terms in ${file}`);
		assert.ok(!PRICE.test(text), `price in ${file}`);
	}
});
