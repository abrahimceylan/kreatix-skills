// A local stand-in for the Kreatix MCP server (https://api.kreatix.cc/mcp), for tests and for the
// sample runs in this repository. It speaks the same JSON-RPC 2.0 over HTTP, checks the key the
// same way, and answers the seven tools with the same result shapes, summaries and refusals as the
// hosted server. All accounts, posts and numbers in it are made up ("Example Linen", "Example
// Coffee"). No request ever leaves this machine.
//
// Not modelled: OAuth sign-in, the 2026-07-28 stateless protocol era (the mock speaks the
// 2025-11-25 and older eras, which the hosted server also speaks), the per-minute request limits
// (one test key always answers 429 instead), plan limits, approvals and the rule that X takes the
// same post on one X account only.
"use strict";

const http = require("node:http");

const KEY_RE = /^kx_live_[A-Za-z0-9_-]{32}$/;
const KEYS = {
  // An account with pages, groups, posts and numbers.
  good: "kx_live_mockmockmockmockmockmockmockmock",
  // An account that has not connected any page yet.
  empty: "kx_live_emptyemptyemptyemptyemptyemptyem",
  // A key over its per-minute limit: every call answers 429.
  limited: "kx_live_limitlimitlimitlimitlimitlimitli",
  // Key shaped, but not a key the server knows: 401.
  revoked: "kx_live_revokedrevokedrevokedrevokedrevo",
};

const LEGACY_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MODERN_VERSIONS = ["2026-07-28"];
const SERVER_INFO = { name: "kreatix", title: "Kreatix", version: "1.0.2", websiteUrl: "https://kreatix.cc" };

const PLATFORMS = ["instagram", "tiktok", "youtube", "facebook", "x", "linkedin", "pinterest"];
const PLATFORM_NAME = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", x: "X", linkedin: "LinkedIn", pinterest: "Pinterest", bluesky: "Bluesky", threads: "Threads" };
const TEXT_CAPABLE = new Set(["x", "linkedin", "facebook", "bluesky", "threads"]);
const TIKTOK_PRIVACY = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"];
const IMPORT_HOSTS = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|fb\.watch)$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|heic|avif)$/i;
const MAX_TARGETS = 50;
const IG_MAX_TAGS = 30;
const IG_MAX_MENTIONS = 20;
const PAGES_URL = "https://kreatix.cc/pages";
const MEDIA_BASE = "https://api.kreatix.cc/r2/";
const PERIOD_DAYS = { today: 1, yesterday: -1, "7d": 7, "30d": 30, "90d": 90 };
const NOT_FROM_CHAT = "Pages can't be connected from this chat; call list_channels again once they are.";
const FIRST_STEP = `The user connects pages at ${PAGES_URL}. ${NOT_FROM_CHAT}`;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WHEN = '"now", or an ISO 8601 time with a UTC offset, e.g. 2026-11-03T18:00:00+03:00.';

