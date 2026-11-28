# Sample run: schedule-everywhere

> **Sample, not live data.** This file was produced by `node dev/run-examples.mjs`, which follows the
> steps of the skill against the mock server in `dev/mock-server.cjs`. The brands, the accounts, the post
> ids, the links and every number are made up. No real Kreatix account was read or changed. The mock's
> clock stands at 2026-12-01 09:00 UTC (12:00 in Istanbul).
>
> The tool calls and Kreatix's answers are the mock's output, copied by the script. The user's lines
> and the captions were written for this sample.

## The request

> **User:** Here is our new video: https://www.youtube.com/watch?v=sample00061. It shows one linen shirt worn three ways: open over a tee, tucked in, and tied at the waist. The goal is to bring people to the shirt page (https://example.com/linen-shirt) before the weekend. Put it on the Example Linen pages on Friday at 18:00 Istanbul time. Not on YouTube, it is there already.

The link is the user's own public YouTube video, which Kreatix accepts. The goal, the content of the video, the time and the time zone are all given, so there is nothing to ask in step 1.

## Step 2: Read the accounts

**Call** `list_channels`

```json
{}
```

**Kreatix answered:** 9 channel(s), 8 the user can post to. 1 with a page alarm. 1 must be reconnected at https://kreatix.cc/pages before anything goes out there.

| id | Platform | Name | Can post | Note |
|---|---|---|---|---|
| 101 | Instagram | Example Linen | yes |  |
| 102 | TikTok | Example Linen | yes |  |
| 103 | YouTube | Example Linen | yes |  |
| 104 | Facebook | Example Linen | yes |  |
| 105 | X | Example Linen | yes |  |
| 106 | LinkedIn | Example Linen Studio | yes |  |
| 201 | Instagram | Example Coffee | yes | must be reconnected |
| 202 | TikTok | Example Coffee | yes | alarm: dropped |
| 301 | Instagram | Example Partner | no | shown only, cannot be posted to |

Picked: the Example Linen channels the user can post to, without YouTube: 101 (Instagram), 102 (TikTok), 104 (Facebook), 105 (X), 106 (LinkedIn).

## Step 3: One caption per platform

| Platform | Caption | Characters | Limit |
|---|---|---|---|
| Instagram | One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist. Which one is yours? / The shirt is on our site, link in bio. / #linen #linenshirt #capsulewardrobe #slowfashion | 199 | 2,200 |
| TikTok | One linen shirt, three ways to wear it. Which one would you pick? #linen #linenshirt #outfitideas | 97 | 2,200 |
| Facebook | One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist. / See the shirt here: https://example.com/linen-shirt | 142 | 5,000 |
| X | One linen shirt, three ways to wear it. Which one is yours? https://example.com/linen-shirt | 91 | 280 |
| LinkedIn | We filmed one linen shirt worn three ways: open over a tee, tucked in, and tied at the waist. A short look at how one piece covers a week of outfits. / The shirt: https://example.com/linen-shirt | 193 | 3,000 |

The counts were made by the script, not by eye. The Instagram caption has 4 hashtags and no @mention, inside 30 and 20.

## Step 4: Choices only the user can make

> **Agent:** One of the channels is TikTok. Who may see the post there: everyone, friends, followers, or only you? And do you agree to TikTok's Music Usage Confirmation (https://www.tiktok.com/legal/page/global/music-usage-confirmation/en)?

> **User:** Everyone. Yes, I agree.

## Step 5: The plan

| Channel | Platform | Time | Caption starts | Extra |
|---|---|---|---|---|
| 101 | Instagram | Fri 4 Dec, 18:00 (2026-12-04T18:00:00+03:00) | One linen shirt, three ways to wear it: open over a tee, tuc |  |
| 102 | TikTok | Fri 4 Dec, 18:00 (2026-12-04T18:00:00+03:00) | One linen shirt, three ways to wear it. Which one would you  | public, music terms accepted by the user |
| 104 | Facebook | Fri 4 Dec, 18:00 (2026-12-04T18:00:00+03:00) | One linen shirt, three ways to wear it: open over a tee, tuc |  |
| 105 | X | Fri 4 Dec, 18:00 (2026-12-04T18:00:00+03:00) | One linen shirt, three ways to wear it. Which one is yours?  |  |
| 106 | LinkedIn | Fri 4 Dec, 18:00 (2026-12-04T18:00:00+03:00) | We filmed one linen shirt worn three ways: open over a tee,  |  |

