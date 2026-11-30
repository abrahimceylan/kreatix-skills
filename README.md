# kreatix-skills

Agent skills for [Kreatix](https://kreatix.cc), a social media scheduler for people who run many accounts. One video goes to every Instagram, TikTok, YouTube, Facebook, X, LinkedIn and Pinterest account you connected, each with its own platform settings.

A skill is a folder with a `SKILL.md` file that tells an AI agent how to do one job. These three follow the open [Agent Skills](https://agentskills.io) format, so they work in Claude Code, Codex, Cursor, Gemini CLI, OpenClaw and other agents that read it.

| Skill | What the agent does with it |
|---|---|
| [`schedule-everywhere`](skills/schedule-everywhere/SKILL.md) | Takes one video link and a goal, writes a caption for each platform within its limits, and schedules the video on the channels you pick. |
| [`weekly-plan`](skills/weekly-plan/SKILL.md) | Plans a week of short videos from your list of topics, picks days and times, and schedules the ones that already have a video. |
| [`post-report`](skills/post-report/SKILL.md) | Pulls the numbers of a period and writes a short report from them. |

In all three the agent shows its plan and waits for your yes before anything is scheduled, and reports only numbers that Kreatix returned.

## Install

### Claude Code plugin

The plugin adds the Kreatix MCP server (sign in with your Kreatix account, no key) and the three skills. In Claude Code 2.1.275 or later:

```
/plugin install kreatix --marketplace abrahimceylan/kreatix-skills
```

On older versions, add the marketplace first, then install:

```
/plugin marketplace add abrahimceylan/kreatix-skills
/plugin install kreatix@kreatix
```

Then type `/mcp`, pick kreatix and sign in to Kreatix in the browser (new here? create your account there) and press Allow. The skills run as `/kreatix:schedule-everywhere`, `/kreatix:weekly-plan` and `/kreatix:post-report`, or when you ask for that job in plain words.

### Other agents

With the [skills](https://github.com/vercel-labs/skills) installer:

```bash
npx skills add abrahimceylan/kreatix-skills
```

It lists the three skills and asks which to install and for which agent. To take one skill, or to skip the questions:

```bash
npx skills add abrahimceylan/kreatix-skills --skill schedule-everywhere
npx skills add abrahimceylan/kreatix-skills --skill post-report -a claude-code -g
```

`-a` names the agent and `-g` installs for every project of yours instead of the current one.

Without the installer, copy a folder from `skills/` into your agent's skills folder, for example `.claude/skills/schedule-everywhere/` for Claude Code.

## Connect to Kreatix

The skills reach Kreatix in one of two ways. Either is enough.

First, the key for both:

1. Sign in at [kreatix.cc](https://kreatix.cc) and connect your pages.
2. Open Settings, then AI agent ([kreatix.cc/settings/agent](https://kreatix.cc/settings/agent)) and create a key. It starts with `kx_live_` and is shown once.

To switch a key off, delete it on the same page. It stops working at once.

### A: The MCP server

Add the hosted Kreatix MCP server to your agent:

| | |
|---|---|
| Address | `https://api.kreatix.cc/mcp` |
| Transport | Streamable HTTP |
| Header | `Authorization: Bearer kx_live_...` |

In Claude Code:

```bash
claude mcp add --transport http kreatix https://api.kreatix.cc/mcp --header "Authorization: Bearer $KREATIX_API_KEY"
```

Other agents, and sign-in without a key: [github.com/abrahimceylan/kreatix-mcp](https://github.com/abrahimceylan/kreatix-mcp).

### B: The CLI

For agents that run shell commands. Put the key in the agent's environment and the skills call [kreatix-cli](https://github.com/abrahimceylan/kreatix-cli) through npx (Node 18 or newer):

```bash
export KREATIX_API_KEY=kx_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
npx github:abrahimceylan/kreatix-cli channels
```

## The three skills

### schedule-everywhere

> "Here is our new video (link). The goal is to bring people to the shirt page before the weekend. Put it on all our pages on Friday at 18:00."

The agent reads your channels, writes one caption per platform (for example 280 characters for X, at most 30 hashtags for Instagram, a title for YouTube), asks you for the TikTok privacy and music confirmation, shows the plan, and after your yes schedules one post per channel.

### weekly-plan

> "Plan next week from these five topics, one video a day. Three of them are already on our YouTube channel."

The agent checks what is already scheduled, looks at what your own history shows, proposes days and times and says what the proposal rests on, writes the captions, and after your yes schedules the videos that exist. Topics without a video stay in the plan as videos to make.

### post-report

> "How did our pages do in the last 7 days?"

The agent calls `get_stats` and writes a short report: the headline numbers, the change against the period before, platforms, top channels, top posts and what needs attention. Periods are today, yesterday, 7, 30 or 90 days.

## What to know

- The video is a link: your own public YouTube, TikTok, Instagram or Facebook post, or a video already in your Kreatix library. Links on other sites, local files and images are not accepted through the agent. Upload those in the Kreatix app.
- A post to a TikTok channel needs your privacy choice and your agreement to TikTok's Music Usage Confirmation. The skills ask you; they do not choose for you.
- One key makes up to 120 requests a minute and schedules up to 100 posts an hour, where each channel counts as one post.
- Stats cover Instagram, Facebook, TikTok and YouTube.
- Scheduling needs an active Kreatix plan, the same as scheduling in the app.

## Examples

The [`examples`](examples) folder has one sample run per skill:

- [`examples/schedule-everywhere.md`](examples/schedule-everywhere.md)
- [`examples/weekly-plan.md`](examples/weekly-plan.md)
- [`examples/post-report.md`](examples/post-report.md)

They are samples, not live data. A script (`dev/run-examples.mjs`) follows the steps of each skill against a local mock of the Kreatix server with made-up accounts, and writes down the calls and the answers. No real account is read.

## Development

```bash
git clone https://github.com/abrahimceylan/kreatix-skills.git
cd kreatix-skills
npm test            # checks the skill format, the tool names and fields, and the samples
npm run examples    # writes examples/ again from the mock
```

There is nothing to install: the tests use Node's own test runner and the mock server in `dev/mock-server.cjs`. They never contact Kreatix.

## License

[MIT](LICENSE)
