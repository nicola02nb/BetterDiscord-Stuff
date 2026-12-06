/**
 * @name CompleteDiscordQuest
 * @description A plugin that completes you multiple discord quests in background simultaneously.
 * @version 1.7.20
 * @author nicola02nb
 * @invite hFuY8DfDGK
 * @authorLink https://github.com/nicola02nb
 * @source https://github.com/nicola02nb/BetterDiscord-Stuff/tree/main/Plugins/CompleteDiscordQuest
 * @updateUrl https://raw.githubusercontent.com/nicola02nb/BetterDiscord-Stuff/refs/heads/main/Plugins/CompleteDiscordQuest/CompleteDiscordQuest.plugin.js
 */

// Porting of https://gist.github.com/aamiaa/204cd9d42013ded9faf646fae7f89fbb for betterdiscord

const config = {
    changelog: [
        { title: "Bug Fixes", type: "fixed", items: [
            "Fixed quests not starting when the plugin is enabled.",
            "Fixed missing badges next to Quests in Direct Messages.",
            "Quests now stop properly when you disable the plugin.",
            "Fixed quest filters and quests getting stuck in the queue."
        ] },
        //{ title: "New Features", type: "added", items: ["."] },
        //{ title: "Bug Fix", type: "fixed", items: [""] },
        //{ title: "Improvements", type: "improved", items: [""] },
        //{ title: "On-going", type: "progress", items: [""] }
    ],
    settings: [
        { type: "switch", id: "acceptQuestsAutomatically", name: "Accept Quests Automatically", note: "Whether to accept available quests automatically.", value: false },
        { type: "switch", id: "hasAcceptedToUsePlugin", name: "Issue Consent", note: "Set by the warning popup. If disabled, quest completion will not run.", value: false },
        { type: "switch", id: "completeQuestsSequentially", name: "Complete Quests Sequentially", note: "Whether to complete quests one at a time.", value: true, disabled: false },
        { type: "switch", id: "showQuestsButtonBadges", name: "Show Quests Badges", note: "Whether to show badges on the quests button.", value: true },
        { type: "switch", id: "pauseWhenPlayingRealGame", name: "Pause Game Quests While Playing", note: "Pause Play On Desktop quests while a real game is running so your game status is not overwritten.", value: false },
        { type: "switch", id: "notifyOnQuestComplete", name: "Notify On Quest Complete", note: "Show a notification when a quest finishes and is ready to claim.", value: true },
        {
            type: "category", id: "questTypeFilters", name: "Quest Type Filters", collapsible: true, shown: false, settings: [
                { type: "switch", id: "farmVideos", name: "Videos", note: "Whether to farm video quests automatically.", value: true },
                { type: "switch", id: "farmPlayOnDesktop", name: "Play On Desktop", note: "Whether to farm desktop games quests automatically.", value: true },
                { type: "switch", id: "farmStreamOnDesktop", name: "Streaming", note: "Whether to farm streaming quests automatically.", value: true },
                { type: "switch", id: "farmPlayActivity", name: "Activities", note: "Whether to farm activities quests automatically.", value: true },
            ]
        },
        {
            type: "category", id: "questRewardsFilters", name: "Quest Rewards Filters", collapsible: true, shown: false, settings: [
                { type: "switch", id: "farmRewardCodes", name: "Reward Codes", note: "Whether to farm reward codes automatically.", value: true },
                { type: "switch", id: "farmInGame", name: "In Game (Quests)", note: "Whether to farm in-game quests automatically.", value: true },
                { type: "switch", id: "farmCollectibles", name: "Collectibles (Decorations)", note: "Whether to farm discord user appearance decorations automatically.", value: true },
                { type: "switch", id: "farmVirtualCurrency", name: "Virtual Currency (Orbs)", note: "Whether to farm orbs automatically.", value: true },
                { type: "switch", id: "farmFractionalPremium", name: "Fractional Premium", note: "Whether to farm fractional premium automatically.", value: true },
            ]
        },
        {
            type: "dropdown", id: "questMenuFilter", name: "Quest Menu Filter", note: "The default sort order to apply in the quest menu.", value: "recently_enrolled", options: [
                { label: "Suggested", value: "suggested" },
                { label: "Most Recent", value: "most_recent" },
                { label: "Expiring Soon", value: "expiring_soon" },
                { label: "Started", value: "recently_enrolled" },
            ]
        },
    ]
};
function getSetting(key) {
    return config.settings.reduce((found, setting) => found ? found : (setting.id === key ? setting : setting.settings?.find(s => s.id === key)), undefined)
}

const fs = require("fs");
const path = require("path");
const { Webpack, Data, UI, Patcher, DOM, React, Components, Plugins, Net, Logger } = BdApi;
const { Filters, Stores } = Webpack;
const { ApplicationStreamingStore, RunningGameStore, ChannelStore, GuildChannelStore } = Stores;
const [QuestsStore, DiscordModules, RestApi, QuestApplyAction, QuestLocationMap, CountBadge, NavigationUtils] = Webpack.getBulk(
    { filter: Filters.byKeys("getQuest"), searchExports: true },
    { filter: Filters.byKeys("subscribe", "dispatch"), searchExports: true },
    { filter: m => typeof m === "object" && m !== null && m.del && m.put, searchExports: true },
    { filter: Filters.byStrings('type:"QUESTS_ENROLL_BEGIN"'), searchExports: true },
    { filter: Filters.byKeys("QUEST_HOME_DESKTOP", "11"), searchExports: true },
    { filter: Filters.byStrings("renderBadgeCount", "disableColor"), searchExports: true },
    { filter: Filters.bySource("Routing/Utils", "transitionTo - Transitioning to") }
);

