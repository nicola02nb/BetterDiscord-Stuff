/**
 * @name VoiceUserButtons
 * @description Quickly open DMs, mute, or deafen users from the voice-call panel.
 * @version 1.0.1
 * @author nicola02nb omaw
 * @invite hFuY8DfDGK
 * @authorLink https://github.com/nicola02nb
 * @source https://github.com/nicola02nb/BetterDiscord-Stuff/tree/main/Plugins/VoiceUserButtons
*/

const config = {
    changelog: [
        { title: "Improvements", type: "improved", items: ["Updated the DM, mute, and deafen buttons with filled icons."] },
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

function ChatIcon({ className, width = 24, height = width }) {
    return React.createElement("svg", {
        className, width, height, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true
    }, React.createElement("path", {
        d: "M12 22a10 10 0 1 0-8.45-4.64c.13.19.11.44-.04.61l-2.06 2.37A1 1 0 0 0 2.2 22H12Z"
    }));
}

function MuteIcon({ className, width = 24, height = width, active }) {
    const maskId = React.useId();
    return React.createElement("svg", {
        className, width, height, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true
    },
        active && React.createElement("mask", { id: maskId, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 24, height: 24 },
            React.createElement("rect", { width: 24, height: 24, fill: "white" }),
            React.createElement("path", {
                fill: "black",
                d: `M19.249 0.512 L0.628 19.27
                    C0.628 19.27 -1.93 21.969 0.045 23.954
                    C2.2 26.12 4.787 23.402 4.787 23.402 L23.408 4.644
                    C23.408 4.644 26.72 1.36 24.649 -0.622
                    C22.591 -2.591 19.249 0.512 19.249 0.512 Z`
            }),
            React.createElement("rect", { x: 17.68, y: 8.2, width: 2.24, height: 2.96, fill: "white" })
        ),
        React.createElement("g", { mask: active ? `url(#${maskId})` : undefined },
            React.createElement("path", {
                d: `M16 5.96 C16 3.751 14.209 1.96 12 1.96 C9.791 1.96 8 3.751 8 5.96 L8 9.92
                    C8 12.129 9.791 13.92 12 13.92 C14.209 13.92 16 12.129 16 9.92 Z`
            }),
            React.createElement("path", {
                d: "M19 9.92 C19 13.786 15.866 16.92 12 16.92 C8.134 16.92 5 13.786 5 9.92",
                fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round"
            }),
            React.createElement("rect", { x: 11, y: 16.42, width: 2, height: 5, rx: 0.5 }),
            React.createElement("rect", { x: 8, y: 19.92, width: 8, height: 2, rx: 1 })
        ),
        active && React.createElement("path", {
            d: "M2 22 L22 2", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round"
        })
    );
}

function DeafenIcon({ className, width = 24, height = width, active }) {
    const maskId = React.useId();
    return React.createElement("svg", {
        className, width, height, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true
    },
        active && React.createElement("mask", { id: maskId, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 24, height: 24 },
            React.createElement("rect", { width: 24, height: 24, fill: "white" }),
            React.createElement("path", {
                fill: "black",
                d: `M19.539 0.052 L0.173 19.561
                    C0.173 19.561 -2.487 22.368 -0.433 24.433
                    C1.808 26.685 4.499 23.858 4.499 23.858 L23.864 4.35
                    C23.864 4.35 27.309 0.934 25.155 -1.127
                    C23.015 -3.175 19.539 0.052 19.539 0.052 Z`
            })
        ),
        React.createElement("path", {
            fillRule: "evenodd", clipRule: "evenodd", mask: active ? `url(#${maskId})` : undefined,
            d: `M3.68 12 C3.68 7.405 7.405 3.68 12 3.68 C16.595 3.68 20.32 7.405 20.32 12
                C20.32 12.721 20.272 13.414 20.168 14.08 L18.24 14.08
                C17.258 14.08 16.334 14.543 15.744 15.328 L13.692 18.063
                C13.204 18.714 13.077 19.567 13.356 20.331 C13.965 22.005 16.042 22.999 17.701 21.797
                C21.193 19.269 22.4 15.815 22.4 12 C22.4 6.256 17.744 1.6 12 1.6 C6.256 1.6 1.6 6.256 1.6 12
                C1.6 15.815 2.807 19.269 6.299 21.797 C7.958 22.999 10.035 22.005 10.644 20.331
                C10.923 19.567 10.796 18.714 10.308 18.063 L8.256 15.328
                C7.666 14.543 6.742 14.08 5.76 14.08 L3.832 14.08 C3.728 13.414 3.68 12.721 3.68 12 Z`
        }),
        active && React.createElement("path", {
            d: "M2 22 L22 2", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round"
        })
    );
}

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
                margin-inline: 2px;
            }
            .voice-user-buttons-mount:empty {
                display: none;
            }
            @media (hover: hover) {
                :where(${voiceUserRowSelector}):not(:hover, :focus-visible, :has(:focus-visible)) .voice-user-buttons-mount {
                    inline-size: 0;
                    margin-inline: 0;
                    overflow: clip;
                    opacity: 0;
                    pointer-events: none;
                }
            }
            .voice-user-buttons {
                display: inline-flex;
                flex: 0 0 auto;
                align-items: center;
                align-self: center;
                color: var(--text-default, var(--text-normal, inherit));
            }
            .voice-user-buttons button {
                display: grid;
                place-items: center;
                width: 16px;
                height: 22px;
                padding: 0;
                border: 0;
                background: transparent;
                color: var(--channels-default);
                cursor: pointer;
            }
            .voice-user-buttons button + button {
                margin-inline-start: 1px;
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
        else if (target.lastElementChild !== mount.host) {
            // Discord can append status icons after the controls have mounted.
            if (typeof target.moveBefore === "function") target.moveBefore(mount.host, null);
            else target.append(mount.host);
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
                icon: ChatIcon, text: isSelf ? "Navigate to DMs" : `Open DMs with ${name}`, disabled: disabled || !canChat,
                onClick: () => isSelf ? this.transitionTo("/users/@me/") : this.channelActions.openPrivateChannel({ recipientIds: [user.id], navigateToChannel: true })
            }),
            settings.showMuteButton && React.createElement(this.VoiceButton, {
                icon: MuteIcon, text: `${muted ? "Unmute" : "Mute"} ${actionTarget}`, active: muted, disabled: disabled || !canMute,
                onClick: () => isSelf ? this.mediaActions.toggleSelfMute() : this.mediaActions.toggleLocalMute(user.id)
            }),
            settings.showDeafenButton && React.createElement(this.VoiceButton, {
                icon: DeafenIcon, text: `${deafened ? "Undeafen" : "Deafen"} ${actionTarget}`, active: deafened, disabled: disabled || !canDeafen,
                onClick: () => isSelf ? this.mediaActions.toggleSelfDeaf() : this.toggleLocalDeafen(user.id)
            })
        );
    };

    VoiceButton = ({ icon: Icon, text, disabled, active, onClick }) => {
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
        }, React.createElement(Icon, { width: 16, active }));
    };
};
