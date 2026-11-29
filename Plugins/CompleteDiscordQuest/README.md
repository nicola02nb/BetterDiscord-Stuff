> [!CAUTION]
> As of April 7th 2026, Discord has expressed their intent to crack down on automating quest completion.
> 
> Some users have received the following system message:
> 
> <img width="836" height="272" alt="574947159-6b439f4b-4381-4524-8540-b6a4777a80d0" src="https://github.com/user-attachments/assets/db4c7641-dd57-412e-a625-f39a363f2138" />
> 
> There isn't much I can do to make the script undetected, so use it at your own risk, as you most likely WILL get flagged by doing so.

# CompleteDiscordQuest for BetterDiscord

A BetterDiscord(BD) plugin that completes you multiple discord quests in background simultaneously.

## Credits:

This is a porting for BetterDiscord of a [snippet](https://gist.github.com/aamiaa/204cd9d42013ded9faf646fae7f89fbb) made by [aamiaa](https://github.com/aamiaa).

## Features:

- **Accept Quests Automatically**: 
  - Whether to accept available quests automatically.
- **Complete Quests Sequentially**:
  - Complete one quest at a time (enabled by default), or allow concurrent tasks. Streaming quests run one at a time because Discord exposes a single active stream.
  - Already enrolled quests are checked as soon as the plugin starts.
- **UI Elements**:
  - Whether to show badges on the quests button when the matching Discord component is available.
- **Quest Type Filters**:
  - Whether to farm video quests automatically, including mobile video quests.
  - Whether to farm desktop games quests automatically.
  - Whether to farm streaming quests automatically.
  - Whether to farm activities quests automatically.
- **Quest Rewards Filters**:
  - Whether to farm reward codes automatically.
  - Whether to farm in-game quests automatically.
  - Whether to farm discord user appearance decorations automatically.
  - Whether to farm orbs automatically.
  - Whether to farm fractional premium automatically.

Desktop play and stream quests require the Discord desktop app. Stream quests also require streaming a window in a voice channel with at least one other participant. Activity quests require an available private or guild voice channel.

Stopping the plugin cancels pending waits and retries, removes heartbeat listeners, and restores activity store methods. Quests that fail permanently or stop reporting desktop/stream progress are skipped until the plugin is restarted so the queue can continue. Discord may change its internal modules; unavailable optional UI features are skipped, while missing core modules produce a startup error.
