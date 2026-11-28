---
name: weekly-plan
description: Plan a week of short videos from a list of topics, pick a day and time for each, and schedule the ones that already have a video with Kreatix on the user's Instagram, TikTok, YouTube, Facebook, X, LinkedIn and Pinterest channels. Use when the user asks for a content calendar, a weekly posting plan, or wants to spread several videos over the coming days.
license: MIT
compatibility: Needs a Kreatix account with connected pages, network access, and either the Kreatix MCP server (https://api.kreatix.cc/mcp) or the kreatix-cli command (Node 18 or newer).
metadata:
  author: kreatix
  version: "0.1.0"
---

# Weekly plan

A list of topics becomes a week of posts: which topic on which day, at what time, with what caption, on which channels. Topics that already have a video are scheduled in Kreatix. Topics without one stay in the plan as videos to make.

## Connect to Kreatix

Use the first of these that is available.

1. **Kreatix MCP tools.** If tools named `list_channels`, `schedule_post` and `list_posts` are available (some agents show them with a prefix such as `mcp__kreatix__`), use them. To add the server, its address is `https://api.kreatix.cc/mcp` (Streamable HTTP) with the header `Authorization: Bearer <key>`. In Claude Code: `claude mcp add --transport http kreatix https://api.kreatix.cc/mcp --header "Authorization: Bearer $KREATIX_API_KEY"`.
2. **The CLI.** With a shell and the key in `KREATIX_API_KEY`, run `npx github:abrahimceylan/kreatix-cli <command> --json`. Each answer is one JSON object with `ok`, `summary` and `data`; on `ok: false` read `error.code` and `error.message`.
3. **Neither.** Tell the user to create a key at https://kreatix.cc/settings/agent (Settings, then AI agent) and to put it in the agent's MCP settings or in `KREATIX_API_KEY`. Do not ask them to paste the key into the chat. Stop until one of the two works.

| Step | MCP tool | CLI |
|---|---|---|
| Accounts | `list_channels` | `kreatix channels --json` |
| Groups | `list_groups` | `kreatix groups --json` |
| What is planned or went out | `list_posts` | `kreatix posts --status upcoming --json` |
| Numbers | `get_stats` | `kreatix stats --period 30d --json` |
| Schedule | `schedule_post` | `kreatix schedule --json ...` |
| Move | `reschedule_post` | `kreatix reschedule <id> --at <time> --json` |
| Cancel | `cancel_post` | `kreatix cancel <id> --json` |

A 401 means the key is missing or was deleted: ask for a new one from the page above. A 429 means too many requests: wait a minute and say so.

## Step 1: Collect what you need

Ask for whatever is missing, in one message:

- **The topics**, and for each one whether a video exists. A video is a link to the user's own public YouTube, TikTok, Instagram or Facebook post, or a video already in their Kreatix library (a `media_url` from `list_posts`). Other links and local files are refused by Kreatix.
- **The week**: the first day, and the user's time zone.
- **The channels**: all, one group, or named ones.
- **How many posts a day** (one, unless the user says otherwise), and days or hours to avoid.
- **For TikTok channels**: who may see the posts (`PUBLIC_TO_EVERYONE`, `MUTUAL_FOLLOW_FRIENDS`, `FOLLOWER_OF_CREATOR` or `SELF_ONLY`) and whether the user agrees to TikTok's Music Usage Confirmation (https://www.tiktok.com/legal/page/global/music-usage-confirmation/en). There is no default for either.

You cannot watch the videos. Write captions only from what the user tells you about each one.

## Step 2: Read what is there

1. `list_channels`, and `list_groups` when the user names a group. Use only channels with `can_post: true` and no `access` note. Mention channels with `needs_reconnect: true` or an `alarm`.
2. `list_posts` with status `upcoming` (limit 100): the slots that are already taken in that week.
3. `get_stats` with period `30d`: `top_posts` and `top_channels` show what did well lately. `list_posts` with status `published` shows when those posts went out.

## Step 3: Pick the days and times

There is no time that is right for every account. Choose in this order and say which one you used:

1. **The user's own wish**, when they gave days or hours.
2. **The account's own history**, when step 2 gives enough to see a pattern: several published posts at a similar hour among `top_posts`. Present it as an observation ("your three most viewed posts of the last 30 days went out between 18:00 and 20:00"), with the posts it rests on. It is not proof that the hour caused the views.
3. **A plain spread**, when there is no history to read: one fixed hour a day that the user confirms. Say that it is a starting point and not a measured result.

Also:

- Keep the strongest topics for the days the user cares about most; ask rather than assume.
- Do not put two posts on the same channel within the same hour, and keep clear of the slots already taken in `list_posts`.
- A channel that already has the same video within 3 days is left out by Kreatix. Do not plan the same video twice on one channel inside 3 days.
- Every time carries the UTC offset of the user's time zone, for example `2026-12-07T18:00:00+03:00`.

## Step 4: Write the plan

One row per post:

| Day and time | Topic | First line | Caption | Channels | Video |
|---|---|---|---|---|---|

- **First line**: the hook that opens the caption.
- **Caption**: one caption per video that fits every chosen platform. With an X channel among them, the whole message sits in the first 280 characters, because X gets only those. Instagram takes at most 30 hashtags and 20 @mentions. A YouTube channel also gets a title of up to 100 characters. For a different caption on each platform, use the steps of the `schedule-everywhere` skill for that video.
- **Video**: the link, or "to make" when there is none yet.

Say only what the user told you about each video and product. No invented facts, figures, reviews or deadlines. Count characters with a tool, not by eye.

## Step 5: Show the plan and wait for a yes

Show the table, the number of posts it makes (each channel is one post) and which rows will be scheduled now and which wait for a video. One key schedules up to 100 posts an hour and one call takes up to 50 channels: when the plan needs more, say that the rest follows an hour later, and do that only after a new yes at that time.

Schedule nothing until the user says yes to this plan. A change to the plan needs a new yes.

## Step 6: Schedule the rows that have a video

One `schedule_post` call per row:

```json
{
  "channel_ids": [101, 102, 103, 104],
  "media_url": "https://www.tiktok.com/@you/video/7000000000000000001",
  "caption": "The caption of this row",
  "publish_at": "2026-12-07T18:00:00+03:00",
  "tiktok_privacy": "PUBLIC_TO_EVERYONE",
  "tiktok_music_confirmed": true,
  "youtube_title": "The title of this row"
}
```

With the CLI:

```bash
npx github:abrahimceylan/kreatix-cli schedule --json \
  --channels 101,102,103,104 \
  --media https://www.tiktok.com/@you/video/7000000000000000001 \
  --caption "The caption of this row" \
  --at 2026-12-07T18:00:00+03:00 \
  --tiktok-privacy PUBLIC_TO_EVERYONE --tiktok-music-confirmed \
  --youtube-title "The title of this row"
```

- Send `tiktok_privacy` and `tiktok_music_confirmed` only with the user's own answers from step 1.
- A call with a public link makes Kreatix import the video first, which can take a few minutes. Wait for the answer; do not send the call again.
- Read each answer before the next call: `data.scheduled` (with a `post_id` per channel), `data.failed` (with the reason) and `data.skipped`. On an error, stop, give the user the sentence Kreatix wrote, and ask how to go on. Do not retry in a loop.
- Rows without a video are not scheduled, and nothing is posted in their place.

## Step 7: Report

- The scheduled rows: day and time, topic, channels, post ids. Only what the answers said.
- The rows that failed or were left out, each with Kreatix's reason.
- The rows that wait for a video, with the day they are planned for.
- How to change it: you can move a waiting post (`reschedule_post`) or cancel it (`cancel_post`), and the posts are in Kreatix under Calendar.

## Never

- Never schedule, move or cancel without the user's yes for that exact plan.
- Never invent a channel id, a post id, a link, a number or a "right time".
- Never fill an empty day with a post the user did not ask for.
- Never choose TikTok privacy or confirm the music terms for the user.
