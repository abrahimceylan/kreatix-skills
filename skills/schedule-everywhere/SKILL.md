---
name: schedule-everywhere
description: Take one video link and a goal, write a caption for each platform within that platform's limits, and schedule the video to the chosen Instagram, TikTok, YouTube, Facebook, X, LinkedIn and Pinterest channels with Kreatix. Use when the user wants to post or schedule one video to several social accounts at once, cross-post a video, or get platform-specific captions that are then scheduled.
license: MIT
compatibility: Needs a Kreatix account with connected pages, network access, and either the Kreatix MCP server (https://api.kreatix.cc/mcp) or the kreatix-cli command (Node 18 or newer).
metadata:
  author: kreatix
  version: "0.1.0"
---

# Schedule everywhere

One video, one goal, a caption written for each platform, scheduled on the channels the user picks. Kreatix does the publishing; this skill does the planning and the writing.

## Connect to Kreatix

Use the first of these that is available.

1. **Kreatix MCP tools.** If tools named `list_channels`, `schedule_post` and `list_posts` are available (some agents show them with a prefix such as `mcp__kreatix__`), use them. To add the server, its address is `https://api.kreatix.cc/mcp` (Streamable HTTP) with the header `Authorization: Bearer <key>`. In Claude Code: `claude mcp add --transport http kreatix https://api.kreatix.cc/mcp --header "Authorization: Bearer $KREATIX_API_KEY"`.
2. **The CLI.** With a shell and the key in `KREATIX_API_KEY`, run `npx github:abrahimceylan/kreatix-cli <command> --json`. Each answer is one JSON object with `ok`, `summary` and `data`; on `ok: false` read `error.code` and `error.message`.
3. **Neither.** Tell the user to create a key at https://kreatix.cc/settings/agent (Settings, then AI agent) and to put it in the agent's MCP settings or in `KREATIX_API_KEY`. Do not ask them to paste the key into the chat. Stop until one of the two works.

| Step | MCP tool | CLI |
|---|---|---|
| Accounts | `list_channels` | `kreatix channels --json` |
| Groups | `list_groups` | `kreatix groups --json` |
| Schedule | `schedule_post` | `kreatix schedule --json ...` |
| Check | `list_posts` | `kreatix posts --json` |
| Move | `reschedule_post` | `kreatix reschedule <id> --at <time> --json` |
| Cancel | `cancel_post` | `kreatix cancel <id> --json` |

A 401 means the key is missing or was deleted: ask for a new one from the page above. A 429 means too many requests: wait a minute and say so.

## Step 1: Collect what you need

Ask for whatever is missing, in one message:

- **The video link.** Kreatix accepts two kinds: the user's own public YouTube, TikTok, Instagram or Facebook post, or a video already in their Kreatix library (a `media_url` from `list_posts`). A link on another site (Drive, Dropbox, a web page), a local file or an image is refused. If that is what the user has, say so and suggest publishing the video on one of the four platforms first or uploading it in the Kreatix app. Do not try other links.
- **The goal.** What the post should achieve, in the user's words: sell a product, bring people to a page, grow followers, announce something.
- **What the video shows.** You cannot watch the video. Write only from what the user tells you about it. If you do not know what is in it, ask.
- **The time.** A date and time with the user's time zone. Ask for the time zone if you do not know it. Use `now` only when the user says to publish now: a post sent with `now` goes out at once and cannot be taken back.
- **The channels.** All of them, one group, or named ones.

## Step 2: Read the accounts

Call `list_channels` (and `list_groups` when the user names a brand or group). From the answer:

- Use only channels with `can_post: true` and no `access` note. A channel with `can_post: false` is only shown and cannot be posted to.
- Tell the user about a channel with `needs_reconnect: true` (the post waits until they reconnect it) or with an `alarm`.
- Never guess a channel id. Every id comes from this answer.

## Step 3: Write one caption per platform

Write a separate caption for each platform among the chosen channels. Keep each one inside its limit.

| Platform | Write within | Notes |
|---|---|---|
| Instagram | 2,200 characters, at most 30 hashtags and 20 @mentions | Kreatix refuses a caption over the hashtag or mention count. The first line shows before "more". |
| TikTok | 2,200 characters | Hashtags count toward the length. |
| YouTube | Title up to 100 characters (`youtube_title`), description up to 5,000 | Without a title Kreatix makes one from the caption. Write the title yourself. |
| Facebook | 5,000 characters (the most Kreatix takes in one caption) | Short reads well; a link is clickable. |
| X | 280 characters | Kreatix posts only the first 280 characters. Put the whole message inside them. |
| LinkedIn | 3,000 characters | The first two lines show before "see more". |
| Pinterest | 800 characters | A Pinterest video also needs `cover_url` (a `thumbnail_url` from `list_posts`). |

The Instagram counts, the 280 on X, the 800 on Pinterest, the YouTube title and the 5,000 ceiling are what Kreatix applies. The other figures are the platforms' own published limits and can change; when a platform refuses a caption, shorten it and say what happened.

Rules for the writing:

- Each caption serves the goal and has one clear next step for the reader.
- Say only what the user told you about the video, the product and the offer. No invented facts, figures, reviews or deadlines.
- Write in the language of the user's audience. If unsure, ask.
- Count the characters of every caption with a tool or a script, not by eye, and show the count next to the limit.
- Captions for different platforms may share an idea but should fit the place: a search-friendly title on YouTube, a short hook on X, a fuller text on LinkedIn.

## Step 4: Platform choices only the user can make

- **TikTok**: ask who may see the post (`PUBLIC_TO_EVERYONE`, `MUTUAL_FOLLOW_FRIENDS`, `FOLLOWER_OF_CREATOR` or `SELF_ONLY`) and whether they agree to TikTok's Music Usage Confirmation (https://www.tiktok.com/legal/page/global/music-usage-confirmation/en). There is no default for either. Send `tiktok_privacy` and `tiktok_music_confirmed: true` only after the user answered.
- **YouTube**: `youtube_privacy` is `public` unless the user asks for `unlisted` or `private`.

## Step 5: Show the plan and wait for a yes

Show one table: channel, platform, time (with the UTC offset), caption, character count against the limit, and the TikTok and YouTube choices. Say how many posts this makes (each channel is one post; one key schedules up to 100 posts an hour and up to 50 channels in one call).

Schedule nothing until the user says yes to this plan. A change to the plan needs a new yes.

## Step 6: Schedule

`schedule_post` takes one caption per call, so make one call per platform, with that platform's channel ids and caption:

```json
{
  "channel_ids": [101, 201],
  "media_url": "https://www.tiktok.com/@you/video/7000000000000000001",
  "caption": "The Instagram caption",
  "publish_at": "2026-12-05T18:00:00+03:00"
}
```

With the CLI:

```bash
npx github:abrahimceylan/kreatix-cli schedule --json \
  --channels 101,201 \
  --media https://www.tiktok.com/@you/video/7000000000000000001 \
  --caption "The Instagram caption" \
  --at 2026-12-05T18:00:00+03:00
```

- `publish_at` is ISO 8601 with a UTC offset, or `now`. A time without an offset is refused.
- The first call with a public link makes Kreatix import the video, which can take a few minutes. Wait for the answer; do not send the call again. The answer's `data.media_url` is the stored video: use that link for the remaining calls.
- Add `tiktok_privacy` and `tiktok_music_confirmed` to the TikTok call, `youtube_title` and `youtube_privacy` to the YouTube call, `cover_url` to the Pinterest call. With the CLI these are `--tiktok-privacy`, `--tiktok-music-confirmed`, `--youtube-title`, `--youtube-privacy` and `--cover`.

## Step 7: Read each answer

- `data.scheduled` lists the channels that got the post, each with a `post_id`.
- `data.failed` lists channels that did not, each with a reason. With the code `duplicate_on_page` the channel already has this video within 3 days: tell the user where the copy is, and send `allow_duplicate: true` for that channel only if they ask for a second copy.
- `data.skipped` lists disconnected channels of a group.
- When the tool answers with an error, give the user the sentence Kreatix wrote. Do not retry in a loop. When the hourly limit is reached, the sentence says when room frees up: tell the user that time.

## Step 8: Report

Give a short table: channel, post id, time, and scheduled or the reason it was not. Use only what the answers said. Add that the posts are in Kreatix under Calendar, and that you can move one (`reschedule_post`) or cancel one (`cancel_post`) while it is still waiting.

## Never

- Never schedule, move or cancel without the user's yes for that exact plan.
- Never invent a channel id, a post id, a link or a result.
- Never send `now` unless the user said to publish now.
- Never choose TikTok privacy or confirm the music terms for the user.
