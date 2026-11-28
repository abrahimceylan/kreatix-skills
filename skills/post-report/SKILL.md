---
name: post-report
description: Pull the numbers of a period from Kreatix (views, likes, comments, followers, follower change, top channels and top posts) and write a short, honest report from them. Use when the user asks how their social posts or accounts did today, yesterday, this week or this month, or wants a performance summary across their Instagram, TikTok, YouTube and Facebook pages.
license: MIT
compatibility: Needs a Kreatix account with connected pages, network access, and either the Kreatix MCP server (https://api.kreatix.cc/mcp) or the kreatix-cli command (Node 18 or newer).
metadata:
  author: kreatix
  version: "0.1.0"
---

# Post report

A short report on how the user's pages did in a period, written only from the numbers Kreatix returns. This skill reads; it changes nothing in the account.

## Connect to Kreatix

Use the first of these that is available.

1. **Kreatix MCP tools.** If tools named `get_stats` and `list_posts` are available (some agents show them with a prefix such as `mcp__kreatix__`), use them. To add the server, its address is `https://api.kreatix.cc/mcp` (Streamable HTTP) with the header `Authorization: Bearer <key>`. In Claude Code: `claude mcp add --transport http kreatix https://api.kreatix.cc/mcp --header "Authorization: Bearer $KREATIX_API_KEY"`.
2. **The CLI.** With a shell and the key in `KREATIX_API_KEY`, run `npx github:abrahimceylan/kreatix-cli <command> --json`. Each answer is one JSON object with `ok`, `summary` and `data`; on `ok: false` read `error.code` and `error.message`.
3. **Neither.** Tell the user to create a key at https://kreatix.cc/settings/agent (Settings, then AI agent) and to put it in the agent's MCP settings or in `KREATIX_API_KEY`. Do not ask them to paste the key into the chat. Stop until one of the two works.

| Step | MCP tool | CLI |
|---|---|---|
| Numbers | `get_stats` | `kreatix stats --period 7d --json` |
| Failed posts | `list_posts` | `kreatix posts --status failed --json` |
| Accounts | `list_channels` | `kreatix channels --json` |

A 401 means the key is missing or was deleted: ask for a new one from the page above. A 429 means too many requests: wait a minute and say so.

## Step 1: Pick the period

`get_stats` takes one of `today`, `yesterday`, `7d`, `30d` or `90d`. Use `7d` when the user names none. For any other range (a single past day, a calendar month, a custom range) say that Kreatix reports these five periods and offer the closest one. Do not build another range by adding or subtracting answers.

## Step 2: Get the numbers

Call `get_stats` with the period:

```json
{ "period": "7d" }
```

```bash
npx github:abrahimceylan/kreatix-cli stats --period 7d --json
```

The answer holds:

- `window`: the first and last day counted, as Istanbul calendar days.
- `totals`: `views`, `likes`, `comments`, `follower_change`, `followers` and `engagement_rate_pct` (can be null).
- `previous`: `views`, `likes`, `comments` and `follower_change` of the period before (each can be null).
- `by_platform`: views, likes and number of posts per platform.
- `top_channels`: up to 10 channels by views.
- `top_posts`: the most viewed posts, each with `views_in_period`, `likes_in_period`, a caption and a `url`.
- `last_updated`: when the numbers were last refreshed.

Then two optional reads, when the user wants more than the numbers:

- `list_posts` with status `failed`: posts that did not go out in the last 30 days, each with its error.
- `list_channels`: channels with `needs_reconnect: true` or an `alarm` need the user's attention.

## Step 3: Write the report

Keep it short enough to read in a minute. This order works:

1. **The period**, with the dates from `window` and when the numbers were last updated.
2. **The headline numbers**: views, likes, comments, follower change, followers, engagement rate. Leave out a figure that is null and say it is not available.
3. **Against the period before**: for each figure with a previous value, give both numbers and the change. Work out a percentage only when the previous value is above zero, and compute it with a tool, not in your head. Round to one decimal.
4. **By platform**, then the **top channels**: a few lines or a small table.
5. **Top posts**: up to three, each with its channel, views in the period and link.
6. **Needs attention** (only when you made the optional reads): failed posts with Kreatix's error text, channels to reconnect, channels with an alarm.
7. **What the numbers do not cover**: Instagram, Facebook, TikTok and YouTube are measured; X, LinkedIn and Pinterest have no numbers in Kreatix. Days are Istanbul calendar days.

End with at most two observations that follow directly from the figures, for example which platform brought most of the views. Mark them as observations.

## Rules

- Every number in the report is a number from the answer, or a difference or percentage computed from two of them. Nothing is estimated, projected or filled in.
- Do not explain a rise or a fall unless the answer itself shows the reason. "Views rose 22.6%" is a fact; "because of the new hook" is a guess.
- Do not compare with other accounts, industry averages or benchmarks: Kreatix returns none.
- When the totals are zero or the lists are empty, say that there is nothing to report for the period and why (no connected pages, no posts, numbers not updated yet). Kreatix's `summary` sentence usually says which.
- When the call fails, give the user the sentence Kreatix wrote and stop. No report from memory or from an earlier answer without saying which period and time it belongs to.
- Write in the user's language. Use plain words and no praise.

## Report shape

```markdown
## Last 7 days (25 Nov to 1 Dec, numbers updated 1 Dec 11:00)

| | This period | Period before | Change |
|---|---|---|---|
| Views | ... | ... | ... |
| Likes | ... | ... | ... |
| Comments | ... | ... | ... |
| Follower change | ... | ... | ... |

Followers now: ... Engagement rate: ...

**By platform**: ...
**Top channels**: ...
**Top posts**: ...
**Needs attention**: ...

Measured: Instagram, Facebook, TikTok, YouTube. Not measured: X, LinkedIn, Pinterest.

Observations: ...
```

The dots stand for values from the answer. Never leave them, or sample values, in a report.