const QuestButtonWithKey = [...(Webpack.getWithKey(Filters.byStrings("focusProps:", "interactiveClassName:"), { searchExports: true }) ?? [])];

const taskSettings = {
    WATCH_VIDEO: "farmVideos", PLAY_ON_DESKTOP: "farmPlayOnDesktop",
    STREAM_ON_DESKTOP: "farmStreamOnDesktop", PLAY_ACTIVITY: "farmPlayActivity",
    WATCH_VIDEO_ON_MOBILE: "farmVideos"
};
const questSortValues = new Set(["suggested", "most_recent", "expiring_soon", "recently_enrolled"]);
const { Tooltip, Flex } = Components;

function getNavigationHistory() {
    if (!NavigationUtils || typeof NavigationUtils !== "object") return undefined;
    for (const value of Object.values(NavigationUtils)) {
        if (typeof value !== "function" || value.length !== 0) continue;
        const src = Function.prototype.toString.call(value).trim();
        if (!/^(?:function\s*\(\s*\)\s*\{\s*return\s+[$\w]+\s*;?\s*\}|\(\s*\)\s*=>\s*[$\w]+)$/.test(src)) continue;
        try {
            const candidate = value();
            if (candidate && typeof candidate.listen === "function" && typeof candidate.replace === "function" && candidate.location) {
                return candidate;
            }
        } catch {}
    }
    return undefined;
}

