// Produces the files in examples/ by following the steps of each skill against the mock server
// in this folder. The tool calls and the answers in those files are what the mock really
// returned; the user's lines and the captions are written here, for the sample.
//
//   node dev/run-examples.mjs          writes examples/*.md
//
// The test imports build() and checks that the files in examples/ are what this script makes.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createMockServer } = require('./mock-server.cjs');

export const CLOCK = '2026-12-01T09:00:00.000Z';
const ZONE = 'Europe/Istanbul';

const NOTICE = [
	'> **Sample, not live data.** This file was produced by `node dev/run-examples.mjs`, which follows the',
	'> steps of the skill against the mock server in `dev/mock-server.cjs`. The brands, the accounts, the post',
	'> ids, the links and every number are made up. No real Kreatix account was read or changed. The mock\'s',
	'> clock stands at 2026-12-01 09:00 UTC (12:00 in Istanbul).',
	'>',
	'> The tool calls and Kreatix\'s answers are the mock\'s output, copied by the script. The user\'s lines',
	'> and the captions were written for this sample.',
].join('\n');

// ---- small helpers ----

const fence = (lang, text) => '```' + lang + '\n' + text + '\n```';
const json = (value) => fence('json', JSON.stringify(value, null, 2));
const table = (head, rows) => [
	`| ${head.join(' | ')} |`,
	`|${head.map(() => '---').join('|')}|`,
	...rows.map((r) => `| ${r.map((c) => String(c).replace(/\n+/g, ' / ').replace(/\|/g, '\\|')).join(' | ')} |`),
].join('\n');
const num = (n) => Number(n).toLocaleString('en-US');
const chars = (s) => [...s].length;
const local = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const day = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${date}T00:00:00Z`));
const pct = (now, before) => (before > 0 ? `${now >= before ? '+' : ''}${(((now - before) / before) * 100).toFixed(1)}%` : 'no earlier value');
const PLATFORM = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', x: 'X', linkedin: 'LinkedIn', pinterest: 'Pinterest' };

// One MCP tools/call over HTTP, the way any client sends it.
function client(server) {
	return async function call(tool, args = {}) {
		const res = await fetch(server.url, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${server.keys.good}`,
				'Content-Type': 'application/json',
				Accept: 'application/json, text/event-stream',
				'MCP-Protocol-Version': '2025-06-18',
			},
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
		});
		const body = await res.json();
		if (res.status !== 200 || body.error) throw new Error(`${tool}: HTTP ${res.status} ${JSON.stringify(body.error || body)}`);
		const text = body.result.content[0].text;
		const cut = text.indexOf('\n\n{');
		return { tool, args, summary: cut === -1 ? text : text.slice(0, cut), data: body.result.structuredContent || null, isError: body.result.isError === true };
	};
}

const shown = (r) => [`**Call** \`${r.tool}\``, json(r.args), `**Kreatix answered:** ${r.summary}`].join('\n\n');
const channelNote = (c) => [c.can_post ? '' : 'shown only, cannot be posted to', c.needs_reconnect ? 'must be reconnected' : '', c.alarm ? `alarm: ${c.alarm.kind || 'yes'}` : '', c.access ? `access: ${c.access}` : ''].filter(Boolean).join('; ');
const channelsTable = (channels) => table(['id', 'Platform', 'Name', 'Can post', 'Note'], channels.map((c) => [c.id, PLATFORM[c.platform], c.name, c.can_post ? 'yes' : 'no', channelNote(c)]));

async function withMock(run) {
	const server = await createMockServer({ now: () => new Date(CLOCK) }).listen(0);
	try {
		return await run(client(server));
	} finally {
		await server.close();
	}
}

// ---- schedule-everywhere ----