// Names, parameters and limits as the hosted server lists them in tools/list.
const TOOLS = [
  {
    name: "list_channels",
    title: "List channels",
    description: "List every social account the user connected to Kreatix: id, platform, name, followers, groups.",
    inputSchema: {
      type: "object",
      properties: { platform: { type: "string", enum: PLATFORMS, description: "Only this platform." } },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "list_groups",
    title: "List groups",
    description: "List the user's page groups with their connected channels and the disconnected ones a post skips.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: READ_ONLY,
  },
  {
    name: "schedule_post",
    title: "Schedule a post",
    description: "Schedule a post for later, or publish it now, on one social account or many at once.",
    inputSchema: {
      type: "object",
      properties: {
        caption: { type: "string", maxLength: 5000, description: "The post text. Instagram takes at most 30 hashtags and 20 @mentions; X shows the first 280 characters, Bluesky the first 300, Threads the first 500." },
        media_url: { type: "string", maxLength: 1000, description: "One video: a Kreatix media link, or a link to the user's own public YouTube, TikTok, Instagram or Facebook post. Leave out for a text post." },
        cover_url: { type: "string", maxLength: 1000, description: "Cover picture stored in Kreatix (for example a thumbnail_url from list_posts). Needed for Pinterest videos." },
        channel_ids: { type: "array", items: { type: "integer" }, minItems: 1, maxItems: MAX_TARGETS, description: "Channel ids from list_channels." },
        group_id: { type: "integer", description: "A group id from list_groups: posts to all its connected channels." },
        publish_at: { type: "string", description: WHEN },
        tiktok_privacy: { type: "string", enum: TIKTOK_PRIVACY, description: "Who sees the TikTok post, as the user chooses it. There is no default." },
        tiktok_music_confirmed: { type: "boolean", description: "true once the user agrees to TikTok's Music Usage Confirmation." },
        youtube_title: { type: "string", maxLength: 100, description: "YouTube title. Without it the title is made from the caption." },
        youtube_privacy: { type: "string", enum: ["public", "unlisted", "private"], description: "YouTube visibility (default public)." },
        allow_duplicate: { type: "boolean", description: "true only after schedule_post said a channel already has this post (or has it on its way) and the user still wants it posted there again. Leave out otherwise." },
      },
      required: ["publish_at"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "list_posts",
    title: "List posts",
    description: "List the user's posts across all connected accounts with their status.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["upcoming", "recent", "published", "failed"], description: "Default upcoming." },
        channel_id: { type: "integer", description: "Only this channel." },
        limit: { type: "integer", minimum: 1, maximum: 100, description: "Default 20." },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "reschedule_post",
    title: "Reschedule a post",
    description: "Move one scheduled post that is still waiting to another time, or to now.",
    inputSchema: {
      type: "object",
      properties: {
        post_id: { type: "integer", minimum: 1, description: "A post id from list_posts (or from schedule_post's answer)." },
        publish_at: { type: "string", description: WHEN },
      },
      required: ["post_id", "publish_at"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  },
  {
    name: "cancel_post",
    title: "Cancel a post",
    description: "Cancel a post that is still waiting: it is deleted from Kreatix and never goes out.",
    inputSchema: {
      type: "object",
      properties: { post_id: { type: "integer", minimum: 1, description: "A post id from list_posts (or from schedule_post's answer)." } },
      required: ["post_id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_stats",
    title: "Get stats",
    description: "Get views, likes, comments, followers, follower change and engagement rate across all connected accounts for a period.",
    inputSchema: {
      type: "object",
      properties: { period: { type: "string", enum: Object.keys(PERIOD_DAYS), description: "Default 7d." } },
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
].map((t) => ({ ...t, annotations: { title: t.title, ...t.annotations } }));

// ---- made-up account ----
function seedAccounts() {
  return [
    { id: 101, platform: "instagram", display_name: "Example Linen", username: "example_linen", followers: 18420 },
    { id: 102, platform: "tiktok", display_name: "Example Linen", username: "example_linen", followers: 42310 },
    { id: 103, platform: "youtube", display_name: "Example Linen", username: "examplelinen", followers: 6120 },
    { id: 104, platform: "facebook", display_name: "Example Linen", username: null, followers: 9034 },
    { id: 105, platform: "x", display_name: "Example Linen", username: "example_linen", followers: 2210 },
    { id: 106, platform: "linkedin", display_name: "Example Linen Studio", username: null, followers: 1480 },
    { id: 201, platform: "instagram", display_name: "Example Coffee", username: "example_coffee", followers: 7310, needs_reauth: true },
    {
      id: 202, platform: "tiktok", display_name: "Example Coffee", username: "example_coffee", followers: 15890,
      health: { kind: "dropped", streak: 5, floor: 500, baseline: 4200, recent: [310, 280, 190, 240, 120], since: "2026-11-24T00:00:00.000Z" },
    },
    { id: 301, platform: "instagram", display_name: "Example Partner", username: "example_partner", followers: 55200, readonly: true, via_campaign_title: "Example campaign" },
  ];
}
function seedGroups() {
  return [
    { id: 11, name: "Example Linen", account_ids: [101, 102, 103, 104], gone: [] },
    { id: 12, name: "Example Coffee", account_ids: [201, 202], gone: [{ id: 203, platform: "youtube", display_name: "Example Coffee", username: null }] },
  ];
}
function seedPosts(now) {
  const t = (hours) => new Date(now.getTime() + hours * 3600000).toISOString();
  const video = (n) => `${MEDIA_BASE}videos/sample-${n}.mp4`;
  const thumb = (n) => `${MEDIA_BASE}thumbnails/sample-${n}.jpg`;
  return [
    { id: 9001, account_id: 101, status: "pending", scheduled_at: t(24), caption: "Three ways to wear one linen shirt.", media_type: "video", media_url: video("linen-01"), thumbnail_url: thumb("linen-01") },
    { id: 9002, account_id: 102, status: "pending", scheduled_at: t(24), caption: "Three ways to wear one linen shirt.", media_type: "video", media_url: video("linen-01"), thumbnail_url: thumb("linen-01") },
    { id: 9003, account_id: 105, status: "pending", scheduled_at: t(48), caption: "New colours land on Friday.", media_type: "text", media_url: null, thumbnail_url: null },
    { id: 9004, account_id: 103, status: "published", scheduled_at: t(-48), published_at: t(-48), caption: "How we wash linen so it lasts.", media_type: "video", media_url: video("linen-00"), thumbnail_url: thumb("linen-00"), post_url: "https://www.youtube.com/watch?v=sample00001" },
    { id: 9005, account_id: 101, status: "published", scheduled_at: t(-72), published_at: t(-72), caption: "How we wash linen so it lasts.", media_type: "video", media_url: video("linen-00"), thumbnail_url: thumb("linen-00"), post_url: null },
    { id: 9006, account_id: 201, status: "failed", scheduled_at: t(-24), caption: "Slow pour, start to finish.", media_type: "video", media_url: video("coffee-01"), thumbnail_url: thumb("coffee-01"), error: `The page's login expired. Reconnect it at ${PAGES_URL}.` },
    { id: 9007, account_id: 104, status: "processing", scheduled_at: t(-0.02), caption: "How we wash linen so it lasts.", media_type: "video", media_url: video("linen-00"), thumbnail_url: thumb("linen-00") },
  ];
}
// Numbers for the last 7 days; the other periods are scaled from them.
const WEEK = {
  followers: 100864,
  follower_change: 412,
  views: 186300,
  likes: 9210,
  comments: 640,
  engagement_rate_pct: 5.29,
  previous: { views: 151900, likes: 7480, comments: 512, follower_change: 298 },
  by_platform: { tiktok: { views: 121400, likes: 6630, posts: 9 }, instagram: { views: 41800, likes: 1920, posts: 8 }, youtube: { views: 15600, likes: 470, posts: 4 }, facebook: { views: 7500, likes: 190, posts: 4 } },
  by_channel: { 102: { views: 104900, likes: 5980, posts: 5 }, 101: { views: 38200, likes: 1810, posts: 5 }, 202: { views: 16500, likes: 650, posts: 4 }, 103: { views: 15600, likes: 470, posts: 4 }, 104: { views: 7500, likes: 190, posts: 4 }, 201: { views: 3600, likes: 110, posts: 3 } },
  top_posts: [
    { account_id: 102, caption: "Three ways to wear one linen shirt.", permalink: "https://www.tiktok.com/@example_linen/video/7000000000000000001", period_views: 61200, period_likes: 3710 },
    { account_id: 102, caption: "How we wash linen so it lasts.", permalink: "https://www.tiktok.com/@example_linen/video/7000000000000000002", period_views: 28400, period_likes: 1490 },
    { account_id: 101, caption: "Three ways to wear one linen shirt.", permalink: "https://www.instagram.com/reel/SAMPLE00001/", period_views: 19900, period_likes: 980 },
    { account_id: 103, caption: "How we wash linen so it lasts.", permalink: "https://www.youtube.com/watch?v=sample00001", period_views: 9800, period_likes: 310 },
    { account_id: 202, caption: "Slow pour, start to finish.", permalink: "https://www.tiktok.com/@example_coffee/video/7000000000000000003", period_views: 8700, period_likes: 350 },
  ],
};
const PERIOD_FACTOR = { today: 0.12, yesterday: 0.15, "7d": 1, "30d": 4.1, "90d": 11.8 };

// ---- helpers, as the hosted server words things ----
const countTags = (s) => (String(s || "").match(/(^|[^\p{L}\p{N}_&#/])#[\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu) || []).length;
const countMentions = (s) => (String(s || "").match(/(^|[^\p{L}\p{N}_@.])@[\p{L}\p{N}_][\p{L}\p{N}_.]*/gu) || []).length;
const clip = (s, n) => {
  const a = Array.from(String(s || "").replace(/\s+/g, " ").trim());
  return a.length > n ? a.slice(0, n - 1).join("") + "\u2026" : a.join("");
};
const iso = (d) => (d ? new Date(d).toISOString() : null);
const isoSecond = (d) => new Date(Math.ceil(new Date(d).getTime() / 1000) * 1000).toISOString().replace(".000Z", "Z");
const channelName = (a) => a.display_name || a.username || `${PLATFORM_NAME[a.platform] || a.platform} ${a.id}`;
const failWith = (text) => ({ data: null, summary: text, isError: true });

function validateArgs(schema, args) {
  const problems = [];
  const props = schema.properties || {};
  for (const key of schema.required || []) {
    if (args[key] === undefined || args[key] === null) problems.push(`${key} is required`);
  }
  const typeOk = (s, v) => {
    const t = s.type;
    if (!t) return true;
    if (t === "integer") return Number.isInteger(v);
    if (t === "number") return typeof v === "number" && Number.isFinite(v);
    if (t === "array") return Array.isArray(v);
    if (t === "object") return !!v && typeof v === "object" && !Array.isArray(v);
    return typeof v === t;
  };
  const check = (key, s, v) => {
    if (!typeOk(s, v)) return problems.push(`${key} must be ${s.type}`);
    if (s.enum && !s.enum.includes(v)) return problems.push(`${key} must be one of: ${s.enum.join(", ")}`);
    if (typeof v === "string") {
      if (s.minLength != null && v.length < s.minLength) problems.push(`${key} is too short`);
      if (s.maxLength != null && v.length > s.maxLength) problems.push(`${key} is longer than ${s.maxLength} characters`);
    }
    if (typeof v === "number") {
      if (s.minimum != null && v < s.minimum) problems.push(`${key} must be at least ${s.minimum}`);
      if (s.maximum != null && v > s.maximum) problems.push(`${key} must be at most ${s.maximum}`);
    }
    if (Array.isArray(v)) {
      if (s.minItems != null && v.length < s.minItems) problems.push(`${key} needs at least ${s.minItems} item(s)`);
      if (s.maxItems != null && v.length > s.maxItems) problems.push(`${key} takes at most ${s.maxItems} items`);
      if (s.items) v.forEach((item, i) => check(`${key}[${i}]`, s.items, item));
    }
    return null;
  };
  for (const [key, s] of Object.entries(props)) {
    if (args[key] === undefined || args[key] === null) continue;
    check(key, s, args[key]);
  }
  return problems;
}

function parseWhen(value, now) {
  if (value === "now") return { at: now };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    return { error: 'publish_at must be "now" or an ISO 8601 time with a UTC offset, e.g. 2026-11-03T18:00:00+03:00.' };
  }
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return { error: "publish_at is not a valid time." };
  if (at.getTime() < now.getTime() - 30000) return { error: `publish_at is in the past (now is ${now.toISOString()}). Pick a future time or "now".` };
  return { at };
}

// ---- the tools over one account's state ----
function createAccount({ empty, now, perHour }) {
  const accounts = empty ? [] : seedAccounts();
  const groups = empty ? [] : seedGroups();
  const posts = empty ? [] : seedPosts(now());
  // Where each stored video came from, so the same link twice is seen as the same post.
  const sources = new Map();
  const taken = []; // { at, n }: the posts this key scheduled in the last hour
  let nextPostId = 9100;
  let nextImport = 1;
  const byId = () => new Map(accounts.map((a) => [a.id, a]));
  const withAccount = (p) => {
    const a = byId().get(p.account_id) || {};
    return { ...p, platform: a.platform, username: a.username || null };
  };

  function listChannels(args) {
    const groupsOf = (id) => groups.filter((g) => g.account_ids.includes(id)).map((g) => ({ id: g.id, name: g.name }));
    const channels = accounts
      .filter((a) => !args.platform || a.platform === args.platform)
      .map((a) => ({
        id: a.id,
        platform: a.platform,
        name: channelName(a),
        username: a.username || null,
        followers: a.followers != null ? Number(a.followers) : null,
        groups: groupsOf(a.id),
        can_post: !a.readonly,
        needs_reconnect: !!a.needs_reauth,
        alarm: a.health || null,
        access: a.access ? a.access.state : null,
        ...(a.readonly ? { via_campaign: a.via_campaign_title || null } : {}),
      }));
    const own = channels.filter((c) => c.can_post).length;
    const alarms = channels.filter((c) => c.alarm).length;
    const shut = channels.filter((c) => c.access).length;
    const stale = channels.filter((c) => c.can_post && c.needs_reconnect && !c.access).length;
    let summary;
    if (channels.length) {
      summary = `${channels.length} channel(s), ${own} the user can post to.`
        + (alarms ? ` ${alarms} with a page alarm.` : "")
        + (shut ? ` ${shut} locked or closed by the platform.` : "")
        + (stale ? ` ${stale} must be reconnected at ${PAGES_URL} before anything goes out there.` : "");
    } else if (accounts.length) {
      summary = `No ${PLATFORM_NAME[args.platform] || args.platform} channel connected; ${accounts.length} channel(s) on other platforms (list_channels without platform shows them). The user connects one at ${PAGES_URL}.`;
    } else {
      summary = `No pages connected yet. ${FIRST_STEP}`;
    }
    return { data: { channels }, summary };
  }

  function listGroups() {
    const all = byId();
    const out = groups.map((g) => ({
      id: g.id,
      name: g.name,
      channels: g.account_ids.filter((id) => all.has(id)).map((id) => ({ id, platform: all.get(id).platform, name: channelName(all.get(id)) })),
      disconnected: (g.gone || []).map((x) => ({ id: Number(x.id), platform: x.platform, name: x.display_name || x.username || null })),
    }));
    return {
      data: { groups: out },
      summary: !all.size
        ? `No groups and no pages yet. ${FIRST_STEP}`
        : out.length ? `${out.length} group(s).` : "No groups yet. Groups are made in Kreatix (https://kreatix.cc/groups).",
    };
  }

  function takeBudget(n) {
    const t = now().getTime();
    while (taken.length && taken[0].at + 3600000 <= t) taken.shift();
    const used = taken.reduce((sum, e) => sum + e.n, 0);
    if (used + n > perHour) {
      let resetAt = null;
      let free = perHour - used;
      if (n <= perHour) {
        for (const e of taken) {
          free += e.n;
          if (free >= n) { resetAt = new Date(e.at + 3600000); break; }
        }
      }
      return { ok: false, remaining: perHour - used, resetAt, limit: perHour };
    }
    const entry = { at: t, n };
    if (n) taken.push(entry);
    return { ok: true, release: (k) => { entry.n = Math.max(0, entry.n - k); } };
  }

  function schedulePost(args) {
    const t = now();
    const when = parseWhen(String(args.publish_at), t);
    if (when.error) return failWith(when.error);
    const all = byId();
    if (!all.size) return failWith(`No channel to post to: no pages are connected yet. ${FIRST_STEP}`);
    const ids = [];
    const skipped = [];
    for (const id of args.channel_ids || []) {
      const a = all.get(Number(id));
      if (!a) return failWith(`No channel with id ${id}. Call list_channels for the ids.`);
      if (a.readonly) return failWith(`${channelName(a)} (${id}) is a campaign page: its numbers are visible, but posting to it happens in the creator's own Kreatix.`);
      ids.push(Number(id));
    }
    if (args.group_id != null) {
      const g = groups.find((x) => x.id === Number(args.group_id));
      if (!g) return failWith(`No group with id ${args.group_id}. Call list_groups for the ids.`);
      for (const id of g.account_ids) {
        const a = all.get(id);
        if (a && !a.readonly) ids.push(id);
      }
      for (const x of g.gone || []) skipped.push({ channel_id: Number(x.id), reason: "disconnected" });
    }
    const targets = [...new Set(ids)].map((id) => all.get(id));
    if (!targets.length) return failWith("No channel to post to. Give channel_ids (list_channels) or a group_id (list_groups) with connected channels.");
    if (targets.length > MAX_TARGETS) return failWith(`At most ${MAX_TARGETS} channels in one call.`);
    const platforms = [...new Set(targets.map((a) => a.platform))];
    const names = (list) => list.map((p) => PLATFORM_NAME[p] || p).join(", ");
    const caption = String(args.caption || "");

    const mediaUrl = args.media_url ? String(args.media_url).trim() : "";
    let importFrom = null;
    if (mediaUrl) {
      let u;
      try { u = new URL(mediaUrl); } catch { return failWith("media_url is not a valid link."); }
      if (u.protocol !== "https:" && u.protocol !== "http:") return failWith("media_url must be an http(s) link.");
      if (mediaUrl.startsWith(MEDIA_BASE)) {
        if (IMAGE_EXT.test(u.pathname)) return failWith("Scheduled posts take a video or text. Images and carousels go out from Kreatix with Publish now.");
      } else if (IMPORT_HOSTS.test(u.hostname)) {
        importFrom = mediaUrl;
      } else {
        return failWith("media_url must be a video stored in Kreatix (a link from list_posts) or a link to the user's own public YouTube, TikTok, Instagram or Facebook post, which Kreatix imports.");
      }
    } else {
      const noText = platforms.filter((p) => !TEXT_CAPABLE.has(p));
      if (noText.length) return failWith(`${names(noText)} can't post text on its own: add a video (media_url) or leave those channels out.`);
      if (!caption.trim()) return failWith("A text post needs a caption.");
    }
    let coverUrl = args.cover_url ? String(args.cover_url).trim() : "";
    if (coverUrl && !coverUrl.startsWith(MEDIA_BASE)) return failWith("cover_url must be a picture stored in Kreatix (for example the thumbnail_url list_posts shows).");
    if (platforms.includes("instagram")) {
      const tags = countTags(caption);
      const mentions = countMentions(caption);
      if (tags > IG_MAX_TAGS) return failWith(`Instagram takes at most ${IG_MAX_TAGS} hashtags (this caption has ${tags}).`);
      if (mentions > IG_MAX_MENTIONS) return failWith(`Instagram takes at most ${IG_MAX_MENTIONS} @mentions (this caption has ${mentions}).`);
    }
    if (platforms.includes("tiktok")) {
      if (!args.tiktok_privacy) return failWith(`TikTok needs a privacy choice from the user: tiktok_privacy, one of ${TIKTOK_PRIVACY.join(", ")}.`);
      if (args.tiktok_music_confirmed !== true) return failWith("TikTok asks the user to agree to its Music Usage Confirmation (https://www.tiktok.com/legal/page/global/music-usage-confirmation/en). Ask the user, then send tiktok_music_confirmed: true.");
    }
    if (mediaUrl && platforms.includes("pinterest") && !coverUrl && !importFrom) return failWith("A Pinterest video needs a cover picture: give cover_url (for example the thumbnail_url list_posts shows for this video) or leave Pinterest out.");

    const budget = takeBudget(targets.length);
    if (!budget.ok) {
      const cap = `This Kreatix key schedules at most ${budget.limit} posts an hour (each channel counts as one post)`;
      if (!budget.resetAt) return failWith(`${cap}, and this call needs ${targets.length}: split it into smaller calls an hour apart. Nothing was scheduled.`);
      return failWith(`${cap}: ${budget.remaining} left, this call needs ${targets.length}. Room frees up at ${isoSecond(budget.resetAt)} (UTC). Nothing was scheduled; tell the user instead of retrying sooner.`);
    }

    let videoUrl = importFrom ? "" : mediaUrl;
    if (importFrom) {
      // The same link imports to the same stored video.
      const known = [...sources.entries()].find(([, from]) => from === importFrom);
      videoUrl = known ? known[0] : `${MEDIA_BASE}videos/import-${String(nextImport++).padStart(4, "0")}.mp4`;
      sources.set(videoUrl, importFrom);
      if (!coverUrl) coverUrl = videoUrl.replace("/videos/", "/thumbnails/").replace(/\.mp4$/, ".jpg");
    }
    const scheduledAt = when.at.toISOString();
    const allowDuplicate = args.allow_duplicate === true;
    const scheduled = [];
    const failed = [];
    for (const a of targets) {
      const channel = { channel_id: a.id, platform: a.platform, name: channelName(a) };
      const sameContent = (p) => (videoUrl ? p.media_url === videoUrl : !p.media_url && p.caption === caption);
      const copies = posts.filter((p) => p.account_id === a.id && sameContent(p)
        && ["pending", "processing", "published"].includes(p.status)
        && Math.abs(new Date(p.published_at || p.scheduled_at).getTime() - when.at.getTime()) <= 3 * 86400000);
      if (copies.length && !allowDuplicate) {
        const words = copies.map((c) => {
          const at = isoSecond(c.published_at || c.scheduled_at);
          if (c.status === "published") return `${channelName(a)}: published at ${at} (post ${c.id})`;
          if (c.status === "processing") return `${channelName(a)}: being published now (post ${c.id})`;
          return `${channelName(a)}: scheduled for ${at} (post ${c.id})`;
        }).join("; ");
        failed.push({
          ...channel,
          code: "duplicate_on_page",
          error: `This post is already on this page, or on its way there, within 3 days of this time: ${words}. Ask the user; only if they want it there again, call schedule_post again with allow_duplicate: true.`,
          copies: copies.map((c) => ({ post_id: c.id, channel_id: a.id, status: c.status, at: iso(c.published_at || c.scheduled_at) })),
        });
        continue;
      }
      const id = nextPostId++;
      posts.push({ id, account_id: a.id, status: "pending", scheduled_at: scheduledAt, caption, media_type: videoUrl ? "video" : "text", media_url: videoUrl || null, thumbnail_url: coverUrl || null });
      scheduled.push({ ...channel, post_id: id });
    }
    budget.release(failed.length);
    const data = { publish_at: scheduledAt, media_url: videoUrl || null, scheduled, failed, ...(skipped.length ? { skipped } : {}) };
    const dups = failed.filter((f) => f.code === "duplicate_on_page");
    const one = dups.length === 1;
    const dupSentence = dups.length
      ? `${dups.map((f) => f.name).join(", ")} already ${one ? "has" : "have"} this post, or ${one ? "has" : "have"} it on its way, within 3 days of this time (data.failed[].copies says where and when). `
        + `Ask the user; only if they want a second copy, call schedule_post again for ${one ? "that channel" : "those channels"} with allow_duplicate: true.`
      : "";
    if (!scheduled.length) return { data, summary: `Nothing was scheduled. ${dupSentence}`.trim(), isError: true };
    const timeText = when.at.getTime() <= t.getTime() + 60000 ? "now (it goes out within a minute or two)" : `for ${scheduledAt}`;
    const stale = targets.filter((a) => a.needs_reauth && scheduled.some((s) => s.channel_id === a.id));
    return {
      data,
      summary: `Scheduled on ${scheduled.length} channel(s) ${timeText}.${failed.length ? ` ${failed.length} failed.` : ""}${dups.length ? ` ${dupSentence}` : ""} The user sees it in Kreatix under Calendar.`
        + (stale.length ? ` ${stale.map(channelName).join(", ")} must be reconnected at ${PAGES_URL} first, or the post waits.` : ""),
    };
  }

  function listPosts(args) {
    const status = args.status || "upcoming";
    const limit = Math.min(100, Math.max(1, Number(args.limit) || 20));
    const t = now().getTime();
    let rows;
    if (status === "upcoming") {
      rows = posts
        .filter((p) => (p.status === "pending" || p.status === "processing"))
        .filter((p) => { const at = new Date(p.scheduled_at).getTime(); return at >= t - 6 * 3600000 && at <= t + 60 * 86400000; })
        .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
    } else {
      rows = posts
        .filter((p) => { const at = new Date(p.scheduled_at).getTime(); return at >= t - 30 * 86400000 && at <= t; })
        .filter((p) => status === "recent" || p.status === status)
        .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));
    }
    if (args.channel_id != null) rows = rows.filter((p) => p.account_id === Number(args.channel_id));
    const out = rows.slice(0, limit).map(withAccount).map((p) => ({
      id: p.id,
      channel_id: p.account_id,
      platform: p.platform,
      channel: p.username || null,
      status: p.status,
      scheduled_at: iso(p.scheduled_at),
      published_at: iso(p.published_at),
      caption: clip(p.caption, 280),
      media_type: p.media_type || null,
      media_url: p.media_url || null,
      thumbnail_url: p.thumbnail_url || null,
      ...(p.status === "published" ? { post_url: p.post_url || null } : {}),
      ...(p.status === "failed" && p.error ? { error: clip(p.error, 200) } : {}),
    }));
    const label = status === "upcoming" ? "upcoming" : status === "recent" ? "from the last 30 days" : `${status} in the last 30 days`;
    return {
      data: { posts: out, total: rows.length },
      summary: rows.length ? `${rows.length} post(s) ${label}${rows.length > out.length ? `, showing ${out.length}` : ""}.` : `No posts ${label}.`,
    };
  }

  const NOT_WAITING = {
    processing: "it is being published now",
    published: "it was already published",
    failed: "it failed; the user can retry or delete it in Kreatix",
  };
  function waitingPost(args, done) {
    const id = Number(args.post_id);
    if (!Number.isInteger(id) || id < 1) return { error: "post_id must be a post id from list_posts." };
    const post = posts.find((p) => p.id === id);
    if (!post) return { error: `No post with id ${id}. Call list_posts for the ids.` };
    const channel = byId().get(post.account_id);
    const where = channelName(channel);
    if (post.status !== "pending") return { error: `Post ${id} on ${where} can't be ${done}: ${NOT_WAITING[post.status] || `it is ${post.status}`}.` };
    return { id, post, channel, where };
  }

  function reschedulePost(args) {
    const t = now();
    const when = parseWhen(String(args.publish_at), t);
    if (when.error) return failWith(when.error);
    const w = waitingPost(args, "moved");
    if (w.error) return failWith(w.error);
    const { id, post, channel, where } = w;
    const at = when.at.getTime() < t.getTime() ? t : when.at;
    const previous = iso(post.scheduled_at);
    post.scheduled_at = at.toISOString();
    const moved = at.getTime() <= t.getTime() + 60000 ? "goes out now (within a minute or two)" : `is moved to ${at.toISOString()}`;
    return {
      data: { post_id: id, channel_id: post.account_id, platform: channel.platform, channel: channel.username || null, publish_at: at.toISOString(), previous_publish_at: previous },
      summary: `Post ${id} on ${where} ${moved}; it was set for ${previous}.`
        + (channel.needs_reauth ? ` ${where} must be reconnected at ${PAGES_URL} first, or the post waits.` : ""),
    };
  }

  function cancelPost(args) {
    const w = waitingPost(args, "cancelled");
    if (w.error) return failWith(w.error);
    const { id, post, channel, where } = w;
    posts.splice(posts.indexOf(post), 1);
    return {
      data: { post_id: id, channel_id: post.account_id, platform: channel.platform, channel: channel.username || null, scheduled_at: iso(post.scheduled_at), cancelled: true },
      summary: `Post ${id} on ${where} is cancelled; it was set for ${iso(post.scheduled_at)}.`
        + (post.media_url ? " If no other post uses its video, the video is gone from the user's Kreatix library too (an AI Studio video stays in the studio)." : ""),
    };
  }

  function getStats(args) {
    const period = args.period || "7d";
    const all = byId();
    const f = PERIOD_FACTOR[period];
    const n = (v) => Math.round(v * f);
    const empty = !all.size;
    const day = (offset) => new Date(now().getTime() + offset * 86400000).toISOString().slice(0, 10);
    const days = PERIOD_DAYS[period];
    const window = days === -1 ? { start: day(-1), end: day(-1) } : { start: day(-(days - 1)), end: day(0) };
    const scale = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { views: n(v.views), likes: n(v.likes), posts: Math.max(1, Math.round(v.posts * Math.min(f, 12))) }]));
    const data = {
      period,
      window: { ...window, timezone: "Europe/Istanbul" },
      totals: empty
        ? { followers: 0, follower_change: 0, views: 0, likes: 0, comments: 0, engagement_rate_pct: null }
        : { followers: WEEK.followers, follower_change: n(WEEK.follower_change), views: n(WEEK.views), likes: n(WEEK.likes), comments: n(WEEK.comments), engagement_rate_pct: WEEK.engagement_rate_pct },
      previous: empty
        ? { views: null, likes: null, comments: null, follower_change: null }
        : { views: n(WEEK.previous.views), likes: n(WEEK.previous.likes), comments: n(WEEK.previous.comments), follower_change: n(WEEK.previous.follower_change) },
      by_platform: empty ? {} : scale(WEEK.by_platform),
      top_channels: empty ? [] : Object.entries(scale(WEEK.by_channel))
        .map(([id, v]) => ({ channel_id: Number(id), platform: all.get(Number(id)).platform, name: channelName(all.get(Number(id))), views: v.views, likes: v.likes, posts: v.posts }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10),
      top_posts: empty ? [] : WEEK.top_posts.map((p) => ({
        channel_id: p.account_id,
        platform: all.get(p.account_id).platform,
        channel: all.get(p.account_id).username || null,
        caption: clip(p.caption, 160),
        url: p.permalink,
        views_in_period: n(p.period_views),
        likes_in_period: n(p.period_likes),
      })),
      last_updated: empty ? null : new Date(now().getTime() - 3600000).toISOString(),
    };
    if (empty) return { data, summary: `No pages connected yet, so there are no numbers. ${FIRST_STEP}` };
    return {
      data,
      summary: `Views ${data.totals.views}, follower change ${data.totals.follower_change}, followers ${data.totals.followers} (${period}). Instagram, Facebook, TikTok and YouTube are measured; X, LinkedIn and Pinterest have no numbers.`,
    };
  }

  const run = { list_channels: listChannels, list_groups: listGroups, schedule_post: schedulePost, list_posts: listPosts, reschedule_post: reschedulePost, cancel_post: cancelPost, get_stats: getStats };
  return { call: (name, args) => run[name](args), posts, accounts };
}

// ---- JSON-RPC over HTTP ----
const rpcError = (id, code, message, data) => ({ jsonrpc: "2.0", id: id === undefined ? null : id, error: data === undefined ? { code, message } : { code, message, data } });
const rpcResult = (id, result) => ({ jsonrpc: "2.0", id, result });
const validId = (id) => typeof id === "string" || (typeof id === "number" && Number.isFinite(id));

// options: now (() => Date, default the real clock), perHour (posts one key may schedule in an
// hour, default 100). Returns { listen(), close(), url, keys, requests, accounts }.
function createMockServer(options = {}) {
  const now = options.now || (() => new Date());
  const perHour = options.perHour || 100;
  const accounts = {
    [KEYS.good]: createAccount({ empty: false, now, perHour }),
    [KEYS.empty]: createAccount({ empty: true, now, perHour }),
  };
  // Every request as it arrived: { method, path, headers, body }. Tests read what was sent.
  const requests = [];

  function handleMessage(m, headers, account) {
    if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0") return [400, rpcError(null, -32600, "Invalid Request")];
    if (typeof m.method !== "string") return [400, rpcError(null, -32600, "Invalid Request")];
    if (!("id" in m)) return [202];
    if (!validId(m.id)) return [400, rpcError(null, -32600, "Invalid Request: id must be a string or a number")];
    const params = m.params == null ? {} : m.params;
    if (typeof params !== "object" || Array.isArray(params)) return [400, rpcError(m.id, -32602, "params must be an object")];
    const hv = headers["mcp-protocol-version"];
    if (m.method !== "initialize" && hv != null) {
      if (![...MODERN_VERSIONS, ...LEGACY_VERSIONS].includes(hv)) {
        return [400, rpcError(m.id, -32022, "Unsupported protocol version", { supported: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], requested: String(hv) })];
      }
      if (MODERN_VERSIONS.includes(hv)) return [400, rpcError(m.id, -32602, 'Missing _meta["io.modelcontextprotocol/protocolVersion"]')];
    }
    switch (m.method) {
      case "initialize": {
        const asked = params.protocolVersion;
        return [200, rpcResult(m.id, { protocolVersion: LEGACY_VERSIONS.includes(asked) ? asked : LEGACY_VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: "Mock of the Kreatix MCP server." })];
      }
      case "ping":
        return [200, rpcResult(m.id, {})];
      case "tools/list":
        return [200, rpcResult(m.id, { tools: TOOLS })];
      case "tools/call": {
        const tool = TOOLS.find((x) => x.name === params.name);
        if (!tool) return [200, rpcError(m.id, -32602, `Unknown tool: ${String(params.name)}`)];
        const args = params.arguments == null ? {} : params.arguments;
        const problems = !args || typeof args !== "object" || Array.isArray(args) ? ["arguments must be an object"] : validateArgs(tool.inputSchema, args);
        if (problems.length) {
          return [200, rpcResult(m.id, { content: [{ type: "text", text: `Invalid arguments: ${problems.join("; ")}.` }], isError: true })];
        }
        const out = account.call(tool.name, args);
        const data = out.data !== undefined ? out.data : null;
        const json = data === null ? "" : JSON.stringify(data);
        const text = [out.summary, json].filter(Boolean).join("\n\n") || "Done.";
        const result = { content: [{ type: "text", text }], isError: !!out.isError };
        if (data && typeof data === "object" && !Array.isArray(data)) result.structuredContent = data;
        return [200, rpcResult(m.id, result)];
      }
      default:
        return [200, rpcError(m.id, -32601, `Method not found: ${m.method}`)];
    }
  }

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const send = (status, body, extra = {}) => {
        res.writeHead(status, { "content-type": "application/json", ...extra });
        res.end(body === undefined ? "" : JSON.stringify(body));
      };
      const path = (req.url || "/").split("?")[0];
      requests.push({ method: req.method, path, headers: req.headers, body: raw });
      const match = /^\/mcp(?:\/([^/]+))?\/?$/.exec(path);
      if (!match) return send(404, { error: "Not found" });
      if (req.method !== "POST") {
        return send(405, { jsonrpc: "2.0", error: { code: 405, message: "Method not allowed: send JSON-RPC messages with POST" } }, { allow: "POST" });
      }
      let id = null;
      try { const m = JSON.parse(raw); if (validId(m && m.id)) id = m.id; } catch { /* answered below */ }
      const bearer = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.authorization || "");
      const key = bearer ? bearer[1] : match[1] || "";
      const deny = (message) => send(401, { jsonrpc: "2.0", id, error: { code: 401, message } }, { "www-authenticate": 'Bearer realm="Kreatix"' });
      if (!key) return deny("A Kreatix key is required: create one at https://kreatix.cc/settings/agent");
      if (!KEY_RE.test(key)) return deny("This is not a Kreatix key. Create one at https://kreatix.cc/settings/agent");
      if (key === KEYS.limited) {
        return send(429, { jsonrpc: "2.0", id: null, error: { code: 429, message: "Too many requests for this Kreatix key. Wait a minute." } }, { "retry-after": "60", "ratelimit-limit": "120", "ratelimit-remaining": "0", "ratelimit-reset": "60" });
      }
      const account = accounts[key];
      if (!account) return deny("This Kreatix key was removed or does not exist. Create a new one at https://kreatix.cc/settings/agent");
      let msg;
      try { msg = JSON.parse(raw); } catch { return send(400, rpcError(null, -32700, "Parse error")); }
      if (Array.isArray(msg)) return send(400, rpcError(null, -32600, "Batches are not supported in this protocol version"));
      const [status, body] = handleMessage(msg, req.headers, account);
      return send(status, body);
    });
  });

  const api = {
    keys: KEYS,
    requests,
    accounts,
    url: null,
    listen(port = 0) {
      return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => {
          api.url = `http://127.0.0.1:${server.address().port}/mcp`;
          resolve(api);
        });
      });
    },
    close() {
      return new Promise((resolve) => {
        if (typeof server.closeAllConnections === "function") server.closeAllConnections();
        server.close(() => resolve());
      });
    },
  };
  return api;
}

module.exports = { createMockServer, KEYS, TOOLS, seed: { accounts: seedAccounts, groups: seedGroups, posts: seedPosts, week: WEEK } };

// Run it by hand: node mock-server.cjs [port]
if (require.main === module) {
  createMockServer().listen(Number(process.argv[2]) || 8787).then((s) => {
    process.stdout.write(`Kreatix mock MCP server on ${s.url}\nTest key: ${KEYS.good}\n`);
  });
}