module.exports = class BasePlugin {
    constructor(meta) {
        this.meta = meta;

        this.settings = new Proxy({}, {
            get: (_target, key) => {
                return Data.load(this.meta.name, key) ?? getSetting(key)?.value;
            },
            set: (_target, key, value) => {
                Data.save(this.meta.name, key, value);
                const setting = getSetting(key);
                if (setting) setting.value = value;
                return true;
            }
        });

        this.handleUpdateQuests = this.updateQuests.bind(this);
        this.handleStreamingChange = this.onStreamingChange.bind(this);
        this.handleRunningGamesChange = this.onRunningGamesChange.bind(this);

        this.completingQuests = new Map();
        this.fakeGames = new Map();
        this.fakeApplications = new Map();
        this.jobs = new Map();
        this.enrollingQuests = new Set();
        this.ignoredQuests = new Set();
        this.stalledStreamQuests = new Set();
        this.notifiedCompletedQuests = new Set();
        this.running = false;
        this.navigationHistory = null;
        this.unlistenHistory = null;
        this.origGetRunningGames = null;
        this.wasPlayingRealGame = false;
        this.wasStreaming = false;
        this.lastStreamViewerCount = 0;
    }

    initSettings(settings = config.settings) {
        settings.forEach(setting => {
            if (setting.settings) {
                this.initSettings(setting.settings);
            } else if (setting.id) {
                this.settings[setting.id] = Data.load(this.meta.name, setting.id) ?? setting.value;
            }
        });
    }

    getSettingsPanel() {
        return UI.buildSettingsPanel({
            settings: config.settings,
            onChange: (category, id, value) => {
                this.settings[id] = value;
                switch (id) {
                    case "hasAcceptedToUsePlugin":
                        if (!value) {
                            this.stopAllFarming();
                            UI.showToast("[CompleteDiscordQuest] Consent is required to use this plugin. Disabling plugin.", { type: "warning" });
                            setTimeout(() => Plugins.disable(this.meta.name), 0);
                        }
                        break;
                    case "completeQuestsSequentially":
                        if (value) {
                            this.stopCompletingAll();
                        }
                        this.updateQuests();
                        break;
                    case "questMenuFilter":
                        this.syncQuestMenuSort(this.navigationHistory?.location, true);
                        break;
                    case "notifyOnQuestComplete":
                        break;
                    default:
                        this.updateQuests();
                        break;
                }
            }
        });
    }

    parseMeta(fileContent) {
        const splitRegex = /[^\S\r\n]*?\r?(?:\r\n|\n)[^\S\r\n]*?\*[^\S\r\n]?/;
        const escapedAtRegex = /^\\@/;
        const block = fileContent.split("/**", 2)[1].split("*/", 1)[0];
        const out = {};
        let field = "";
        let accum = "";
        for (const line of block.split(splitRegex)) {
            if (line.length === 0) continue;
            if (line.charAt(0) === "@" && line.charAt(1) !== " ") {
                out[field] = accum;
                const l = line.indexOf(" ");
                field = line.substring(1, l);
                accum = line.substring(l + 1);
            }
            else {
                accum += " " + line.replace("\\n", "\n").replace(escapedAtRegex, "@");
            }
        }
        out[field] = accum.trim();
        delete out[""];
        out.format = "jsdoc";
        return out;
    }

    async checkForUpdate() {
        try {
            let res = await fetch(this.meta.updateUrl);

            if (!res.ok && res.status != 200) {
                Logger.warn("CompleteDiscordQuest", res);
                res = await Net.fetch(this.meta.updateUrl);
                if (!res.ok && res.status != 200) {
                    Logger.error("CompleteDiscordQuest", res);
                    throw new Error("Failed to check for updates!");
                }
            }

            let fileContent = await res.text();
            let remoteMeta = this.parseMeta(fileContent);
            let remoteVersion = remoteMeta.version.trim().split('.');
            let currentVersion = this.meta.version.trim().split('.');

            if (parseInt(remoteVersion[0]) > parseInt(currentVersion[0])) {
                this.newUpdateNotify(remoteMeta, fileContent);
                return true;
            } else if (remoteVersion[0] == currentVersion[0] && parseInt(remoteVersion[1]) > parseInt(currentVersion[1])) {
                this.newUpdateNotify(remoteMeta, fileContent);
                return true;
            } else if (remoteVersion[0] == currentVersion[0] && remoteVersion[1] == currentVersion[1] && parseInt(remoteVersion[2]) > parseInt(currentVersion[2])) {
                this.newUpdateNotify(remoteMeta, fileContent);
                return true;
            }
        }
        catch (err) {
            UI.showToast("[CompleteDiscordQuest] Failed to check for updates", { type: "error" });
            Logger.error(this.meta.name, err);
        }

    }

    newUpdateNotify(remoteMeta, remoteFile) {
        Logger.info(this.meta.name, `Update ${remoteMeta.version} is available!`);
        UI.showNotification({
            title: "CompleteDiscordQuest Update Available!",
            content: `Update ${remoteMeta.version} is now available!`,
            actions: [{
                label: "Update",
                onClick: async (e) => {
                    try {
                        await fs.promises.writeFile(path.join(Plugins.folder, `${this.meta.name}.plugin.js`), remoteFile);
                    } catch (err) {
                        UI.showToast("An error occurred when trying to download the update!", { type: "error", forceShow: true });
                        Logger.error(this.meta.name, err);
                    }
                }
            }]
        })
    }

    showChangelog() {
        const savedVersion = Data.load(this.meta.name, "version");
        if (savedVersion !== this.meta.version) {
            if (config.changelog.length > 0) {
                UI.showChangelogModal({
                    title: this.meta.name,
                    subtitle: this.meta.version,
                    changes: config.changelog
                });
            }
            Data.save(this.meta.name, "version", this.meta.version);
        }
    }

    async ensureHasAcceptedToUsePlugin() {
        if (this.settings.hasAcceptedToUsePlugin === true) {
            return true;
        }

        const warningImage = "https://gist.github.com/user-attachments/assets/98474d24-3985-4986-b0f3-09fa254f4cf6";

        return await new Promise(resolve => {
            UI.showConfirmationModal(
                "Important Notice",
                React.createElement("div", {
                    style: {
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "12px",
                        textAlign: "center",
                        width: "100%"
                    }
                },
                React.createElement("div", null,
                    "As of August 26th 2026, Discord has started suspending quest access of people caught automating quest completion.",
                    React.createElement("br"),
                    React.createElement("br"),
                    "Some users have received the following system message:"
                ),
                React.createElement("img", {
                    src: warningImage,
                    alt: "Discord system message about quest access suspension",
                    style: {
                        width: "100%",
                        maxWidth: "420px",
                        height: "auto",
                        objectFit: "contain",
                        borderRadius: "8px"
                    }
                }),
                React.createElement("div", null,
                    "There isn't much I can do to make the script undetected, so use it at your own risk, as you WILL get flagged by doing so."
                )),
                {
                    confirmText: "Yes, keep using plugin",
                    cancelText: "No, disable plugin",
                    danger: true,
                    onConfirm: () => {
                        this.settings.hasAcceptedToUsePlugin = true;
                        resolve(true);
                    },
                    onCancel: () => {
                        this.settings.hasAcceptedToUsePlugin = false;
                        resolve(false);
                    }
                }
            );
        });
    }

    start() {
        const generation = this.generation = (this.generation ?? 0) + 1;
        this.running = true;
        try {
            if (!QuestsStore?.quests || !DiscordModules || !RestApi) {
                throw new Error("Could not find Discord's quest store, dispatcher, or REST API. Check for plugin/BetterDiscord updates.");
            }
        } catch (err) {
            this.running = false;
            Logger.error(this.meta.name, err);
            UI.showToast(`[${this.meta.name}] ${err.message}`, { type: "error", forceShow: true });
            return;
        }
        this.initSettings();
        this.showChangelog();
        this.checkForUpdate();

        this.ensureHasAcceptedToUsePlugin().then(hasConsent => {
            if (!this.running || this.generation !== generation) return;
            if (!hasConsent) {
                this.stopAllFarming();
                UI.showToast("[CompleteDiscordQuest] Consent not accepted. Plugin disabled.", { type: "warning", forceShow: true });
                setTimeout(() => Plugins.disable(this.meta.name), 0);
                return;
            }
            this.startAfterConsent();
        }).catch(err => {
            if (!this.running || this.generation !== generation) return;
            this.stopAllFarming();
            Logger.error(this.meta.name, "Failed to resolve consent modal", err);
            UI.showToast("[CompleteDiscordQuest] Failed to show consent popup. Plugin disabled.", { type: "error", forceShow: true });
            setTimeout(() => Plugins.disable(this.meta.name), 0);
        });
    }

    startAfterConsent() {
        DOM.addStyle(this.meta.name, `.quest-button-enrollable > span[class*="iconBadge"] { background-color: var(--status-danger);}
            .quest-button-enrolled > span[class*="iconBadge"] { background-color: var(--status-warning); }
            .quest-button-claimable > span[class*="iconBadge"] { background-color: var(--status-positive); }
            .quest-button svg:has(> [mask^="url(#svg-mask-panel-button)"]) { display: none; }`);

        try {
            this.origGetRunningGames = RunningGameStore?.getRunningGames?.bind(RunningGameStore) ?? null;
            if (RunningGameStore) Patcher.instead(this.meta.name, RunningGameStore, "getRunningGames", (_, _args, originalFunction) => {
                try {
                    if (this.fakeGames.size > 0) {
                        return Array.from(this.fakeGames.values());
                    }
                    return originalFunction();
                } catch (e) {
                    console.error(`[${this.meta.name}] Error in getRunningGames patch`, e);
                    return originalFunction();
                }
            });
            if (RunningGameStore) Patcher.instead(this.meta.name, RunningGameStore, "getGameForPID", (_, [pid], originalFunction) => {
                try {
                    if (this.fakeGames.size > 0) {
                        return Array.from(this.fakeGames.values()).find(game => game.pid === pid);
                    }
                    return originalFunction(pid);
                } catch (e) {
                    console.error(`[${this.meta.name}] Error in getGameForPID patch`, e);
                    return originalFunction(pid);
                }
            });
            if (ApplicationStreamingStore) Patcher.instead(this.meta.name, ApplicationStreamingStore, "getStreamerActiveStreamMetadata", (_, _args, originalFunction) => {
                try {
                    if (this.fakeApplications.size > 0) {
                        return Array.from(this.fakeApplications.values()).at(0);
                    }
                    return originalFunction();
                } catch (e) {
                    console.error(`[${this.meta.name}] Error in getStreamerActiveStreamMetadata patch`, e);
                    return originalFunction();
                }
            });
        } catch (err) {
            console.error(`[${this.meta.name}] Failed to patch activity stores:`, err);
        }

        try {
            if (QuestButtonWithKey[0] && QuestButtonWithKey[1] != null && CountBadge) {
                Patcher.after(this.meta.name, QuestButtonWithKey[0], QuestButtonWithKey[1], (_, args, returnValue) => {
                    if (!this.settings.showQuestsButtonBadges) return returnValue;
                    try {
                        return this.decorateQuestButton(args[0], returnValue);
                    } catch (err) {
                        Logger.warn(this.meta.name, "Failed to add badges to the Direct Messages Quests link", err);
                        return returnValue;
                    }
                });
            } else {
                Logger.warn(this.meta.name, "Could not find the Direct Messages link component or CountBadge; quest badges are unavailable.");
            }
        } catch (err) {
            Logger.error(this.meta.name, "Failed to patch the Direct Messages Quests link", err);
        }

        this.navigationHistory = getNavigationHistory();
        if (this.navigationHistory) {
            this.unlistenHistory = this.navigationHistory.listen(location => {
                try {
                    this.syncQuestMenuSort(location);
                } catch (err) {
                    Logger.warn(this.meta.name, "Failed to sync quest menu sort", err);
                }
            });
            try {
                this.syncQuestMenuSort(this.navigationHistory.location);
            } catch (err) {
                Logger.warn(this.meta.name, "Failed to apply initial quest menu sort", err);
            }
        } else {
            Logger.warn(this.meta.name, "Could not find Discord navigation history; quest menu sorting is unavailable.");
        }

        this.wasPlayingRealGame = this.hasRealRunningGame();
        RunningGameStore?.addChangeListener?.(this.handleRunningGamesChange);

        const activeStream = ApplicationStreamingStore?.getCurrentUserActiveStream?.();
        this.wasStreaming = Boolean(activeStream);
        this.lastStreamViewerCount = activeStream && typeof ApplicationStreamingStore?.getViewerIds === "function"
            ? (ApplicationStreamingStore.getViewerIds(activeStream)?.length ?? 0)
            : 0;
        ApplicationStreamingStore?.addChangeListener?.(this.handleStreamingChange);

        QuestsStore.addChangeListener(this.handleUpdateQuests);
        this.updateQuests();
    }

    decorateQuestButton(props, result) {
        const isQuestLink = linkProps => {
            const to = linkProps?.to ?? linkProps?.href;
            const pathname = typeof to === "string" ? to.split(/[?#]/)[0] : to?.pathname;
            return pathname === "/quest-home" || pathname === "/quests";
        };
        const appendBadges = element => {
            const children = React.Children.toArray(element.props.children);
            if (children.some(child => child?.type === this.QuestsCount)) return element;
            return React.cloneElement(element, {}, ...children,
                React.createElement(this.QuestsCount, { key: "complete-discord-quest-badges" }));
        };
        let found = false;
        const visit = element => {
            if (Array.isArray(element)) {
                const children = element.map(visit);
                return children.some((child, i) => child !== element[i]) ? children : element;
            }
            if (!React.isValidElement(element)) return element;
            if (isQuestLink(element.props)) {
                found = true;
                return appendBadges(element);
            }
            const children = visit(element.props.children);
            return children === element.props.children ? element : React.cloneElement(element, {}, children);
        };
        const decorated = visit(result);
        // The shared DM link may consume `to` before returning its root element.
        if (!found && isQuestLink(props) && React.isValidElement(result)) return appendBadges(result);
        return decorated;
    }

    syncQuestMenuSort(location, forceApply = false) {
        const history = this.navigationHistory;
        if (!history || !location) return;
        const pathname = typeof location.pathname === "string" ? location.pathname.split(/[?#]/)[0] : "";
        if (pathname !== "/quest-home" && pathname !== "/quests") return;

        const params = new URLSearchParams(location.search ?? "");
        if (params.has("quest_id") || location.hash) return;

        const currentSort = params.get("sort");
        if (!forceApply && currentSort && questSortValues.has(currentSort)) {
            if (this.settings.questMenuFilter !== currentSort) {
                this.settings.questMenuFilter = currentSort;
            }
            return;
        }

        const desiredSort = questSortValues.has(this.settings.questMenuFilter)
            ? this.settings.questMenuFilter
            : "recently_enrolled";
        if (currentSort === desiredSort) return;

        params.set("sort", desiredSort);
        history.replace({
            pathname: location.pathname,
            search: `?${params.toString()}`,
            hash: location.hash,
            state: location.state
        });
    }

    hasRealRunningGame() {
        if (!RunningGameStore) return false;
        const fn = this.origGetRunningGames ?? RunningGameStore.getRunningGames?.bind(RunningGameStore);
        if (typeof fn !== "function") return false;
        try {
            const games = fn();
            if (!Array.isArray(games)) return false;
            const fakes = [...this.fakeGames.values()];
            return games.some(g => g && !fakes.some(f => f === g || (f.pid === g.pid && f.id === g.id)));
        } catch {
            return false;
        }
    }

    onRunningGamesChange() {
        if (!this.running) return;
        const hasRealGame = this.hasRealRunningGame();
        if (hasRealGame === this.wasPlayingRealGame) return;
        this.wasPlayingRealGame = hasRealGame;
        if (!this.settings.pauseWhenPlayingRealGame) return;
        if (hasRealGame) {
            this.updateQuests();
        } else {
            this.scheduleQuestUpdate();
        }
    }

    onStreamingChange() {
        if (!this.running) return;
        const activeStream = ApplicationStreamingStore?.getCurrentUserActiveStream?.();
        const isStreaming = Boolean(activeStream);
        const viewerCount = activeStream && typeof ApplicationStreamingStore?.getViewerIds === "function"
            ? (ApplicationStreamingStore.getViewerIds(activeStream)?.length ?? 0)
            : 0;
        const shouldResume = (isStreaming && !this.wasStreaming)
            || (isStreaming && viewerCount > 0 && this.lastStreamViewerCount === 0);
        this.wasStreaming = isStreaming;
        this.lastStreamViewerCount = viewerCount;
        if (shouldResume && this.stalledStreamQuests.size > 0) {
            for (const id of this.stalledStreamQuests) {
                this.ignoredQuests.delete(id);
            }
            this.stalledStreamQuests.clear();
            this.scheduleQuestUpdate();
        }
    }

    notifyQuestCompleted(quest) {
        if (!this.settings.notifyOnQuestComplete || !quest || this.notifiedCompletedQuests.has(quest.id)) return;
        this.notifiedCompletedQuests.add(quest.id);
        const questName = quest.config?.messages?.questName ?? quest.id;
        const actions = typeof this.navigationHistory?.push === "function" ? [{
            label: "Open Quests",
            onClick: () => this.navigationHistory?.push?.("/quest-home")
        }] : undefined;
        if (typeof UI.showNotification === "function") {
            UI.showNotification({
                title: "Quest Completed!",
                content: `${questName} is ready to claim.`,
                type: "success",
                ...(actions ? { actions } : {})
            });
        } else {
            UI.showToast?.(`[${this.meta.name}] ${questName} is ready to claim!`, { type: "success", timeout: 8000 });
        }
    }

    stop() {
        this.running = false;
        this.generation = (this.generation ?? 0) + 1;
        clearTimeout(this.updateTimer);
        this.unlistenHistory?.();
        this.unlistenHistory = null;
        this.navigationHistory = null;
        RunningGameStore?.removeChangeListener?.(this.handleRunningGamesChange);
        ApplicationStreamingStore?.removeChangeListener?.(this.handleStreamingChange);
        this.origGetRunningGames = null;
        this.wasPlayingRealGame = false;
        this.wasStreaming = false;
        this.lastStreamViewerCount = 0;
        this.notifiedCompletedQuests.clear();
        QuestsStore?.removeChangeListener(this.handleUpdateQuests);
        this.stopAllFarming();
        Patcher.unpatchAll(this.meta.name);
        DOM.removeStyle(this.meta.name);
    }

    stopAllFarming() {
        this.stopCompletingAll();
        this.enrollingQuests.clear();
        this.stalledStreamQuests.clear();

        if (this.fakeGames.size > 0) {
            const removedGames = Array.from(this.fakeGames.values());
            this.fakeGames.clear();
            const games = RunningGameStore.getRunningGames();
            DiscordModules.dispatch({ type: "RUNNING_GAMES_CHANGE", removed: removedGames, added: games, games });
        }

        if (this.fakeApplications.size > 0) {
            this.fakeApplications.clear();
        }

        if (this.ignoredQuests) {
            this.ignoredQuests.clear();
        }
    }

    getQuestTask(quest) {
        const tasks = (quest?.config?.taskConfig ?? quest?.config?.taskConfigV2)?.tasks;
        return Object.keys(taskSettings).find(name => {
            if (!tasks?.[name] || !this.settings[taskSettings[name]]) return false;
            if (name === "PLAY_ON_DESKTOP" && (!RunningGameStore || (this.settings.pauseWhenPlayingRealGame && this.hasRealRunningGame()))) return false;
            if (name === "STREAM_ON_DESKTOP" && !ApplicationStreamingStore) return false;
            return name.startsWith("WATCH_VIDEO") || typeof DiscordNative !== "undefined";
        });
    }

    isQuestEligibleForFarming(quest) {
        if (!quest || this.ignoredQuests.has(quest.id) || !this.getQuestTask(quest)) return false;
        const rewards = quest.config?.rewardsConfig?.rewards;
        if (!Array.isArray(rewards)) return false;
        const rewardSettings = [null, "farmRewardCodes", "farmInGame", "farmCollectibles", "farmVirtualCurrency", "farmFractionalPremium"];
        return rewards.some(reward => this.settings[rewardSettings[reward.type]] === true);
    }

    scheduleQuestUpdate() {
        if (!this.running) return;
        clearTimeout(this.updateTimer);
        this.updateTimer = setTimeout(() => this.updateQuests(), 1000);
    }

    updateQuests() {
        if (!this.running || this.updatingQuests || this.stoppingJobs) return;
        if (!this.settings.hasAcceptedToUsePlugin) {
            this.stopAllFarming();
            return;
        }
        this.updatingQuests = true;
        try {
            const available = [...QuestsStore.quests.values()].filter(q =>
                new Date(q.config?.expiresAt).getTime() > Date.now());
            const completable = available.filter(q => q.userStatus?.enrolledAt && !q.userStatus?.completedAt);
            for (const [id, job] of this.jobs) {
                const quest = completable.find(q => q.id === id);
                if (!quest || !this.isQuestEligibleForFarming(quest) || !this.isJobActive(job)) {
                    this.finishJob(job);
                }
            }
            for (const quest of completable) {
                if (this.jobs.has(quest.id)) continue;
                if (this.settings.completeQuestsSequentially && this.jobs.size) break;
                if (this.isQuestEligibleForFarming(quest)) void this.completeQuest(quest);
            }
            if (this.settings.acceptQuestsAutomatically) {
                for (const quest of available) {
                    if (this.settings.completeQuestsSequentially && (this.jobs.size || this.enrollingQuests.size)) break;
                    if (!quest.userStatus?.enrolledAt && !quest.userStatus?.completedAt && this.isQuestEligibleForFarming(quest)) {
                        void this.acceptQuest(quest);
                    }
                }
            }
        } finally {
            this.updatingQuests = false;
        }
    }

    async acceptQuest(quest) {
        if (!this.running || !this.settings.acceptQuestsAutomatically || this.enrollingQuests.has(quest.id)) return;
        if (!QuestApplyAction || !QuestLocationMap) {
            Logger.warn(this.meta.name, "Automatic enrollment is unavailable; accept quests in Discord's quest menu.");
            return;
        }
        const generation = this.generation;
        this.enrollingQuests.add(quest.id);
        try {
            await QuestApplyAction(quest.id, {
                questContent: QuestLocationMap.QUEST_HOME_DESKTOP,
                questContentCTA: "ACCEPT_QUEST", sourceQuestContent: 0
            });
        } catch (err) {
            Logger.error(this.meta.name, "Failed to accept quest", quest.id, err);
            if (generation === this.generation) this.ignoredQuests.add(quest.id);
        } finally {
            if (generation === this.generation) {
                this.enrollingQuests.delete(quest.id);
                this.scheduleQuestUpdate();
            }
        }
    }

    stopCompletingAll() {
        this.stoppingJobs = true;
        for (const job of [...this.jobs.values()]) this.finishJob(job);
        this.completingQuests.clear();
        this.stoppingJobs = false;
    }

    isJobActive(job) {
        return this.running && this.settings.hasAcceptedToUsePlugin
            && this.settings[taskSettings[job.taskName]]
            && !(job.taskName === "PLAY_ON_DESKTOP" && this.settings.pauseWhenPlayingRealGame && this.hasRealRunningGame())
            && this.jobs.get(job.quest.id) === job;
    }

    finishJob(job, ignore = false) {
        if (this.jobs.get(job.quest.id) !== job) return;
        this.jobs.delete(job.quest.id);
        this.completingQuests.delete(job.quest.id);
        if (ignore) this.ignoredQuests.add(job.quest.id);
        for (const cleanup of job.cleanups) {
            try { cleanup(); } catch (err) { Logger.error(this.meta.name, "Quest cleanup failed", err); }
        }
        this.scheduleQuestUpdate();
    }

    waitForJob(job, ms) {
        if (!this.isJobActive(job)) return Promise.resolve(false);
        return new Promise(resolve => {
            const cancel = () => { clearTimeout(timer); job.cleanups.delete(cancel); resolve(false); };
            const timer = setTimeout(() => { job.cleanups.delete(cancel); resolve(this.isJobActive(job)); }, ms);
            job.cleanups.add(cancel);
        });
    }

    async requestForJob(job, method, url, body) {
        let delay = 5000;
        while (this.isJobActive(job)) {
            try {
                const res = await RestApi[method](body === undefined ? { url } : { url, body });
                return this.isJobActive(job) ? res : undefined;
            } catch (err) {
                if (!this.isJobActive(job)) return;
                if (err.status >= 400 && err.status < 500 && err.status !== 429) throw err;
                Logger.warn(this.meta.name, `Retrying quest ${job.quest.id}`, err);
                const retryAfter = Number(err.body?.retry_after);
                if (!await this.waitForJob(job, retryAfter > 0 ? retryAfter * 1000 : delay)) return;
                delay = Math.min(delay * 2, 300000);
            }
        }
    }

    monitorHeartbeat(job, target) {
        let lastProgress = Number(job.quest.userStatus?.progress?.[job.taskName]?.value
            ?? job.quest.userStatus?.streamProgressSeconds ?? 0);
        let lastUpdate = Date.now();
        const onHeartbeat = event => {
            const id = event.questId ?? event.quest_id ?? event.quest?.id;
            if (id !== job.quest.id || !this.isJobActive(job)) return;
            const status = event.userStatus ?? event.user_status;
            const progress = Number(status?.progress?.[job.taskName]?.value ?? status?.streamProgressSeconds);
            if (progress > lastProgress) { lastProgress = progress; lastUpdate = Date.now(); }
            if (status?.completedAt || status?.completed_at || progress >= target) {
                this.notifyQuestCompleted(job.quest);
                this.finishJob(job, true);
            }
        };
        DiscordModules.subscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", onHeartbeat);
        job.cleanups.add(() => DiscordModules.unsubscribe("QUESTS_SEND_HEARTBEAT_SUCCESS", onHeartbeat));
        const timer = setInterval(() => {
            if (!this.isJobActive(job)) this.finishJob(job);
            else if (Date.now() - lastUpdate > 120000) {
                if (job.taskName === "STREAM_ON_DESKTOP") {
                    this.stalledStreamQuests.add(job.quest.id);
                    Logger.warn(this.meta.name, `No progress for ${job.quest.id}; skipping until you start streaming or restart the plugin.`);
                } else {
                    Logger.warn(this.meta.name, `No progress for ${job.quest.id}; skipping until the plugin is restarted.`);
                }
                this.finishJob(job, true);
            }
        }, 10000);
        job.cleanups.add(() => clearInterval(timer));
    }

    async completeQuest(quest) {
        const taskName = this.getQuestTask(quest);
        if (!this.running || !this.settings.hasAcceptedToUsePlugin || !taskName || this.jobs.has(quest.id)) return;
        // Discord exposes one active stream; concurrent stream quests would overwrite each other.
        if (taskName === "STREAM_ON_DESKTOP" && this.fakeApplications.size) return;
        const task = (quest.config.taskConfig ?? quest.config.taskConfigV2).tasks[taskName];
        const target = Number(task.target);
        const applicationId = quest.config.application?.id ?? task.applications?.[0]?.id;
        if (!Number.isFinite(target) || target <= 0 ||
            (["PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP"].includes(taskName) && !applicationId)) {
            this.ignoredQuests.add(quest.id);
            this.scheduleQuestUpdate();
            return;
        }
        const job = { quest, taskName, cleanups: new Set() };
        this.jobs.set(quest.id, job);
        this.completingQuests.set(quest.id, true);
        const questName = quest.config.messages?.questName ?? quest.id;
        let done = Number(quest.userStatus?.progress?.[taskName]?.value ?? quest.userStatus?.streamProgressSeconds ?? 0);
        const pid = Math.floor(Math.random() * 30000) + 1000;
        try {
            if (taskName.startsWith("WATCH_VIDEO")) {
                let completed = false;
                while (done < target) {
                    const step = Math.min(7, target - done);
                    if (!await this.waitForJob(job, step * 1000)) return;
                    const res = await this.requestForJob(job, "post", `/quests/${quest.id}/video-progress`, {
                        timestamp: Math.min(target, done + step + Math.random())
                    });
                    if (!res) return;
                    done = Math.min(target, done + step);
                    completed = res.body?.completed_at != null;
                    if (completed) break;
                }
                if (!completed && !await this.requestForJob(job, "post", `/quests/${quest.id}/video-progress`, { timestamp: target })) return;
                this.notifyQuestCompleted(quest);
                this.finishJob(job, true);
            } else if (taskName === "PLAY_ON_DESKTOP") {
                const res = await this.requestForJob(job, "get", `/applications/public?application_ids=${applicationId}`);
                if (!res) return;
                const app = res.body?.[0];
                if (!app?.name) throw new Error("Application details were not returned by Discord.");
                const exeName = app.executables?.find(x => x.os === "win32")?.name?.replace(">", "")
                    ?? app.name.replace(/[\/\\:*?"<>|]/g, "");
                const fakeGame = {
                    cmdLine: `C:\\Program Files\\${app.name}\\${exeName}`,
                    exeName, exePath: `c:/program files/${app.name.toLowerCase()}/${exeName}`,
                    hidden: false, isLauncher: false, id: applicationId, name: app.name,
                    pid, pidPath: [pid], processName: app.name, start: Date.now()
                };
                const removed = this.fakeGames.size ? [] : RunningGameStore.getRunningGames();
                this.fakeGames.set(quest.id, fakeGame);
                job.cleanups.add(() => {
                    this.fakeGames.delete(quest.id);
                    const games = RunningGameStore.getRunningGames();
                    DiscordModules.dispatch({ type: "RUNNING_GAMES_CHANGE", removed: [fakeGame], added: this.fakeGames.size ? [] : games, games });
                });
                this.monitorHeartbeat(job, target);
                DiscordModules.dispatch({ type: "RUNNING_GAMES_CHANGE", removed, added: [fakeGame], games: [...this.fakeGames.values()] });
            } else if (taskName === "STREAM_ON_DESKTOP") {
                this.fakeApplications.set(quest.id, { id: applicationId, pid, sourceName: null });
                job.cleanups.add(() => this.fakeApplications.delete(quest.id));
                this.monitorHeartbeat(job, target);
                UI.showToast(`[${this.meta.name}] ${questName}: stream a window in a voice channel with at least one other person.`, { type: "info", timeout: 10000 });
            } else if (taskName === "PLAY_ACTIVITY") {
                const guilds = Object.values(GuildChannelStore?.getAllGuilds?.() ?? {});
                const channelId = ChannelStore?.getSortedPrivateChannels?.()?.[0]?.id
                    ?? guilds.find(g => g?.VOCAL?.some(v => v.channel?.id))?.VOCAL?.find(v => v.channel?.id)?.channel.id;
                if (!channelId) throw new Error("No private or guild voice channel is available for this activity quest.");
                const streamKey = `call:${channelId}:1`;
                while (this.isJobActive(job)) {
                    const res = await this.requestForJob(job, "post", `/quests/${quest.id}/heartbeat`, { stream_key: streamKey, terminal: false });
                    if (!res) return;
                    const progress = Number(res.body?.progress?.PLAY_ACTIVITY?.value);
                    if (!Number.isFinite(progress)) throw new Error("Discord returned no activity progress.");
                    if (progress >= target) {
                        if (!await this.requestForJob(job, "post", `/quests/${quest.id}/heartbeat`, { stream_key: streamKey, terminal: true })) return;
                        this.notifyQuestCompleted(quest);
                        this.finishJob(job, true);
                        break;
                    }
                    if (!await this.waitForJob(job, 20000)) return;
                }
            }
        } catch (err) {
            if (this.jobs.get(quest.id) !== job) return;
            Logger.error(this.meta.name, `Failed to complete ${questName}`, err);
            this.finishJob(job, true);
        }
    }

    questsStatus() {
        const availableQuests = [...QuestsStore.quests.values()];
        return availableQuests.reduce((acc, x) => {
            if (new Date(x.config?.expiresAt).getTime() < Date.now()) {
                acc.expired++;
            } else if (x.userStatus?.claimedAt) {
                acc.claimed++;
            } else if (x.userStatus?.completedAt) {
                acc.claimable++;
            } else if (x.userStatus?.enrolledAt) {
                acc.enrolled++;
            } else {
                acc.enrollable++;
            }
            return acc;
        }, { enrollable: 0, enrolled: 0, claimable: 0, claimed: 0, expired: 0 });
    }

    QuestsCount = () => {
        const [status, setStatus] = React.useState(this.questsStatus());

        const checkForNewQuests = () => {
            setStatus(this.questsStatus());
        };

        React.useEffect(() => {
            QuestsStore.addChangeListener(checkForNewQuests);
            return () => {
                QuestsStore.removeChangeListener(checkForNewQuests);
            };
        }, []);

        const children = [];
        if (status.enrollable > 0) {
            children.push(
                React.createElement(Tooltip, { text: "Enrollable" },
                    ({ onMouseEnter, onMouseLeave }) =>
                        React.createElement(CountBadge, {
                            onMouseEnter: onMouseEnter,
                            onMouseLeave: onMouseLeave,
                            count: status.enrollable,
                            color: "var(--status-danger)"
                        })
                )
            );
        }
        if (status.enrolled > 0) {
            children.push(
                React.createElement(Tooltip, { text: "Enrolled" },
                    ({ onMouseEnter, onMouseLeave }) =>
                        React.createElement(CountBadge, {
                            onMouseEnter: onMouseEnter,
                            onMouseLeave: onMouseLeave,
                            count: status.enrolled,
                            color: "var(--status-warning)"
                        })
                )
            );
        }
        if (status.claimable > 0) {
            children.push(
                React.createElement(Tooltip, { text: "Claimable" },
                    ({ onMouseEnter, onMouseLeave }) =>
                        React.createElement(CountBadge, {
                            onMouseEnter: onMouseEnter,
                            onMouseLeave: onMouseLeave,
                            count: status.claimable,
                            color: "var(--status-positive)"
                        })
                )
            );
        }
        if (status.claimed > 0) {
            children.push(
                React.createElement(Tooltip, { text: "Claimed" },
                    ({ onMouseEnter, onMouseLeave }) =>
                        React.createElement(CountBadge, {
                            onMouseEnter: onMouseEnter,
                            onMouseLeave: onMouseLeave,
                            count: status.claimed,
                            color: "var(--blurple-50)"
                        })
                )
            );
        }

        return React.createElement(Flex, {
            flexDirection: Flex.Direction.HORIZONTAL,
            justify: Flex.Justify.END,
            style: { gap: "5px", marginLeft: "auto" },
            className: "quest-button-badges",
            shrink: false
        }, ...children);
    }
};