async function scheduleEverywhere(call) {
	const LINK = 'https://www.youtube.com/watch?v=sample00061';
	const PAGE = 'https://example.com/linen-shirt';
	const AT = '2026-12-04T18:00:00+03:00';
	const LIMIT = { instagram: 2200, tiktok: 2200, facebook: 5000, x: 280, linkedin: 3000 };
	const CAPTION = {
		instagram: 'One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist. Which one is yours?\n\nThe shirt is on our site, link in bio.\n\n#linen #linenshirt #capsulewardrobe #slowfashion',
		tiktok: 'One linen shirt, three ways to wear it. Which one would you pick? #linen #linenshirt #outfitideas',
		facebook: `One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist.\n\nSee the shirt here: ${PAGE}`,
		x: `One linen shirt, three ways to wear it. Which one is yours? ${PAGE}`,
		linkedin: `We filmed one linen shirt worn three ways: open over a tee, tucked in, and tied at the waist. A short look at how one piece covers a week of outfits.\n\nThe shirt: ${PAGE}`,
	};
	const EXTRA = { tiktok: { tiktok_privacy: 'PUBLIC_TO_EVERYONE', tiktok_music_confirmed: true } };

	const list = await call('list_channels');
	const picked = list.data.channels.filter((c) => c.name.startsWith('Example Linen') && c.can_post && !c.access && c.platform !== 'youtube');
	const order = picked.map((c) => c.platform);
	for (const p of order) if (chars(CAPTION[p]) > LIMIT[p]) throw new Error(`${p} caption is over its limit`);

	const answers = [];
	let media = LINK;
	for (const c of picked) {
		const r = await call('schedule_post', { channel_ids: [c.id], media_url: media, caption: CAPTION[c.platform], publish_at: AT, ...(EXTRA[c.platform] || {}) });
		if (r.isError || r.data.scheduled.length !== 1 || r.data.failed.length) throw new Error(`unexpected answer: ${r.summary}`);
		answers.push(r);
		// The first answer names the stored video; the other calls use it.
		if (r.data.media_url) media = r.data.media_url;
	}
	const check = await call('list_posts', { status: 'upcoming', limit: 100 });
	const ids = answers.flatMap((r) => r.data.scheduled.map((s) => s.post_id));
	const mine = check.data.posts.filter((p) => ids.includes(p.id));

	return [
		'# Sample run: schedule-everywhere',
		NOTICE,
		'## The request',
		`> **User:** Here is our new video: ${LINK}. It shows one linen shirt worn three ways: open over a tee, tucked in, and tied at the waist. The goal is to bring people to the shirt page (${PAGE}) before the weekend. Put it on the Example Linen pages on Friday at 18:00 Istanbul time. Not on YouTube, it is there already.`,
		'The link is the user\'s own public YouTube video, which Kreatix accepts. The goal, the content of the video, the time and the time zone are all given, so there is nothing to ask in step 1.',
		'## Step 2: Read the accounts',
		shown(list),
		channelsTable(list.data.channels),
		`Picked: the Example Linen channels the user can post to, without YouTube: ${picked.map((c) => `${c.id} (${PLATFORM[c.platform]})`).join(', ')}.`,
		'## Step 3: One caption per platform',
		table(['Platform', 'Caption', 'Characters', 'Limit'], order.map((p) => [PLATFORM[p], CAPTION[p], chars(CAPTION[p]), num(LIMIT[p])])),
		'The counts were made by the script, not by eye. The Instagram caption has 4 hashtags and no @mention, inside 30 and 20.',
		'## Step 4: Choices only the user can make',
		'> **Agent:** One of the channels is TikTok. Who may see the post there: everyone, friends, followers, or only you? And do you agree to TikTok\'s Music Usage Confirmation (https://www.tiktok.com/legal/page/global/music-usage-confirmation/en)?',
		'> **User:** Everyone. Yes, I agree.',
		'## Step 5: The plan',
		table(['Channel', 'Platform', 'Time', 'Caption starts', 'Extra'], picked.map((c) => [c.id, PLATFORM[c.platform], `${local(AT)} (${AT})`, CAPTION[c.platform].split('\n')[0].slice(0, 60), c.platform === 'tiktok' ? 'public, music terms accepted by the user' : ''])),
		`> **Agent:** That makes ${picked.length} posts, one per channel. Shall I schedule them?`,
		'> **User:** Yes, schedule it.',
		'## Step 6: Schedule, one call per platform',
		...answers.map(shown),
		`The first answer returned the stored video as \`data.media_url\` (\`${answers[0].data.media_url}\`). The other calls used that link, so the video was imported once.`,
		'## Step 7: Read each answer',
		`Every call came back with one entry in \`data.scheduled\` and none in \`data.failed\`. A check with \`list_posts\` (status \`upcoming\`) finds ${mine.length} of the ${ids.length} new post ids among the ${check.data.total} waiting posts of the account:`,
		`**Kreatix answered:** ${check.summary}`,
		'## Step 8: Report to the user',
		table(['Channel', 'Platform', 'Post id', 'Goes out', 'Status'], mine.map((p) => [p.channel_id, PLATFORM[p.platform], p.id, local(p.scheduled_at), p.status === 'pending' ? 'scheduled' : p.status])),
		`> **Agent:** All ${mine.length} posts are scheduled for ${local(AT)} Istanbul time. They are in Kreatix under Calendar. I can move or cancel any of them while they wait.`,
	].join('\n\n') + '\n';
}

