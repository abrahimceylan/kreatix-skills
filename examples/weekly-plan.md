# Sample run: weekly-plan

> **Sample, not live data.** This file was produced by `node dev/run-examples.mjs`, which follows the
> steps of the skill against the mock server in `dev/mock-server.cjs`. The brands, the accounts, the post
> ids, the links and every number are made up. No real Kreatix account was read or changed. The mock's
> clock stands at 2026-12-01 09:00 UTC (12:00 in Istanbul).
>
> The tool calls and Kreatix's answers are the mock's output, copied by the script. The user's lines
> and the captions were written for this sample.

## The request

> **User:** Plan next week (Monday 7 December on, Istanbul time) for Example Linen, one short video a day from Monday to Friday. Topics: how we wash linen, ironing or not, packing a linen shirt, linen in winter, one shirt three outfits. Three of them are already public Shorts on our YouTube channel: washing (https://www.youtube.com/shorts/sample00071), packing (https://www.youtube.com/shorts/sample00072) and three outfits (https://www.youtube.com/shorts/sample00073). Post them on the other pages of the group. TikTok: public, and I agree to the Music Usage Confirmation.

## Step 2: Read what is there

**Call** `list_groups`

```json
{}
```

**Kreatix answered:** 2 group(s).

The group "Example Linen" has 4 channels: 101 (Instagram), 102 (TikTok), 103 (YouTube), 104 (Facebook). The Shorts are on YouTube already, so the targets are 101 (Instagram), 102 (TikTok), 104 (Facebook).

**Call** `list_posts`

```json
{
  "status": "upcoming",
  "limit": 100
}
```

**Kreatix answered:** 4 post(s) upcoming.

On the target channels 3 post(s) are waiting (9007 on channel 104, Tue 1 Dec, 11:58; 9001 on channel 101, Wed 2 Dec, 12:00; 9002 on channel 102, Wed 2 Dec, 12:00), none of them in the week of 7 December. No slot of the plan is taken.

**Call** `get_stats`

```json
{
  "period": "30d"
}
```

**Kreatix answered:** Views 763830, follower change 1689, followers 100864 (30d). Instagram, Facebook, TikTok, YouTube and Pinterest are measured (Pinterest fills in a day about two days later); X and LinkedIn have no numbers.

**Call** `list_posts`

```json
{
  "status": "published",
  "limit": 100
}
```

**Kreatix answered:** 2 post(s) published in the last 30 days.

## Step 3: Days and times

The user gave the days (Monday to Friday) but no hour. The account's history is too thin to read an hour from: `list_posts` shows 2 published post(s) in the last 30 days (9004, Sun 29 Nov, 12:00; 9005, Sat 28 Nov, 12:00), and `get_stats` lists top posts without their posting times. So this is the plain spread: one fixed hour a day.

> **Agent:** I do not have enough history to tell which hour works for these pages: only 2 published posts in the last 30 days. I suggest 18:00 every day as a starting point, not as a measured result. Is that fine?

> **User:** 18:00 is fine.

## Step 4: The plan

| Day and time | Topic | Caption | Characters | Channels | Video |
|---|---|---|---|---|---|
| Mon 7 Dec, 18:00 | How we wash linen so it lasts | Cold water, mild soap, no dryer. How we wash linen so it lasts for years. #linen #laundrytips | 93 | 101, 102, 104 | https://www.youtube.com/shorts/sample00071 |
| Tue 8 Dec, 18:00 | Ironing or not | (written when the video exists) |  |  | to make |
| Wed 9 Dec, 18:00 | Packing a linen shirt without creases | Roll, do not fold. Packing a linen shirt so it comes out of the bag ready to wear. #linen #packingtips | 102 | 101, 102, 104 | https://www.youtube.com/shorts/sample00072 |
| Thu 10 Dec, 18:00 | Linen in winter | (written when the video exists) |  |  | to make |
| Fri 11 Dec, 18:00 | One shirt, three outfits | One linen shirt, three outfits for the week. Which one is yours? #linen #outfitideas | 84 | 101, 102, 104 | https://www.youtube.com/shorts/sample00073 |

One caption per video, each inside 280 characters so it would also fit X. None has more than 3 hashtags.

## Step 5: The user says yes

> **Agent:** Three rows have a video and can be scheduled now: 3 videos on 3 channels, 9 posts. Tuesday and Thursday wait for their videos; nothing is posted in their place. Shall I schedule the three?

> **User:** Yes.

## Step 6: Schedule the rows that have a video

**Call** `schedule_post`

```json
{
  "channel_ids": [
    101,
    102,
    104
  ],
  "media_url": "https://www.youtube.com/shorts/sample00071",
  "caption": "Cold water, mild soap, no dryer. How we wash linen so it lasts for years. #linen #laundrytips",
  "publish_at": "2026-12-07T18:00:00+03:00",
  "tiktok_privacy": "PUBLIC_TO_EVERYONE",
  "tiktok_music_confirmed": true
}
```

**Kreatix answered:** Scheduled on 3 channel(s) for 2026-12-07T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    101,
    102,
    104
  ],
  "media_url": "https://www.youtube.com/shorts/sample00072",
  "caption": "Roll, do not fold. Packing a linen shirt so it comes out of the bag ready to wear. #linen #packingtips",
  "publish_at": "2026-12-09T18:00:00+03:00",
  "tiktok_privacy": "PUBLIC_TO_EVERYONE",
  "tiktok_music_confirmed": true
}
```

**Kreatix answered:** Scheduled on 3 channel(s) for 2026-12-09T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    101,
    102,
    104
  ],
  "media_url": "https://www.youtube.com/shorts/sample00073",
  "caption": "One linen shirt, three outfits for the week. Which one is yours? #linen #outfitideas",
  "publish_at": "2026-12-11T18:00:00+03:00",
  "tiktok_privacy": "PUBLIC_TO_EVERYONE",
  "tiktok_music_confirmed": true
}
```

**Kreatix answered:** Scheduled on 3 channel(s) for 2026-12-11T15:00:00.000Z. The user sees it in Kreatix under Calendar.

## Step 7: Report to the user

| Day and time | Topic | Result | Post ids |
|---|---|---|---|
| Mon 7 Dec, 18:00 | How we wash linen so it lasts | scheduled on 3 channel(s) | 9100 (Instagram), 9101 (TikTok), 9102 (Facebook) |
| Tue 8 Dec, 18:00 | Ironing or not | waits for a video |  |
| Wed 9 Dec, 18:00 | Packing a linen shirt without creases | scheduled on 3 channel(s) | 9103 (Instagram), 9104 (TikTok), 9105 (Facebook) |
| Thu 10 Dec, 18:00 | Linen in winter | waits for a video |  |
| Fri 11 Dec, 18:00 | One shirt, three outfits | scheduled on 3 channel(s) | 9106 (Instagram), 9107 (TikTok), 9108 (Facebook) |

> **Agent:** Monday, Wednesday and Friday are scheduled and are in Kreatix under Calendar. Send me the links for "Ironing or not" and "Linen in winter" when the videos are public and I will add them for Tuesday and Thursday. I can move or cancel any waiting post.
