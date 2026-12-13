/**
 * @name VoiceUserButtons
 * @description Quickly open DMs, mute, or deafen users from the voice-call panel.
 * @version 1.0.0
 * @author nicola02nb omaw
 * @invite hFuY8DfDGK
 * @authorLink https://github.com/nicola02nb
 * @source https://github.com/nicola02nb/BetterDiscord-Stuff/tree/main/Plugins/VoiceUserButtons
*/

const config = {
    changelog: [
        { title: "New Features", type: "added", items: ["Added DM, mute, and deafen controls for voice user rows."] }
    ],
    settings: [
        { type: "switch", id: "showChatButton", name: "Show Chat Button", note: "Opens the user's DMs.", value: true },
        { type: "switch", id: "showMuteButton", name: "Show Mute Button", note: "Toggles the user's microphone audio.", value: true },
        { type: "switch", id: "showDeafenButton", name: "Show Deafen Button", note: "Toggles the user's audio and optional media locally.", value: true },
        { type: "switch", id: "muteSoundboard", name: "Mute Soundboard", note: "Include the user's soundboard in local deafen.", value: true },
        { type: "switch", id: "disableVideo", name: "Disable Video", note: "Include the user's video in local deafen.", value: true },
        {
            type: "dropdown", id: "showButtonsSelf", name: "Buttons on Your Own User", value: "display",
            note: "When enabled, the buttons open your DMs or toggle your microphone and deafen state.",
            options: [
                { label: "Display", value: "display" },
                { label: "Hide", value: "hide" },
                { label: "Disable", value: "disable" }
            ]
        },
        {
            type: "dropdown", id: "whichNameToShow", name: "Name in Tooltips", value: "both",
            options: [
                { label: "Global Name", value: "global" },
                { label: "Username", value: "username" },
                { label: "Both", value: "both" }
            ]
        }
    ]
};

const { Webpack, React, ReactDOM, ReactUtils, Data, DOM, Hooks, UI, Utils } = BdApi;
const { Stores } = Webpack;
const { MediaEngineStore, SoundboardStore, UserStore } = Stores;

const voiceUserRowSelector = '[class^="voiceUser_"], [class*=" voiceUser_"]';
const voiceUserContentSelector = ':scope > [class^="content_"], :scope > [class*=" content_"]';

const iconPaths = {
    chat: "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-3.5A8.5 8.5 0 1 1 21 11.5Z",
    mute: "M9 10V5a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0Zm-3 0a6 6 0 0 0 12 0m-6 6v5m-3 0h6",
    deafen: "M4 13v-2a8 8 0 0 1 16 0v2M4 13h3v7H6a2 2 0 0 1-2-2v-5Zm16 0h-3v7h1a2 2 0 0 0 2-2v-5Z"
};