// ---- weekly-plan ----

async function weeklyPlan(call) {
	const TOPICS = [
		{ at: '2026-12-07T18:00:00+03:00', topic: 'How we wash linen so it lasts', caption: 'Cold water, mild soap, no dryer. How we wash linen so it lasts for years. #linen #laundrytips', link: 'https://www.youtube.com/shorts/sample00071' },
		{ at: '2026-12-08T18:00:00+03:00', topic: 'Ironing or not', caption: null, link: null },
		{ at: '2026-12-09T18:00:00+03:00', topic: 'Packing a linen shirt without creases', caption: 'Roll, do not fold. Packing a linen shirt so it comes out of the bag ready to wear. #linen #packingtips', link: 'https://www.youtube.com/shorts/sample00072' },
		{ at: '2026-12-10T18:00:00+03:00', topic: 'Linen in winter', caption: null, link: null },
		{ at: '2026-12-11T18:00:00+03:00', topic: 'One shirt, three outfits', caption: 'One linen shirt, three outfits for the week. Which one is yours? #linen #outfitideas', link: 'https://www.youtube.com/shorts/sample00073' },
	];

	const groups = await call('list_groups');
	const group = groups.data.groups.find((g) => g.name === 'Example Linen');
	const targets = group.channels.filter((c) => c.platform !== 'youtube');
	const upcoming = await call('list_posts', { status: 'upcoming', limit: 100 });
	const stats = await call('get_stats', { period: '30d' });
	const published = await call('list_posts', { status: 'published', limit: 100 });
	const taken = upcoming.data.posts.filter((p) => targets.some((c) => c.id === p.channel_id));
	const weekStart = new Date('2026-12-07T00:00:00+03:00').getTime();
	const weekEnd = new Date('2026-12-14T00:00:00+03:00').getTime();
	const takenInWeek = taken.filter((p) => { const t = new Date(p.scheduled_at).getTime(); return t >= weekStart && t < weekEnd; });

	const answers = [];
	for (const row of TOPICS.filter((t) => t.link)) {
		if (chars(row.caption) > 280) throw new Error('caption does not fit every platform');
		const r = await call('schedule_post', {
			channel_ids: targets.map((c) => c.id), media_url: row.link, caption: row.caption, publish_at: row.at,
			tiktok_privacy: 'PUBLIC_TO_EVERYONE', tiktok_music_confirmed: true,
		});
		if (r.isError) throw new Error(r.summary);
		answers.push({ row, r });
	}

	return [
		'# Sample run: weekly-plan',
		NOTICE,
		'## The request',
		'> **User:** Plan next week (Monday 7 December on, Istanbul time) for Example Linen, one short video a day from Monday to Friday. Topics: how we wash linen, ironing or not, packing a linen shirt, linen in winter, one shirt three outfits. Three of them are already public Shorts on our YouTube channel: washing (https://www.youtube.com/shorts/sample00071), packing (https://www.youtube.com/shorts/sample00072) and three outfits (https://www.youtube.com/shorts/sample00073). Post them on the other pages of the group. TikTok: public, and I agree to the Music Usage Confirmation.',
		'## Step 2: Read what is there',
		shown(groups),
		`The group "${group.name}" has ${group.channels.length} channels: ${group.channels.map((c) => `${c.id} (${PLATFORM[c.platform]})`).join(', ')}. The Shorts are on YouTube already, so the targets are ${targets.map((c) => `${c.id} (${PLATFORM[c.platform]})`).join(', ')}.`,
		shown(upcoming),
		takenInWeek.length
			? `Slots taken on these channels in that week: ${takenInWeek.map((p) => `${p.id} on ${p.channel_id} at ${local(p.scheduled_at)}`).join('; ')}.`
			: `On the target channels ${taken.length} post(s) are waiting (${taken.map((p) => `${p.id} on channel ${p.channel_id}, ${local(p.scheduled_at)}`).join('; ')}), none of them in the week of 7 December. No slot of the plan is taken.`,
		shown(stats),
		shown(published),
		'## Step 3: Days and times',
		`The user gave the days (Monday to Friday) but no hour. The account's history is too thin to read an hour from: \`list_posts\` shows ${published.data.posts.length} published post(s) in the last 30 days (${published.data.posts.map((p) => `${p.id}, ${local(p.published_at)}`).join('; ')}), and \`get_stats\` lists top posts without their posting times. So this is the plain spread: one fixed hour a day.`,
		`> **Agent:** I do not have enough history to tell which hour works for these pages: only ${published.data.posts.length} published posts in the last 30 days. I suggest 18:00 every day as a starting point, not as a measured result. Is that fine?`,
		'> **User:** 18:00 is fine.',
		'## Step 4: The plan',
		table(['Day and time', 'Topic', 'Caption', 'Characters', 'Channels', 'Video'], TOPICS.map((t) => [local(t.at), t.topic, t.caption || '(written when the video exists)', t.caption ? chars(t.caption) : '', t.link ? targets.map((c) => c.id).join(', ') : '', t.link || 'to make'])),
		'One caption per video, each inside 280 characters so it would also fit X. None has more than 3 hashtags.',
		'## Step 5: The user says yes',
		`> **Agent:** Three rows have a video and can be scheduled now: ${TOPICS.filter((t) => t.link).length} videos on ${targets.length} channels, ${TOPICS.filter((t) => t.link).length * targets.length} posts. Tuesday and Thursday wait for their videos; nothing is posted in their place. Shall I schedule the three?`,
		'> **User:** Yes.',
		'## Step 6: Schedule the rows that have a video',
		...answers.map(({ r }) => shown(r)),
		'## Step 7: Report to the user',
		table(['Day and time', 'Topic', 'Result', 'Post ids'], TOPICS.map((t) => {
			const hit = answers.find((a) => a.row === t);
			return [local(t.at), t.topic, hit ? `scheduled on ${hit.r.data.scheduled.length} channel(s)${hit.r.data.failed.length ? `, ${hit.r.data.failed.length} failed` : ''}` : 'waits for a video', hit ? hit.r.data.scheduled.map((s) => `${s.post_id} (${PLATFORM[s.platform]})`).join(', ') : ''];
		})),
		'> **Agent:** Monday, Wednesday and Friday are scheduled and are in Kreatix under Calendar. Send me the links for "Ironing or not" and "Linen in winter" when the videos are public and I will add them for Tuesday and Thursday. I can move or cancel any waiting post.',
	].join('\n\n') + '\n';
}