> **Agent:** That makes 5 posts, one per channel. Shall I schedule them?

> **User:** Yes, schedule it.

## Step 6: Schedule, one call per platform

**Call** `schedule_post`

```json
{
  "channel_ids": [
    101
  ],
  "media_url": "https://www.youtube.com/watch?v=sample00061",
  "caption": "One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist. Which one is yours?\n\nThe shirt is on our site, link in bio.\n\n#linen #linenshirt #capsulewardrobe #slowfashion",
  "publish_at": "2026-12-04T18:00:00+03:00"
}
```

**Kreatix answered:** Scheduled on 1 channel(s) for 2026-12-04T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    102
  ],
  "media_url": "https://api.kreatix.cc/r2/videos/import-0001.mp4",
  "caption": "One linen shirt, three ways to wear it. Which one would you pick? #linen #linenshirt #outfitideas",
  "publish_at": "2026-12-04T18:00:00+03:00",
  "tiktok_privacy": "PUBLIC_TO_EVERYONE",
  "tiktok_music_confirmed": true
}
```

**Kreatix answered:** Scheduled on 1 channel(s) for 2026-12-04T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    104
  ],
  "media_url": "https://api.kreatix.cc/r2/videos/import-0001.mp4",
  "caption": "One linen shirt, three ways to wear it: open over a tee, tucked in, or tied at the waist.\n\nSee the shirt here: https://example.com/linen-shirt",
  "publish_at": "2026-12-04T18:00:00+03:00"
}
```

**Kreatix answered:** Scheduled on 1 channel(s) for 2026-12-04T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    105
  ],
  "media_url": "https://api.kreatix.cc/r2/videos/import-0001.mp4",
  "caption": "One linen shirt, three ways to wear it. Which one is yours? https://example.com/linen-shirt",
  "publish_at": "2026-12-04T18:00:00+03:00"
}
```

**Kreatix answered:** Scheduled on 1 channel(s) for 2026-12-04T15:00:00.000Z. The user sees it in Kreatix under Calendar.

**Call** `schedule_post`

```json
{
  "channel_ids": [
    106
  ],
  "media_url": "https://api.kreatix.cc/r2/videos/import-0001.mp4",
  "caption": "We filmed one linen shirt worn three ways: open over a tee, tucked in, and tied at the waist. A short look at how one piece covers a week of outfits.\n\nThe shirt: https://example.com/linen-shirt",
  "publish_at": "2026-12-04T18:00:00+03:00"
}
```

**Kreatix answered:** Scheduled on 1 channel(s) for 2026-12-04T15:00:00.000Z. The user sees it in Kreatix under Calendar.

The first answer returned the stored video as `data.media_url` (`https://api.kreatix.cc/r2/videos/import-0001.mp4`). The other calls used that link, so the video was imported once.

## Step 7: Read each answer

Every call came back with one entry in `data.scheduled` and none in `data.failed`. A check with `list_posts` (status `upcoming`) finds 5 of the 5 new post ids among the 9 waiting posts of the account:

**Kreatix answered:** 9 post(s) upcoming.

## Step 8: Report to the user

| Channel | Platform | Post id | Goes out | Status |
|---|---|---|---|---|
| 101 | Instagram | 9100 | Fri 4 Dec, 18:00 | scheduled |
| 102 | TikTok | 9101 | Fri 4 Dec, 18:00 | scheduled |
| 104 | Facebook | 9102 | Fri 4 Dec, 18:00 | scheduled |
| 105 | X | 9103 | Fri 4 Dec, 18:00 | scheduled |
| 106 | LinkedIn | 9104 | Fri 4 Dec, 18:00 | scheduled |

> **Agent:** All 5 posts are scheduled for Fri 4 Dec, 18:00 Istanbul time. They are in Kreatix under Calendar. I can move or cancel any of them while they wait.