module.exports = class VoiceUserButtons {
    constructor(meta) {
        this.meta = meta;
        this.enabled = false;
        this.settings = Object.fromEntries(config.settings.map(({ id, value }) => [id, Data.load(meta.name, id) ?? value]));
        this.settingsStore = new Utils.Store();
        this.stores = [this.settingsStore, UserStore, MediaEngineStore, SoundboardStore].filter(Boolean);
        this.voiceRows = new Map();
    }

    getSettingsPanel() {
        return UI.buildSettingsPanel({
            settings: config.settings.map(setting => ({ ...setting, value: this.settings[setting.id] })),
            onChange: (_category, id, value) => {
                Data.save(this.meta.name, id, value);
                this.settings = { ...this.settings, [id]: value };
                this.settingsStore.emitChange();
            }
        });
    }

    showChangelog() {
        const savedVersion = Data.load(this.meta.name, "version");
        if (savedVersion !== this.meta.version) {
            UI.showChangelogModal({ title: this.meta.name, subtitle: this.meta.version, changes: config.changelog });
            Data.save(this.meta.name, "version", this.meta.version);
        }
    }

    start() {
        this.showChangelog();
        this.mediaActions = Webpack.getByKeys("toggleSelfMute", "toggleSelfDeaf", "toggleLocalMute", { searchExports: true });
        this.channelActions = Webpack.getByKeys("openPrivateChannel", { searchExports: true });
        this.transitionTo = Webpack.getByStrings("transitionTo - Transitioning to", { searchExports: true });

        DOM.addStyle(this.meta.name, `
            .voice-user-buttons-mount {
                display: inline-flex;
                flex: 0 0 auto;
                align-items: center;
                margin-inline: 4px;
            }
            .voice-user-buttons-mount:empty {
                display: none;
            }
            .voice-user-buttons {
                display: inline-flex;
                flex: 0 0 auto;
                align-items: center;
                align-self: center;
                gap: 2px;
                color: var(--text-default, var(--text-normal, inherit));
            }
            .voice-user-buttons button {
                display: grid;
                place-items: center;
                width: 22px;
                height: 22px;
                padding: 0;
                border: 0;
                border-radius: 4px;
                background: transparent;
                color: inherit;
                cursor: pointer;
            }
            .voice-user-buttons button:where(:hover:not(:disabled)) {
                background: var(--background-modifier-hover);
                color: var(--interactive-text-hover, var(--interactive-hover, inherit));
            }
            .voice-user-buttons button.voice-user-button-active {
                color: var(--status-danger, var(--text-danger, inherit));
            }
            .voice-user-buttons button:disabled {
                opacity: 0.4;
                cursor: default;
            }
        `);

        this.enabled = true;
        const app = document.getElementById("app-mount") ?? document.body;
        this.voiceRowObserver = new MutationObserver(records => this.onVoiceRowsChanged(records));
        this.voiceRowObserver.observe(app, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
        app.querySelectorAll(voiceUserRowSelector).forEach(row => this.mountVoiceRow(row));
    }

    stop() {
        this.enabled = false;
        this.voiceRowObserver?.disconnect();
        for (const row of this.voiceRows.keys()) this.unmountVoiceRow(row);
        DOM.removeStyle(this.meta.name);
    }

    onVoiceRowsChanged(records) {
        const rows = new Set();
        for (const { target, addedNodes } of records) {
            const row = target.closest?.(voiceUserRowSelector);
            if (row) rows.add(row);
            for (const node of addedNodes) {
                if (!(node instanceof HTMLElement)) continue;
                if (node.matches(voiceUserRowSelector)) rows.add(node);
                for (const child of node.querySelectorAll(voiceUserRowSelector)) rows.add(child);
            }
        }

        for (const row of this.voiceRows.keys()) {
            if (!row.isConnected || !row.matches(voiceUserRowSelector)) this.unmountVoiceRow(row);
        }
        for (const row of rows) {
            if (row.isConnected) this.mountVoiceRow(row);
        }
    }

    mountVoiceRow(row) {
        // The connected row owns the participant even when its DOM has already rendered.
        let fiber = ReactUtils.getInternalInstance(row);
        while (fiber && (fiber.elementType?.displayName ?? fiber.type?.displayName) !== "ConnectedVoiceUser") {
            fiber = fiber.return;
        }
        const { user, collapsed } = fiber?.memoizedProps ?? {};
        if (!user?.id || collapsed) {
            this.unmountVoiceRow(row);
            return;
        }

        const target = row.querySelector(voiceUserContentSelector) ?? row;
        let mount = this.voiceRows.get(row);
        if (mount?.host.parentElement !== target) {
            this.unmountVoiceRow(row);
            const host = document.createElement("span");
            host.className = "voice-user-buttons-mount";
            target.append(host);
            mount = { host, root: ReactDOM.createRoot(host) };
            this.voiceRows.set(row, mount);
        }
        if (mount.user !== user) {
            mount.user = user;
            mount.root.render(React.createElement(this.VoiceUserButtons, { user }));
        }
    }

    unmountVoiceRow(row) {
        const mount = this.voiceRows.get(row);
        if (!mount) return;
        this.voiceRows.delete(row);
        mount.root.unmount();
        mount.host.remove();
    }

    getVoiceState(userId) {
        const isSelf = userId === UserStore?.getCurrentUser()?.id;
        if (isSelf) {
            return {
                isSelf,
                muted: Boolean(MediaEngineStore?.isSelfMute?.()),
                deafened: Boolean(MediaEngineStore?.isSelfDeaf?.())
            };
        }

        const muted = Boolean(MediaEngineStore?.isLocalMute?.(userId));
        const soundboardMuted = Boolean(SoundboardStore?.isLocalSoundboardMuted?.(userId));
        const videoDisabled = Boolean(MediaEngineStore?.isLocalVideoDisabled?.(userId));
        const deafened = muted && (!this.settings.muteSoundboard || soundboardMuted) && (!this.settings.disableVideo || videoDisabled);
        return { isSelf, muted, soundboardMuted, videoDisabled, deafened };
    }

    toggleLocalDeafen(userId) {
        const { muted, soundboardMuted, videoDisabled, deafened } = this.getVoiceState(userId);
        const next = !deafened;
        if (muted !== next) this.mediaActions.toggleLocalMute(userId);
        if (this.settings.muteSoundboard && soundboardMuted !== next) this.mediaActions.toggleLocalSoundboardMute(userId);
        if (this.settings.disableVideo && videoDisabled !== next) {
            this.mediaActions.setDisableLocalVideo(userId, next ? "DISABLED" : "ENABLED", "default");
        }
    }

    VoiceUserButtons = ({ user }) => {
        const { enabled, settings, isSelf, muted, deafened } = Hooks.useStateFromStores(
            this.stores,
            () => ({ enabled: this.enabled, settings: this.settings, ...this.getVoiceState(user.id) }),
            [user.id],
            true
        );

        if (!enabled || (isSelf && settings.showButtonsSelf === "hide")) return null;
        if (!settings.showChatButton && !settings.showMuteButton && !settings.showDeafenButton) return null;

        const username = `@${user.username}`;
        let name = username;
        if (user.globalName && settings.whichNameToShow === "global") name = user.globalName;
        if (user.globalName && settings.whichNameToShow === "both") name = `${user.globalName} / ${username}`;

        const actionTarget = isSelf ? "yourself" : name;
        const disabled = isSelf && settings.showButtonsSelf === "disable";
        const canChat = isSelf ? typeof this.transitionTo === "function" : typeof this.channelActions?.openPrivateChannel === "function";
        const canMute = typeof MediaEngineStore?.[isSelf ? "isSelfMute" : "isLocalMute"] === "function"
            && typeof this.mediaActions?.[isSelf ? "toggleSelfMute" : "toggleLocalMute"] === "function";
        const canMuteSoundboard = typeof SoundboardStore?.isLocalSoundboardMuted === "function"
            && typeof this.mediaActions?.toggleLocalSoundboardMute === "function";
        const canDisableVideo = typeof MediaEngineStore?.isLocalVideoDisabled === "function"
            && typeof this.mediaActions?.setDisableLocalVideo === "function";
        const canDeafen = isSelf
            ? typeof MediaEngineStore?.isSelfDeaf === "function" && typeof this.mediaActions?.toggleSelfDeaf === "function"
            : canMute && (!settings.muteSoundboard || canMuteSoundboard) && (!settings.disableVideo || canDisableVideo);

        return React.createElement("div", { className: "voice-user-buttons" },
            settings.showChatButton && React.createElement(this.VoiceButton, {
                icon: "chat", text: isSelf ? "Navigate to DMs" : `Open DMs with ${name}`, disabled: disabled || !canChat,
                onClick: () => isSelf ? this.transitionTo("/users/@me/") : this.channelActions.openPrivateChannel({ recipientIds: [user.id], navigateToChannel: true })
            }),
            settings.showMuteButton && React.createElement(this.VoiceButton, {
                icon: "mute", text: `${muted ? "Unmute" : "Mute"} ${actionTarget}`, active: muted, disabled: disabled || !canMute,
                onClick: () => isSelf ? this.mediaActions.toggleSelfMute() : this.mediaActions.toggleLocalMute(user.id)
            }),
            settings.showDeafenButton && React.createElement(this.VoiceButton, {
                icon: "deafen", text: `${deafened ? "Undeafen" : "Deafen"} ${actionTarget}`, active: deafened, disabled: disabled || !canDeafen,
                onClick: () => isSelf ? this.mediaActions.toggleSelfDeaf() : this.toggleLocalDeafen(user.id)
            })
        );
    };

    VoiceButton = ({ icon, text, disabled, active, onClick }) => {
        const button = React.useRef(null);
        const tooltip = React.useRef(null);

        React.useLayoutEffect(() => {
            // Attach to the button so tooltips work outside Discord's React tree.
            const instance = tooltip.current ??= UI.createTooltip(button.current, text);
            instance.labelElement.textContent = text;
            instance.disabled = disabled;
            if (disabled) instance.hide();
            else if (instance.active) instance.centerHorizontally();
        }, [text, disabled]);

        React.useLayoutEffect(() => () => {
            const instance = tooltip.current;
            instance.disabled = true;
            instance.hide();
            instance.observer?.disconnect();
            instance.observer = undefined;
        }, []);

        return React.createElement("button", {
            ref: button,
            type: "button",
            className: active ? "voice-user-button-active" : undefined,
            "aria-label": text,
            disabled,
            onFocus: event => {
                if (!disabled && event.currentTarget.matches(":focus-visible")) tooltip.current?.show();
            },
            onBlur: () => tooltip.current?.hide(),
            onClick: event => {
                event.preventDefault();
                event.stopPropagation();
                if (this.enabled && !disabled) onClick();
            }
        }, React.createElement("svg", {
            width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2,
            strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true
        }, React.createElement("path", { d: iconPaths[icon] }), active && React.createElement("path", { d: "M3 3l18 18" })));
    };
};