// ---- post-report ----

async function postReport(call) {
	const stats = await call('get_stats', { period: '7d' });
	const failed = await call('list_posts', { status: 'failed' });
	const list = await call('list_channels');
	const d = stats.data;
	const attention = [
		...failed.data.posts.map((p) => `Post ${p.id} on ${PLATFORM[p.platform]} @${p.channel} failed (${local(p.scheduled_at)}): ${p.error}`),
		...list.data.channels.filter((c) => c.can_post && c.needs_reconnect).map((c) => `${c.name} (${PLATFORM[c.platform]}, channel ${c.id}) must be reconnected before anything goes out there.`),
		...list.data.channels.filter((c) => c.alarm).map((c) => `${c.name} (${PLATFORM[c.platform]}, channel ${c.id}) has a page alarm: ${c.alarm.kind || 'see Kreatix'}.`),
	];
	const rows = ['views', 'likes', 'comments', 'follower_change'].map((k) => [
		{ views: 'Views', likes: 'Likes', comments: 'Comments', follower_change: 'Follower change' }[k],
		num(d.totals[k]),
		d.previous[k] == null ? 'not available' : num(d.previous[k]),
		d.previous[k] == null ? '' : pct(d.totals[k], d.previous[k]),
	]);
	const platforms = Object.entries(d.by_platform).sort((a, b) => b[1].views - a[1].views);
	const top = platforms[0];
	const share = ((top[1].views / d.totals.views) * 100).toFixed(1);

	const report = [
		`## Last 7 days (${day(d.window.start)} to ${day(d.window.end)}, numbers updated ${local(d.last_updated)} Istanbul time)`,
		table(['', 'This period', 'Period before', 'Change'], rows),
		`Followers now: ${num(d.totals.followers)}. Engagement rate: ${d.totals.engagement_rate_pct == null ? 'not available' : `${d.totals.engagement_rate_pct}%`}.`,
		'**By platform**',
		table(['Platform', 'Views', 'Likes', 'Posts'], platforms.map(([p, v]) => [PLATFORM[p], num(v.views), num(v.likes), v.posts])),
		'**Top channels**',
		table(['Channel', 'Platform', 'Views', 'Likes', 'Posts'], d.top_channels.slice(0, 5).map((c) => [c.name, PLATFORM[c.platform], num(c.views), num(c.likes), c.posts])),
		'**Top posts**',
		table(['Post', 'Channel', 'Views in the period', 'Link'], d.top_posts.slice(0, 3).map((p) => [p.caption, `${PLATFORM[p.platform]} @${p.channel}`, num(p.views_in_period), p.url])),
		'**Needs attention**',
		attention.length ? attention.map((a) => `- ${a}`).join('\n') : 'Nothing.',
		'Measured: Instagram, Facebook, TikTok, YouTube. Not measured: X, LinkedIn, Pinterest. Days are Istanbul calendar days.',
		`Observations: ${PLATFORM[top[0]]} brought ${num(top[1].views)} of the ${num(d.totals.views)} views (${share}%). The most viewed post had ${num(d.top_posts[0].views_in_period)} views in the period. These follow from the figures above; the numbers do not say why.`,
	].join('\n\n');

	return [
		'# Sample run: post-report',
		NOTICE,
		'## The request',
		'> **User:** How did our pages do in the last 7 days? Tell me if something needs fixing too.',
		'## Step 1: The period',
		'"The last 7 days" is the period `7d`.',
		'## Step 2: Get the numbers',
		shown(stats),
		'The data of this answer, as Kreatix returned it:',
		json(d),
		'The user also asked what needs fixing, so the two optional reads follow.',
		shown(failed),
		shown(list),
		'## Step 3: The report',
		'Every figure below is copied from the answers above, or is a difference or percentage computed from two of them by the script.',
		'---',
		report,
	].join('\n\n') + '\n';
}

export async function build() {
	return {
		'schedule-everywhere.md': await withMock(scheduleEverywhere),
		'weekly-plan.md': await withMock(weeklyPlan),
		'post-report.md': await withMock(postReport),
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const files = await build();
	for (const [name, text] of Object.entries(files)) {
		writeFileSync(new URL(`../examples/${name}`, import.meta.url), text);
		process.stdout.write(`examples/${name} written (${text.split('\n').length} lines)\n`);
	}
}
