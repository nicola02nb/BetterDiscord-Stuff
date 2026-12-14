> [!CAUTION]
> As of August 26th 2026, Discord has started suspending quest access of people caught automating quest completion.
>
> Some users have received the following system message:
>
> <img width="1091" height="238" alt="image" src="https://gist.github.com/user-attachments/assets/98474d24-3985-4986-b0f3-09fa254f4cf6" />
>
> There isn't much I can do to make the script undetected, so use it at your own risk, as you WILL get flagged by doing so.

# CompleteDiscordQuest for BetterDiscord

A BetterDiscord(BD) plugin that completes Discord quests in the background, sequentially or concurrently.

## Credits:

This is a porting for BetterDiscord of a [snippet](https://gist.github.com/aamiaa/204cd9d42013ded9faf646fae7f89fbb) made by [aamiaa](https://github.com/aamiaa).

## Settings

- **Accept Quests Automatically**.
- **Issue Consent**: required to run quests; set by the warning popup.
- **Complete Quests Sequentially**: one quest at a time; enabled by default.
- **Show Quests Badges**: show quest badges when supported.
- **Pause Game Quests While Playing**: pause Play On Desktop quests while a real game is running so your Discord game status is not overwritten; disabled by default.
- **Notify On Quest Complete**: show a notification when a quest finishes and is ready to claim; enabled by default.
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

Desktop play/stream quests require the desktop app. Streaming requires sharing a window in voice with another participant; activities require an available voice channel. Enrolled quests are checked at startup. Failed or stalled quests may be skipped until restart (stalled stream quests resume automatically when you start streaming or a viewer joins). Streaming quests always run one at a time.
