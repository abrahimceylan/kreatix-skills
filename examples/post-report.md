# Sample run: post-report

> **Sample, not live data.** This file was produced by `node dev/run-examples.mjs`, which follows the
> steps of the skill against the mock server in `dev/mock-server.cjs`. The brands, the accounts, the post
> ids, the links and every number are made up. No real Kreatix account was read or changed. The mock's
> clock stands at 2026-12-01 09:00 UTC (12:00 in Istanbul).
>
> The tool calls and Kreatix's answers are the mock's output, copied by the script. The user's lines
> and the captions were written for this sample.

## The request

> **User:** How did our pages do in the last 7 days? Tell me if something needs fixing too.

## Step 1: The period

"The last 7 days" is the period `7d`.

## Step 2: Get the numbers

**Call** `get_stats`

```json
{
  "period": "7d"
}
```

**Kreatix answered:** Views 186300, follower change 412, followers 100864 (7d). Instagram, Facebook, TikTok, YouTube and Pinterest are measured (Pinterest fills in a day about two days later); X and LinkedIn have no numbers.

The data of this answer, as Kreatix returned it:

```json
{
  "period": "7d",
  "window": {
    "start": "2026-11-25",
    "end": "2026-12-01",
    "timezone": "Europe/Istanbul"
  },
  "totals": {
    "followers": 100864,
    "follower_change": 412,
    "views": 186300,
    "likes": 9210,
    "comments": 640,
    "engagement_rate_pct": 5.29
  },
  "previous": {
    "views": 151900,
    "likes": 7480,
    "comments": 512,
    "follower_change": 298
  },
  "by_platform": {
    "tiktok": {
      "views": 121400,
      "likes": 6630,
      "posts": 9
    },
    "instagram": {
      "views": 41800,
      "likes": 1920,
      "posts": 8
    },
    "youtube": {
      "views": 15600,
      "likes": 470,
      "posts": 4
    },
    "facebook": {
      "views": 7500,
      "likes": 190,
      "posts": 4
    }
  },
  "top_channels": [
    {
      "channel_id": 102,
      "platform": "tiktok",
      "name": "Example Linen",
      "views": 104900,
      "likes": 5980,
      "posts": 5
    },
    {
      "channel_id": 101,
      "platform": "instagram",
      "name": "Example Linen",
      "views": 38200,
      "likes": 1810,
      "posts": 5
    },
    {
      "channel_id": 202,
      "platform": "tiktok",
      "name": "Example Coffee",
      "views": 16500,
      "likes": 650,
      "posts": 4
    },
    {
      "channel_id": 103,
      "platform": "youtube",
      "name": "Example Linen",
      "views": 15600,
      "likes": 470,
      "posts": 4
    },
    {
      "channel_id": 104,
      "platform": "facebook",
      "name": "Example Linen",
      "views": 7500,
      "likes": 190,
      "posts": 4
    },
    {
      "channel_id": 201,
      "platform": "instagram",
      "name": "Example Coffee",
      "views": 3600,
      "likes": 110,
      "posts": 3
    }
  ],
  "top_posts": [
    {
      "channel_id": 102,
      "platform": "tiktok",
      "channel": "example_linen",
      "caption": "Three ways to wear one linen shirt.",
      "url": "https://www.tiktok.com/@example_linen/video/7000000000000000001",
      "views_in_period": 61200,
      "likes_in_period": 3710
    },
    {
      "channel_id": 102,
      "platform": "tiktok",
      "channel": "example_linen",
      "caption": "How we wash linen so it lasts.",
      "url": "https://www.tiktok.com/@example_linen/video/7000000000000000002",
      "views_in_period": 28400,
      "likes_in_period": 1490
    },
    {
      "channel_id": 101,
      "platform": "instagram",
      "channel": "example_linen",
      "caption": "Three ways to wear one linen shirt.",
      "url": "https://www.instagram.com/reel/SAMPLE00001/",
      "views_in_period": 19900,
      "likes_in_period": 980
    },
    {
      "channel_id": 103,
      "platform": "youtube",
      "channel": "examplelinen",
      "caption": "How we wash linen so it lasts.",
      "url": "https://www.youtube.com/watch?v=sample00001",
      "views_in_period": 9800,
      "likes_in_period": 310
    },
    {
      "channel_id": 202,
      "platform": "tiktok",
      "channel": "example_coffee",
      "caption": "Slow pour, start to finish.",
      "url": "https://www.tiktok.com/@example_coffee/video/7000000000000000003",
      "views_in_period": 8700,
      "likes_in_period": 350
    }
  ],
  "last_updated": "2026-12-01T08:00:00.000Z"
}
```

The user also asked what needs fixing, so the two optional reads follow.

**Call** `list_posts`

```json
{
  "status": "failed"
}
```

**Kreatix answered:** 1 post(s) failed in the last 30 days.

**Call** `list_channels`

```json
{}
```

**Kreatix answered:** 9 channel(s), 8 the user can post to. 1 with a page alarm. 1 must be reconnected at https://kreatix.cc/pages before anything goes out there.

## Step 3: The report

Every figure below is copied from the answers above, or is a difference or percentage computed from two of them by the script.

---

## Last 7 days (25 Nov to 1 Dec, numbers updated Tue 1 Dec, 11:00 Istanbul time)

|  | This period | Period before | Change |
|---|---|---|---|
| Views | 186,300 | 151,900 | +22.6% |
| Likes | 9,210 | 7,480 | +23.1% |
| Comments | 640 | 512 | +25.0% |
| Follower change | 412 | 298 | +38.3% |

Followers now: 100,864. Engagement rate: 5.29%.

**By platform**

| Platform | Views | Likes | Posts |
|---|---|---|---|
| TikTok | 121,400 | 6,630 | 9 |
| Instagram | 41,800 | 1,920 | 8 |
| YouTube | 15,600 | 470 | 4 |
| Facebook | 7,500 | 190 | 4 |

**Top channels**

| Channel | Platform | Views | Likes | Posts |
|---|---|---|---|---|
| Example Linen | TikTok | 104,900 | 5,980 | 5 |
| Example Linen | Instagram | 38,200 | 1,810 | 5 |
| Example Coffee | TikTok | 16,500 | 650 | 4 |
| Example Linen | YouTube | 15,600 | 470 | 4 |
| Example Linen | Facebook | 7,500 | 190 | 4 |

**Top posts**

| Post | Channel | Views in the period | Link |
|---|---|---|---|
| Three ways to wear one linen shirt. | TikTok @example_linen | 61,200 | https://www.tiktok.com/@example_linen/video/7000000000000000001 |
| How we wash linen so it lasts. | TikTok @example_linen | 28,400 | https://www.tiktok.com/@example_linen/video/7000000000000000002 |
| Three ways to wear one linen shirt. | Instagram @example_linen | 19,900 | https://www.instagram.com/reel/SAMPLE00001/ |

**Needs attention**

- Post 9006 on Instagram @example_coffee failed (Mon 30 Nov, 12:00): The page's login expired. Reconnect it at https://kreatix.cc/pages.
- Example Coffee (Instagram, channel 201) must be reconnected before anything goes out there.
- Example Coffee (TikTok, channel 202) has a page alarm: dropped.

Measured: Instagram, Facebook, TikTok, YouTube, Pinterest. Not measured: X, LinkedIn. Days are Istanbul calendar days.

Observations: TikTok brought 121,400 of the 186,300 views (65.2%). The most viewed post had 61,200 views in the period. These follow from the figures above; the numbers do not say why.
