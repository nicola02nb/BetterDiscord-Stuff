# BetterTTS for BetterDiscord 🗣️

A BetterDiscord(BD) plugin that reads messages and voice channel join/leave announcements aloud using customizable TTS voices.

## Settings

- **Enable TTS**.
- **Enable /tts Command**.
- **Enable User Announcement**.
- **Enable Message Reading**.
- **Own Messages/Announcements**: `None` / `Messages` / `Announcements` / `Both`.

### TTS Message Sources

- **Channels where TTS should Read**: `Never` / `All Channels` / `Focused Channel` / `Connected Channel` / `Focused Server Channels` / `Connected Server Channels`.
- **Ignore TTS when in Voice Channel**: `None` / `Subscribed` / `Focused/Connected` / `All`.
- **Subscribed Channels**: unsubscribe from saved channels.
- **Subscribed Servers**: unsubscribe from saved servers.

### Message Reading Settings

- **Channel Info Reading**: `None` / `Subscribed` / `Focused/Connected` / `All`.
- **Enables Prepending Server Name Before Messages Reading**.
- **Enables Prepending Channel Name Before Messages Reading**.
- **Enables Prepending Usernames Before Messages Reading**.
- **Usernames Reading**: `Default` / `Username` / `Display Name` / `Friend Name` / `Server Name`.
- **Message Links Reading**: `Remove Links` / `Read Only Domain` / `Sobstitute With word URL` / `Keep URL`.
- **Enables Reading Messages Spoilers**.

### TTS Voice Source

- **TTS Source**: [`Discord`](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) / [`StreamElements`](https://api.streamelements.com/kappa/v2/speech) / [`TikTok`](https://tiktok-tts.weilnet.workers.dev/api/generation).
- **Voice for TTS**: voices available for the selected source.
- **StreamElements API Key**: required for StreamElements; use your [Overlay Token](https://streamelements.com/dashboard/account/channels).

### Message Block Filters

- **Muted Users**: unmute saved users.
- **Block Blocked Users**.
- **Block Ignored Users**.
- **Block Not Friend Users**.
- **Block Muted Channels**.
- **Block Muted Guilds**.

### TTS Audio Settings

- **TTS Volume**: `0%`–`100%`.
- **TTS Speech Rate**: `0.1x`–`2x`.
- **Play TTS Preview**: enter text and play/stop a preview.
- **Delay Between messages (ms)**: delay in `ms`; synchronous messages only.

### Text Replacer

- **Rules**: select and remove regex rules.
- **Add Rule**: add a regex and replacement text.

### Keybinds

- **Toggle TTS**: keyboard shortcut.

Subscribe to channels/servers and mute users through their context menus. `/tts` plays only in the viewed channel and respects block filters and the `Focused/Connected` voice ignore setting.
