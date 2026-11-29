/**
 * @name ShowPing
 * @description Displays your live ping
 * @version 2.6.15
 * @author nicola02nb
 * @invite hFuY8DfDGK
 * @authorLink https://github.com/nicola02nb
 * @source https://github.com/nicola02nb/BetterDiscord-Stuff/tree/main/Plugins/ShowPing
*/
const config = {
    changelog: [
        { title: "Bug Fixes", type: "fixed", items: ["Fixed a crash that prevented ping from appearing.", "Fixed ping updates leaving extra listeners running.", "Fixed an error caused by missing Discord text styles."] },
        //{ title: "New Features", type: "added", items: [""] },
        //{ title: "Bug Fix", type: "fixed", items: [""] },
        //{ title: "Improvements", type: "improved", items: [""] },
        //{ title: "On-going", type: "progress", items: [""] }
    ],
    settings: [
        {
            type: "switch",
            id: "hideKrispButton",
            name: "Hide krisp button",
            note: "If enabled, hides krisp button near disconnect channel button",
            value: true
        },
    ]
};
function getSetting(key) {
    return config.settings.reduce((found, setting) => found ? found : (setting.id === key ? setting : setting.settings?.find(s => s.id === key)), undefined)
}

const { Webpack, React, ReactDOM, Data, DOM, Patcher, UI, Utils } = BdApi;
const { Filters, Stores } = Webpack;
const { RTCConnectionStore } = Stores;
const [DiscordModules, { labelWrapper, rtcConnectionStatusConnected }, { voiceButtonsContainer }, textStyles, ConnectionStatus, labelClasses] =
    Webpack.getBulk(
        { filter: Filters.byKeys("subscribe", "dispatch"), searchExports: true },
        { filter: Filters.byKeys("labelWrapper", "rtcConnectionStatusConnected") },
        { filter: Filters.byKeys("voiceButtonsContainer") },
        { filter: m => typeof m?.["text-md/medium"] === "string" || typeof m?.["body-md/medium"] === "string", searchExports: true },
        { filter: Filters.bySource("hasVideo", "hasConnectedChannel", "textVariant") },
        { filter: Filters.byKeys("hovered", "default"), searchExports: true }
    );
module.exports = class ShowPing {
    constructor(meta) {
        this.meta = meta;

        this.settings = new Proxy({}, {
            get: (_target, key) => {
                return Data.load(this.meta.name, key) ?? getSetting(key)?.value;
            },
            set: (_target, key, value) => {
                Data.save(this.meta.name, key, value);
                getSetting(key).value = value;
                return true;
            }
        });

        this.statusBar = null;
        this.pingElement = null;
        this.pingObserver = null;

        this.pingListeners = new Set();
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
                if (id === "hideKrispButton") {
                    this.displayKrispButton(!value);
                }
                this.settings[id] = value;
            },
        });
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

    start() {
        this.initSettings();
        this.showChangelog();

        DOM.addStyle(this.meta.name, `
            .${rtcConnectionStatusConnected.split(" ")[0]} .${labelClasses.default} {display: flex !important; min-width: 0;}
            .${voiceButtonsContainer} {margin-left: 2px !important;}
            .${labelWrapper} > button {width: 100%; display: inline;}
            .${labelClasses.default} > div, .${labelClasses.hovered} > div {text-overflow: ellipsis; overflow: hidden; min-width: 0;}
            .pingDisplay {min-width: min-content; flex-shrink: 0;}`);

        Patcher.after(this.meta.name, ConnectionStatus, "A", (_, args, ret) => {
            try {
                const parentLabel = Utils.findInTree(ret,
                    m => typeof m?.props?.children?.[0]?.props?.children?.props?.children === "function",
                    { walkable: ["props", "children"] });
                if (!parentLabel) return ret;
                const firstChild = parentLabel.props.children[0];
                const tooltip = firstChild.props.children;
                const renderLabel = tooltip.props.children;
                const patchedTooltip = React.cloneElement(tooltip, {
                    children: props => this.addPingToLabel(renderLabel(props))
                });
                const patchedChild = React.cloneElement(firstChild, {}, patchedTooltip);
                const patchedLabel = React.cloneElement(parentLabel, {},
                    [patchedChild, ...parentLabel.props.children.slice(1)]);
                return this.replaceElement(ret, parentLabel, patchedLabel);
            } catch (err) {
                console.error(`[${this.meta.name}] Error in patch ConnectionStatus`, err);
                return ret;
            }
        });

        if (this.settings.hideKrispButton) {
            this.displayKrispButton(false);
        }
    }

    stop() {
        Patcher.unpatchAll(this.meta.name);
        for (const listener of this.pingListeners) DiscordModules.unsubscribe("RTC_CONNECTION_PING", listener);
        this.pingListeners.clear();
        this.displayKrispButton(true);
        DOM.removeStyle(this.meta.name);
    }

    replaceElement(tree, target, replacement) {
        if (tree === target) return replacement;
        if (Array.isArray(tree)) {
            const children = tree.map(child => this.replaceElement(child, target, replacement));
            return children.some((child, i) => child !== tree[i]) ? children : tree;
        }
        if (!React.isValidElement(tree)) return tree;
        const children = this.replaceElement(tree.props.children, target, replacement);
        return children === tree.props.children ? tree : React.cloneElement(tree, {}, children);
    }

    addPingToLabel(element) {
        const content = element?.props?.children?.[1];
        const label = content?.props?.children?.[0];
        const text = label?.props?.children;
        if (!React.isValidElement(text)) return element;
        // React renders Discord's original component; mount the ping in its
        // existing status row after that component has created the native DOM.
        const patchedLabel = React.cloneElement(label, {},
            React.createElement(this.ConnectionLabel, { children: text }));
        return this.replaceElement(element, label, patchedLabel);
    }

    ConnectionLabel = ({ children }) => {
        const anchor = React.useRef(null);
        const [target, setTarget] = React.useState(null);
        React.useLayoutEffect(() => {
            const status = anchor.current?.parentElement?.querySelector(`.${rtcConnectionStatusConnected.split(" ")[0]}`);
            setTarget(status?.querySelector(`.${labelClasses.default}`) ?? null);
        }, [children]);
        return React.createElement(React.Fragment, null,
            children,
            React.createElement("span", { hidden: true, ref: anchor }),
            target ? ReactDOM.createPortal(React.createElement(this.PingElement), target) : null);
    };

    PingElement = () => {
        const [ping, setPing] = React.useState(() => RTCConnectionStore.getLastPing());
        React.useEffect(() => {
            const updatePing = () => setPing(RTCConnectionStore.getLastPing());
            this.pingListeners.add(updatePing);
            DiscordModules.subscribe("RTC_CONNECTION_PING", updatePing);
            updatePing();
            return () => {
                if (this.pingListeners.delete(updatePing)) DiscordModules.unsubscribe("RTC_CONNECTION_PING", updatePing);
            };
        }, []);

        const textClass = textStyles?.["text-md/medium"] ?? textStyles?.["body-md/medium"];
        return React.createElement("div", {
            className: [textClass, "pingDisplay"].filter(Boolean).join(" "),
            style:{ paddingTop: 'var(--space-4)' },
            children: "\u00A0" + (ping != null ? `${ping} ms` : "N/A")
        });
    };

    displayKrispButton(show) {
        if (show) {
            DOM.removeStyle(this.meta.name + "-hidekrispStyle");
        } else {
            DOM.addStyle(this.meta.name + "-hidekrispStyle", `.${voiceButtonsContainer} > button[aria-label$="Krisp"] {display: none;}`); // TODO: improve selector
        }
    }
};
