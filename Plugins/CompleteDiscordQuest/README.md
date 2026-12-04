> [!CAUTION]
> ⚠️ As of April 7th 2026, Discord has expressed their intent to crack down on automating quest completion. Use at your own risk; automated completion may be flagged.

# CompleteDiscordQuest for BetterDiscord

A BetterDiscord(BD) plugin that completes Discord quests in the background, sequentially or concurrently.

## Credits:

This is a porting for BetterDiscord of a [snippet](https://gist.github.com/aamiaa/204cd9d42013ded9faf646fae7f89fbb) made by [aamiaa](https://github.com/aamiaa).

## Settings

- **Accept Quests Automatically**.
- **Issue Consent**: required to run quests; set by the warning popup.
- **Complete Quests Sequentially**: one quest at a time; enabled by default.
- **Show Quests Badges**: show quest badges when supported.
- **Quest Menu Filter**: remember and apply your preferred sort order in the Quests menu.

### Quest Type Filters

- **Videos**.
- **Play On Desktop**.
- **Streaming**.
- **Activities**.

### Quest Rewards Filters

- **Reward Codes**.
- **In Game (Quests)**.
- **Collectibles (Decorations)**.
- **Virtual Currency (Orbs)**.
- **Fractional Premium**.

Desktop play/stream quests require the desktop app. Streaming requires sharing a window in voice with another participant; activities require an available voice channel. Enrolled quests are checked at startup. Failed or stalled quests may be skipped until restart. Streaming quests always run one at a time.
