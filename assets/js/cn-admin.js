(function() {
    function onReady(fn) {
        if ("loading" === document.readyState) {
            document.addEventListener("DOMContentLoaded", fn);
        } else {
            fn();
        }
    }
    function renderFatal(title, detail) {
        const root = document.getElementById("rlcc-settings-root");
        if (!root) return;
        root.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "rlcc-fatal-error";
        wrap.style.cssText = 'max-width:820px;margin:20px 0;padding:16px 20px;border:1px solid #e4e6eb;border-left:4px solid #c0392b;border-radius:6px;background:#fdf3f2;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
        const h4 = document.createElement("p");
        h4.style.cssText = "margin:0 0 6px;font-weight:600;color:#c0392b;";
        h4.textContent = "CacheNova — " + title;
        const p = document.createElement("p");
        p.style.cssText = "margin:0;color:#3c3c3c;white-space:pre-wrap;word-break:break-word;";
        p.textContent = detail;
        wrap.appendChild(h4);
        wrap.appendChild(p);
        root.appendChild(wrap);
    }
    if (typeof wp === "undefined" || !wp.element || !wp.apiFetch) {
        onReady(function() {
            renderFatal("dashboard could not start", "A required WordPress script (wp-element or wp-api-fetch) did not load on this page, most likely because another plugin or theme script on this screen errored first and stopped the rest of the queue. Open your browser console (F12) on this page for the first red error, or try disabling other plugins one at a time to find the conflict.");
        });
        return;
    }
    const {createElement: h, useState: useState, useEffect: useEffect, useRef: useRef, Component: Component} = wp.element;
    const apiFetch = wp.apiFetch;
    apiFetch.use(apiFetch.createNonceMiddleware(RLCC_DATA.nonce));
    apiFetch.use(apiFetch.createRootURLMiddleware(RLCC_DATA.restUrl));
    const NS = "/" + RLCC_DATA.namespace;
    const INTERVAL_LABELS = {
        10: "10 minutes",
        20: "20 minutes",
        30: "30 minutes",
        60: "1 hour",
        1440: "1 day",
        10080: "7 days",
        43200: "30 days (monthly)"
    };
    const DB_SCHEDULE_LABELS = {
        off: "Off (manual only)",
        daily: "Every 1 day",
        weekly: "Every 7 days",
        monthly: "Every month"
    };
    const OC_BACKEND_LABELS = {
        redis: "Redis",
        memcached: "Memcache",
        apcu: "APCu",
        file: "File-based (universal fallback)"
    };
    function formatCountdown(seconds) {
        if (seconds === null) return "--:--";
        if (seconds <= 0) return "0:00";
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return m + ":" + String(s).padStart(2, "0");
    }
    function timeAgo(timestamp) {
        if (!timestamp) return "never";
        const seconds = Math.floor(Date.now() / 1e3) - timestamp;
        if (seconds < 60) return "just now";
        const mins = Math.round(seconds / 60);
        if (mins < 60) return mins + " min ago";
        const hrs = Math.round(mins / 60);
        if (hrs < 24) return hrs + " hr ago";
        const days = Math.round(hrs / 24);
        return days + (days === 1 ? " day ago" : " days ago");
    }
    function InfoTip({text: text}) {
        return h("span", {
            className: "rlcc-infotip",
            tabIndex: 0
        }, h("span", {
            className: "rlcc-infotip-icon",
            "aria-hidden": "true"
        }, "i"), h("span", {
            className: "rlcc-infotip-text",
            role: "tooltip"
        }, text), h("span", {
            className: "screen-reader-text"
        }, text));
    }
    function formatDateTime(timestamp) {
        if (!timestamp) return "—";
        try {
            return new Date(timestamp * 1e3).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short"
            });
        } catch (e) {
            return new Date(timestamp * 1e3).toString();
        }
    }
    const MODAL_ICONS = {
        danger: "!",
        warning: "!",
        info: "i"
    };
    function ConfirmModal({modal: modal, onCancel: onCancel, onConfirm: onConfirm}) {
        const confirmRef = useRef(null);
        const cancelRef = useRef(null);
        useEffect(() => {
            if (!modal) return;
            const previous = document.activeElement;
            const target = "danger" === modal.tone ? cancelRef.current : confirmRef.current;
            if (target) target.focus();
            function onKey(e) {
                if (e.key === "Escape") {
                    e.preventDefault();
                    onCancel();
                } else if (e.key === "Tab") {
                    const nodes = [ cancelRef.current, confirmRef.current ].filter(Boolean);
                    if (!nodes.length) return;
                    const first = nodes[0], last = nodes[nodes.length - 1];
                    if (e.shiftKey && document.activeElement === first) {
                        e.preventDefault();
                        last.focus();
                    } else if (!e.shiftKey && document.activeElement === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            }
            document.addEventListener("keydown", onKey);
            return () => {
                document.removeEventListener("keydown", onKey);
                if (previous && previous.focus) previous.focus();
            };
        }, [ modal ]);
        if (!modal) return null;
        const tone = modal.tone || "info";
        return h("div", {
            className: "rlcc-modal-overlay",
            onMouseDown: e => {
                if (e.target === e.currentTarget) onCancel();
            }
        }, h("div", {
            className: "rlcc-modal rlcc-modal--" + tone,
            role: "alertdialog",
            "aria-modal": "true",
            "aria-labelledby": "rlcc-modal-title",
            "aria-describedby": "rlcc-modal-desc"
        }, h("div", {
            className: "rlcc-modal-icon",
            "aria-hidden": "true"
        }, MODAL_ICONS[tone] || "i"), h("h3", {
            className: "rlcc-modal-title",
            id: "rlcc-modal-title"
        }, modal.title), h("p", {
            className: "rlcc-modal-text",
            id: "rlcc-modal-desc"
        }, modal.message), modal.points && modal.points.length ? h("ul", {
            className: "rlcc-modal-points"
        }, modal.points.map((pt, i) => h("li", {
            key: i
        }, pt))) : null, h("div", {
            className: "rlcc-modal-actions"
        }, h("button", {
            type: "button",
            ref: cancelRef,
            className: "rlcc-modal-btn rlcc-modal-btn--ghost",
            onClick: onCancel
        }, modal.cancelLabel || "Cancel"), h("button", {
            type: "button",
            ref: confirmRef,
            className: "rlcc-modal-btn rlcc-modal-btn--" + tone,
            onClick: onConfirm
        }, modal.confirmLabel || "Continue"))));
    }
    class RLCCErrorBoundary extends Component {
        constructor(props) {
            super(props);
            this.state = {
                error: null
            };
        }
        static getDerivedStateFromError(error) {
            return {
                error: error
            };
        }
        render() {
            if (this.state.error) {
                return h("div", {
                    className: "rlcc-fatal-error",
                    style: {
                        maxWidth: "820px",
                        margin: "20px 0",
                        padding: "16px 20px",
                        border: "1px solid #e4e6eb",
                        borderLeft: "4px solid #c0392b",
                        borderRadius: "6px",
                        background: "#fdf3f2"
                    }
                }, h("p", {
                    style: {
                        margin: "0 0 6px",
                        fontWeight: 600,
                        color: "#c0392b"
                    }
                }, "CacheNova — the dashboard hit an error"), h("p", {
                    style: {
                        margin: 0,
                        color: "#3c3c3c",
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word"
                    }
                }, String(this.state.error && this.state.error.message || this.state.error)));
            }
            return this.props.children;
        }
    }
    function ToastList({toasts: toasts, remove: remove}) {
        return h("div", {
            className: "rlcc-toast-container"
        }, toasts.map(t => h("div", {
            key: t.id,
            className: "rlcc-toast rlcc-toast--" + t.type,
            onClick: () => remove(t.id)
        }, h("span", {
            className: "rlcc-toast-icon"
        }, t.type === "success" ? "✓" : t.type === "error" ? "✕" : "ℹ"), h("span", null, t.message))));
    }
    function App() {
        const [loading, setLoading] = useState(true);
        const [interval_, setInterval_] = useState(5);
        const [toastEnabled, setToastEnabled] = useState(true);
        const [cachePublic, setCachePublic] = useState(true);
        const [cachePrivate, setCachePrivate] = useState(true);
        const [cacheObject, setCacheObject] = useState(false);
        const [cacheBrowser, setCacheBrowser] = useState(false);
        const [deleteOnUninstall, setDeleteOnUninstall] = useState(false);
        const [dbCounts, setDbCounts] = useState({
            revisions: 0,
            trashed_posts: 0,
            spam_comments: 0,
            trashed_comments: 0,
            expired_transients: 0
        });
        const [dbOptions, setDbOptions] = useState({
            revisions: true,
            trashed_posts: true,
            spam_comments: true,
            trashed_comments: true,
            expired_transients: true,
            optimize_tables: false
        });
        const [modal, setModal] = useState(null);
        function askConfirm(opts) {
            setModal(opts);
        }
        function closeModal() {
            setModal(null);
        }
        function acceptModal() {
            const fn = modal && modal.onConfirm;
            setModal(null);
            if (fn) fn();
        }
        const [activeTab, setActiveTab] = useState(window.location.hash === "#database" ? "database" : "cache");
        const [dbSchedule, setDbSchedule] = useState("off");
        const [dbNextRun, setDbNextRun] = useState(0);
        const [dbLastType, setDbLastType] = useState("manual");
        const [dbScheduleSaving, setDbScheduleSaving] = useState(false);
        const [dbRunning, setDbRunning] = useState(false);
        const [dbLastReport, setDbLastReport] = useState(null);
        const [dbLastTimestamp, setDbLastTimestamp] = useState(0);
        const [ocEnabled, setOcEnabled] = useState(false);
        const [ocBackend, setOcBackend] = useState("apcu");
        const [ocRedisHost, setOcRedisHost] = useState("127.0.0.1");
        const [ocRedisPort, setOcRedisPort] = useState(6379);
        const [ocMemcachedHost, setOcMemcachedHost] = useState("127.0.0.1");
        const [ocMemcachedPort, setOcMemcachedPort] = useState(11211);
        const [ocAvailable, setOcAvailable] = useState({
            apcu: false,
            redis: false,
            memcached: false
        });
        const [ocDropinActive, setOcDropinActive] = useState(false);
        const [ocForeignDropin, setOcForeignDropin] = useState(false);
        const [ocTestStatus, setOcTestStatus] = useState("idle");
        const [ocTestMessage, setOcTestMessage] = useState("");
        const [ocSaving, setOcSaving] = useState(false);
        const [ecEnabled, setEcEnabled] = useState(false);
        const [ecDropinActive, setEcDropinActive] = useState(false);
        const [ecForeignDropin, setEcForeignDropin] = useState(false);
        const [ecWpCacheTrue, setEcWpCacheTrue] = useState(false);
        const [localSslFixActive, setLocalSslFixActive] = useState(false);
        const [diviActive, setDiviActive] = useState(false);
        const [diviPerRequest, setDiviPerRequest] = useState(false);
        const [diviPurgeSaving, setDiviPurgeSaving] = useState(false);
        const [ecWpConfigWritable, setEcWpConfigWritable] = useState(true);
        const [ecSaving, setEcSaving] = useState(false);
        const [ecResultStatus, setEcResultStatus] = useState("idle");
        const [ecResultMessage, setEcResultMessage] = useState("");
        const [nextRun, setNextRun] = useState(0);
        const [lastCleared, setLastCleared] = useState(0);
        const [lastClearReport, setLastClearReport] = useState(null);
        const [secondsLeft, setSecondsLeft] = useState(null);
        const [saving, setSaving] = useState(false);
        const [clearing, setClearing] = useState(false);
        const [toasts, setToasts] = useState([]);
        const toastIdRef = useRef(0);
        const toastEnabledRef = useRef(toastEnabled);
        toastEnabledRef.current = toastEnabled;
        const lastNotifiedClearRef = useRef(0);
        const reminderFiredForRef = useRef(null);
        const intervalRef = useRef(interval_);
        intervalRef.current = interval_;
        const cachePublicRef = useRef(cachePublic);
        cachePublicRef.current = cachePublic;
        const cachePrivateRef = useRef(cachePrivate);
        cachePrivateRef.current = cachePrivate;
        const cacheObjectRef = useRef(cacheObject);
        cacheObjectRef.current = cacheObject;
        const cacheBrowserRef = useRef(cacheBrowser);
        cacheBrowserRef.current = cacheBrowser;
        const deleteOnUninstallRef = useRef(deleteOnUninstall);
        deleteOnUninstallRef.current = deleteOnUninstall;
        const ocBackendRef = useRef(ocBackend);
        ocBackendRef.current = ocBackend;
        const ocRedisHostRef = useRef(ocRedisHost);
        ocRedisHostRef.current = ocRedisHost;
        const ocRedisPortRef = useRef(ocRedisPort);
        ocRedisPortRef.current = ocRedisPort;
        const ocMemcachedHostRef = useRef(ocMemcachedHost);
        ocMemcachedHostRef.current = ocMemcachedHost;
        const ocMemcachedPortRef = useRef(ocMemcachedPort);
        ocMemcachedPortRef.current = ocMemcachedPort;
        function pushToast(message, type) {
            if (!toastEnabledRef.current) return;
            const id = ++toastIdRef.current;
            setToasts([{
                id: id,
                message: message,
                type: type
            } ]);
            setTimeout(() => {
                setToasts(prev => prev.filter(t => t.id !== id));
            }, 3500);
        }
        function removeToast(id) {
            setToasts(prev => prev.filter(t => t.id !== id));
        }
        function fetchSettings(showErrorToast, isBackgroundPoll) {
            return apiFetch({
                path: NS + "/settings",
                method: "GET"
            }).then(res => {
                setInterval_(res.interval_minutes);
                setToastEnabled(!!res.toast_enabled);
                setCachePublic(!!res.cache_public);
                setCachePrivate(!!res.cache_private);
                setCacheObject(!!res.cache_object);
                setCacheBrowser(!!res.cache_browser);
                setDeleteOnUninstall(!!res.delete_data_on_uninstall);
                setOcEnabled(!!res.object_cache_enabled);
                setOcBackend(res.object_cache_backend || "apcu");
                setOcRedisHost(res.object_cache_redis_host || "127.0.0.1");
                setOcRedisPort(res.object_cache_redis_port || 6379);
                setOcMemcachedHost(res.object_cache_memcached_host || "127.0.0.1");
                setOcMemcachedPort(res.object_cache_memcached_port || 11211);
                setOcAvailable(res.object_cache_available_backends || {
                    apcu: false,
                    redis: false,
                    memcached: false
                });
                setOcDropinActive(!!res.object_cache_dropin_active);
                setOcForeignDropin(!!res.object_cache_foreign_dropin);
                setEcEnabled(!!res.early_cache_enabled);
                setEcDropinActive(!!res.advanced_cache_dropin_active);
                setEcForeignDropin(!!res.advanced_cache_foreign_dropin);
                setEcWpCacheTrue(!!res.wp_cache_constant_true);
                setEcWpConfigWritable(res.wp_config_writable !== false);
                setLocalSslFixActive(!!res.local_ssl_fix_active);
                setDiviActive(!!res.divi_active);
                setDiviPerRequest(!!res.divi_per_request_purge);
                setDbCounts(res.db_counts || {
                    revisions: 0,
                    trashed_posts: 0,
                    spam_comments: 0,
                    trashed_comments: 0,
                    expired_transients: 0
                });
                setDbSchedule(res.db_schedule || "off");
                setDbNextRun(res.db_next_run_timestamp || 0);
                if (res.last_db_optimize) {
                    setDbLastReport(res.last_db_optimize.report || null);
                    setDbLastTimestamp(res.last_db_optimize.timestamp || 0);
                    setDbLastType(res.last_db_optimize.type || "manual");
                }
                setNextRun(res.next_run_timestamp);
                if (isBackgroundPoll && res.last_cleared_timestamp && res.last_cleared_timestamp !== lastNotifiedClearRef.current) {
                    lastNotifiedClearRef.current = res.last_cleared_timestamp;
                    pushToast("Cache auto-cleared in the background.", "success");
                } else if (!isBackgroundPoll) {
                    lastNotifiedClearRef.current = res.last_cleared_timestamp;
                }
                setLastCleared(res.last_cleared_timestamp);
                setLastClearReport(res.last_clear_report || null);
                setLoading(false);
            }).catch(err => {
                setLoading(false);
                if (showErrorToast) {
                    const detail = err && (err.message || err.code) || "unknown error";
                    pushToast("Could not load settings: " + detail, "error");
                }
            });
        }
        useEffect(() => {
            fetchSettings(true, false);
        }, []);
        useEffect(() => {
            if (!nextRun) {
                setSecondsLeft(null);
                return;
            }
            if (reminderFiredForRef.current !== nextRun) {
                reminderFiredForRef.current = null;
            }
            function tick() {
                const remaining = nextRun - Math.floor(Date.now() / 1e3);
                const clamped = Math.max(0, remaining);
                setSecondsLeft(clamped);
                const totalSeconds = intervalRef.current * 60;
                const halfPoint = Math.floor(totalSeconds / 2);
                if (clamped <= halfPoint && clamped > 0 && reminderFiredForRef.current !== nextRun && totalSeconds >= 120) {
                    reminderFiredForRef.current = nextRun;
                    const mins = Math.round(clamped / 60);
                    const label = mins >= 1 ? mins + " min" : clamped + " sec";
                    pushToast(label + " remaining until next cache clear.", "info");
                }
            }
            tick();
            const id = window.setInterval(tick, 1e3);
            return () => window.clearInterval(id);
        }, [ nextRun ]);
        useEffect(() => {
            const id = window.setInterval(() => fetchSettings(false, true), 15e3);
            return () => window.clearInterval(id);
        }, []);
        function saveSettings(overrides, successMessage) {
            const newInterval = "interval_minutes" in overrides ? overrides.interval_minutes : intervalRef.current;
            setSaving(true);
            apiFetch({
                path: NS + "/settings",
                method: "POST",
                data: {
                    interval_minutes: newInterval,
                    toast_enabled: "toast_enabled" in overrides ? overrides.toast_enabled : toastEnabledRef.current,
                    cache_public: "cache_public" in overrides ? overrides.cache_public : cachePublicRef.current,
                    cache_private: "cache_private" in overrides ? overrides.cache_private : cachePrivateRef.current,
                    cache_object: "cache_object" in overrides ? overrides.cache_object : cacheObjectRef.current,
                    cache_browser: "cache_browser" in overrides ? overrides.cache_browser : cacheBrowserRef.current,
                    delete_data_on_uninstall: "delete_data_on_uninstall" in overrides ? overrides.delete_data_on_uninstall : deleteOnUninstallRef.current
                }
            }).then(res => {
                setNextRun(res.next_run_timestamp);
                setSaving(false);
                pushToast(successMessage || "Settings saved.", "success");
            }).catch(err => {
                setSaving(false);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Failed to save settings: " + detail, "error");
                console.error("ACC save settings error:", err);
            });
        }
        function handleIntervalChange(e) {
            const val = parseInt(e.target.value, 10);
            setInterval_(val);
            saveSettings({
                interval_minutes: val
            }, "Settings saved — auto-clear every " + (INTERVAL_LABELS[val] || val + " min") + ".");
        }
        function handleToastToggle() {
            const newVal = !toastEnabled;
            setToastEnabled(newVal);
            toastEnabledRef.current = newVal;
            saveSettings({
                toast_enabled: newVal
            });
        }
        function handleCacheToggle(key) {
            const setters = {
                cache_public: [ cachePublic, setCachePublic, cachePublicRef, "Public Cache" ],
                cache_private: [ cachePrivate, setCachePrivate, cachePrivateRef, "Private Cache" ],
                cache_object: [ cacheObject, setCacheObject, cacheObjectRef, "Object Cache" ],
                cache_browser: [ cacheBrowser, setCacheBrowser, cacheBrowserRef, "Browser Cache" ]
            };
            const [current, setState, ref, label] = setters[key];
            const newVal = !current;
            setState(newVal);
            ref.current = newVal;
            saveSettings({
                [key]: newVal
            }, label + " turned " + (newVal ? "ON" : "OFF") + ".");
        }
        function handleDeleteOnUninstallToggle() {
            const newVal = !deleteOnUninstall;
            const apply = () => {
                setDeleteOnUninstall(newVal);
                deleteOnUninstallRef.current = newVal;
                saveSettings({
                    delete_data_on_uninstall: newVal
                }, "Delete all data on uninstall turned " + (newVal ? "ON" : "OFF") + ".");
            };
            if (!newVal) {
                apply();
                return;
            }
            askConfirm({
                tone: "danger",
                title: "Delete all data on uninstall?",
                message: "When you delete CacheNova from Plugins → Installed Plugins, everything it created will be removed. This cannot be undone.",
                points: [ "All CacheNova settings and reports", "All cached files", "One final full-site cache clear" ],
                confirmLabel: "Yes, turn it on",
                onConfirm: apply
            });
        }
        function saveObjectCacheSettings(overrides, onDone) {
            setOcSaving(true);
            apiFetch({
                path: NS + "/settings",
                method: "POST",
                data: {
                    interval_minutes: intervalRef.current,
                    toast_enabled: toastEnabledRef.current,
                    cache_public: cachePublicRef.current,
                    cache_private: cachePrivateRef.current,
                    cache_object: cacheObjectRef.current,
                    cache_browser: cacheBrowserRef.current,
                    delete_data_on_uninstall: deleteOnUninstallRef.current,
                    object_cache_backend: ocBackendRef.current,
                    object_cache_redis_host: ocRedisHostRef.current,
                    object_cache_redis_port: ocRedisPortRef.current,
                    object_cache_memcached_host: ocMemcachedHostRef.current,
                    object_cache_memcached_port: ocMemcachedPortRef.current,
                    ...overrides
                }
            }).then(res => {
                setOcSaving(false);
                setOcEnabled(!!res.object_cache_enabled);
                setOcBackend(res.object_cache_backend || ocBackendRef.current);
                setOcDropinActive(!!res.object_cache_dropin_active);
                const result = res.object_cache_result;
                if (result) {
                    if (result.success) {
                        setOcTestStatus("ok");
                        setOcTestMessage(result.message);
                        pushToast(result.message, "success");
                    } else {
                        setOcTestStatus("error");
                        setOcTestMessage(result.message);
                        pushToast(result.message, "error");
                    }
                } else {
                    pushToast("Object cache settings saved.", "success");
                }
                if (onDone) onDone(result);
            }).catch(err => {
                setOcSaving(false);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Failed to save object cache settings: " + detail, "error");
            });
        }
        function handleOcToggle() {
            const newVal = !ocEnabled;
            if (newVal) {
                askConfirm({
                    tone: "info",
                    title: "Enable Persistent Object Cache?",
                    message: "CacheNova will install wp-content/object-cache.php, which changes how WordPress caches data across the whole site. It automatically picks the fastest backend your server has working.",
                    points: [ "Backend order: Redis, Memcached, APCu, then file-based", "No manual setup needed" ],
                    confirmLabel: "Enable",
                    onConfirm: () => {
                        setOcTestStatus("testing");
                        saveObjectCacheSettings({
                            object_cache_enabled: newVal,
                            object_cache_backend: "auto"
                        });
                    }
                });
                return;
            }
            saveObjectCacheSettings({
                object_cache_enabled: newVal
            });
        }
        function handleOcRedetect() {
            setOcTestStatus("testing");
            saveObjectCacheSettings({
                object_cache_enabled: true,
                object_cache_backend: "auto"
            });
        }
        function handleOcFieldCommit() {
            setOcTestStatus("idle");
            if (ocEnabled) {
                saveObjectCacheSettings({});
            }
        }
        function handleEarlyCacheToggle() {
            const newVal = !ecEnabled;
            if (newVal) {
                if (!cachePublic) {
                    pushToast("Turn on Public Cache first — early-bypass caching serves the same cached files, just before WordPress loads.", "error");
                    return;
                }
                askConfirm({
                    tone: "info",
                    title: "Enable Early-Bypass Page Cache?",
                    message: "CacheNova will install wp-content/advanced-cache.php and add define('WP_CACHE', true) to wp-config.php, so cached pages are served before WordPress even loads.",
                    points: [ "Anonymous visitors only; logged-in users get Private Cache", "Removed automatically when you turn it off" ],
                    confirmLabel: "Enable",
                    onConfirm: () => runEarlyCache(newVal)
                });
                return;
            }
            runEarlyCache(newVal);
        }
        function runEarlyCache(newVal) {
            setEcSaving(true);
            apiFetch({
                path: NS + "/settings",
                method: "POST",
                data: {
                    interval_minutes: intervalRef.current,
                    toast_enabled: toastEnabledRef.current,
                    cache_public: cachePublicRef.current,
                    cache_private: cachePrivateRef.current,
                    cache_object: cacheObjectRef.current,
                    cache_browser: cacheBrowserRef.current,
                    delete_data_on_uninstall: deleteOnUninstallRef.current,
                    early_cache_enabled: newVal
                }
            }).then(res => {
                setEcSaving(false);
                setEcEnabled(!!res.early_cache_enabled);
                setEcDropinActive(!!res.advanced_cache_dropin_active);
                setEcWpCacheTrue(!!res.wp_cache_constant_true);
                setLocalSslFixActive(!!res.local_ssl_fix_active);
                setDiviActive(!!res.divi_active);
                setDiviPerRequest(!!res.divi_per_request_purge);
                const result = res.early_cache_result;
                if (result) {
                    setEcResultStatus(result.success ? "ok" : "error");
                    setEcResultMessage(result.message);
                    pushToast(result.message, result.success ? "success" : "error");
                } else {
                    pushToast("Early-bypass cache settings saved.", "success");
                }
            }).catch(err => {
                setEcSaving(false);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Failed to save early-bypass cache settings: " + detail, "error");
            });
        }
        function toggleDiviPerRequest() {
            if (diviPurgeSaving) return;
            const enabled = !diviPerRequest;
            if (enabled) {
                askConfirm({
                    tone: "warning",
                    title: "Enable Divi cache compatibility?",
                    message: "CacheNova will delete the Divi et-cache folder after every frontend request. This can noticeably slow your website, so use it only for troubleshooting.",
                    confirmLabel: "Enable anyway",
                    onConfirm: () => runDiviPerRequest(enabled)
                });
                return;
            }
            runDiviPerRequest(enabled);
        }
        function runDiviPerRequest(enabled) {
            setDiviPurgeSaving(true);
            apiFetch({path: NS + "/divi-per-request", method: "POST", data: {enabled}}).then(res => {
                setDiviPerRequest(!!res.enabled);
                pushToast(res.enabled ? (res.folder_deleted ? "Divi et-cache folder deleted. Automatic deletion enabled." : "Divi setting enabled, but et-cache folder could not be deleted. Check filesystem permissions.") : "Divi Cache Compatibility disabled. No per-request folder deletion.", res.enabled && !res.folder_deleted ? "error" : "success");
            }).catch(err => pushToast("Could not save Divi setting: " + (err.message || "Unknown error"), "error"))
              .finally(() => setDiviPurgeSaving(false));
        }
        function dbReportTotal(report) {
            if (!report) return 0;
            return Object.keys(report).filter(k => k !== "optimize_tables").reduce((sum, k) => sum + (typeof report[k] === "number" ? report[k] : 0), 0);
        }
        function switchTab(tab) {
            setActiveTab(tab);
            try {
                window.history.replaceState(null, "", tab === "database" ? "#database" : window.location.pathname + window.location.search);
            } catch (e) {}
        }
        function handleDbScheduleChange(e) {
            const val = e.target.value;
            if (val !== "off") {
                askConfirm({
                    tone: "danger",
                    title: "Turn on automatic optimization?",
                    message: "CacheNova will run " + (DB_SCHEDULE_LABELS[val] || val).toLowerCase() + " in the background. Every run permanently deletes the items below. This cannot be undone.",
                    points: [ "All post revisions and trashed posts", "Spam and trashed comments", "Expired transients, then optimizes tables" ],
                    confirmLabel: "Turn on",
                    onConfirm: () => runDbSchedule(val)
                });
                return;
            }
            runDbSchedule(val);
        }
        function runDbSchedule(val) {
            const previous = dbSchedule;
            setDbSchedule(val);
            setDbScheduleSaving(true);
            apiFetch({
                path: NS + "/settings",
                method: "POST",
                data: {
                    interval_minutes: intervalRef.current,
                    toast_enabled: toastEnabledRef.current,
                    db_schedule: val
                }
            }).then(res => {
                setDbScheduleSaving(false);
                setDbSchedule(res.db_schedule || val);
                setDbNextRun(res.db_next_run_timestamp || 0);
                pushToast(val === "off" ? "Automatic database optimization turned OFF." : "Automatic database optimization set: " + (DB_SCHEDULE_LABELS[val] || val) + ".", "success");
            }).catch(err => {
                setDbScheduleSaving(false);
                setDbSchedule(previous);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Failed to save database schedule: " + detail, "error");
            });
        }
        function toggleDbOption(key) {
            setDbOptions(prev => ({
                ...prev,
                [key]: !prev[key]
            }));
        }
        function handleDbOptimize() {
            const selected = Object.keys(dbOptions).filter(k => dbOptions[k]);
            if (!selected.length) {
                pushToast("Select at least one item to optimize.", "error");
                return;
            }
            askConfirm({
                tone: "danger",
                title: "Optimize database now?",
                message: "The selected items will be permanently deleted. Revisions, trash and spam cannot be recovered afterward.",
                confirmLabel: "Optimize now",
                onConfirm: runDbOptimize
            });
        }
        function runDbOptimize() {
            setDbRunning(true);
            apiFetch({
                path: NS + "/database/optimize",
                method: "POST",
                data: dbOptions
            }).then(res => {
                setDbRunning(false);
                setDbLastReport(res.report);
                setDbLastTimestamp(res.timestamp);
                setDbLastType("manual");
                const total = dbReportTotal(res.report);
                pushToast("Database optimized — " + total + " item(s) cleaned.", "success");
                fetchSettings(false, false);
            }).catch(err => {
                setDbRunning(false);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Database optimization failed: " + detail, "error");
                console.error("ACC db optimize error:", err);
            });
        }
        function handleClearNow() {
            setClearing(true);
            apiFetch({
                path: NS + "/clear",
                method: "POST"
            }).then(res => {
                setLastCleared(res.last_cleared_timestamp);
                lastNotifiedClearRef.current = res.last_cleared_timestamp;
                setNextRun(res.next_run_timestamp);
                reminderFiredForRef.current = null;
                setClearing(false);
                pushToast(res.divi_folder_deleted === false ? (res.divi_folder_message || "Cache cleared, but Divi et-cache still exists.") : "All theme & plugin caches cleared. Timer restarted.", res.divi_folder_deleted === false ? "error" : "success");
                if (res.last_clear_report) {
                    setLastClearReport(res.last_clear_report);
                } else {
                    setTimeout(() => fetchSettings(false, true), 1500);
                }
            }).catch(err => {
                setClearing(false);
                const detail = err && (err.message || err.code) || "unknown error";
                pushToast("Failed to clear cache: " + detail, "error");
                console.error("ACC clear cache error:", err);
            });
        }
        const REPORT_STATUS_META = {
            ok: {
                icon: "✓",
                text: "Verified",
                className: "rlcc-report-ok"
            },
            triggered: {
                icon: "↻",
                text: "Triggered",
                className: "rlcc-report-triggered"
            },
            failed: {
                icon: "✕",
                text: "Failed",
                className: "rlcc-report-failed"
            }
        };
        function ClearReportCard() {
            if (!lastClearReport || !lastClearReport.items || !Object.keys(lastClearReport.items).length) {
                return h("p", {
                    className: "rlcc-hint"
                }, 'No cache clear has run yet since this page loaded — trigger one with "Clear Cache Now" or wait for the scheduled timer.');
            }
            const items = lastClearReport.items;
            const failedCount = Object.values(items).filter(i => i.status === "failed").length;
            return h("div", null, h("p", {
                className: "rlcc-hint"
            }, ("full" === lastClearReport.type ? "Full clear" : "Scheduled (light) clear") + " — " + (failedCount ? failedCount + " layer(s) failed to verify." : "every checked layer verified successfully.")), h("ul", {
                className: "rlcc-report-list"
            }, Object.keys(items).map(key => {
                const item = items[key];
                const meta = REPORT_STATUS_META[item.status] || REPORT_STATUS_META.triggered;
                return h("li", {
                    key: key,
                    className: "rlcc-report-row " + meta.className
                }, h("span", {
                    className: "rlcc-report-icon"
                }, meta.icon), h("span", {
                    className: "rlcc-report-label"
                }, item.label), h("span", {
                    className: "rlcc-report-badge"
                }, meta.text));
            })));
        }
        function renderDbTab() {
            const scheduleOn = dbSchedule !== "off";
            return h("div", {
                className: "rlcc-card-grid rlcc-card-grid--three"
            }, h("div", {
                className: "rlcc-card"
            }, h("h3", {
                className: "rlcc-card-title"
            }, h("span", {
                className: "rlcc-card-symbol",
                "aria-hidden": "true"
            }, "◷"), "Automatic Optimization", h(InfoTip, {
                text: "Runs in the background on WordPress cron. Each run clears ALL post revisions, trashed posts, spam comments, trashed comments and expired transients, then optimizes the database tables. Off by default."
            })), h("div", {
                className: "rlcc-grid"
            }, h("div", {
                className: "rlcc-field"
            }, h("label", null, "Auto-optimize every"), h("select", {
                value: dbSchedule,
                onChange: handleDbScheduleChange,
                disabled: dbScheduleSaving,
                className: "rlcc-select"
            }, Object.keys(DB_SCHEDULE_LABELS).map(k => h("option", {
                key: k,
                value: k
            }, DB_SCHEDULE_LABELS[k])))), h("div", {
                className: "rlcc-field"
            }, h("label", null, "Status"), h("div", {
                className: "rlcc-db-status " + (scheduleOn ? "rlcc-db-status--on" : "rlcc-db-status--off")
            }, scheduleOn ? "Active — next run " + formatDateTime(dbNextRun) : "Off — nothing runs automatically")))), h("div", {
                className: "rlcc-card"
            }, h("h3", {
                className: "rlcc-card-title"
            }, h("span", {
                className: "rlcc-card-symbol",
                "aria-hidden": "true"
            }, "▤"), "Manual Optimization", h(InfoTip, {
                text: "Cleans up post revisions, trashed items, spam comments, and expired transients, and defragments your database tables. Nothing runs until you click the button below, and only for the items you've checked."
            })), h("div", {
                className: "rlcc-db-grid"
            }, [ [ "revisions", "Post Revisions" ], [ "trashed_posts", "Trashed Posts" ], [ "spam_comments", "Spam Comments" ], [ "trashed_comments", "Trashed Comments" ], [ "expired_transients", "Expired Transients" ] ].map(([key, label]) => h("label", {
                key: key,
                className: "rlcc-db-checkbox"
            }, h("input", {
                type: "checkbox",
                checked: !!dbOptions[key],
                onChange: () => toggleDbOption(key)
            }), h("span", null, label), h("span", {
                className: "rlcc-db-count"
            }, dbCounts[key] || 0))), h("label", {
                className: "rlcc-db-checkbox"
            }, h("input", {
                type: "checkbox",
                checked: !!dbOptions.optimize_tables,
                onChange: () => toggleDbOption("optimize_tables")
            }), h("span", null, "Optimize Database Tables"))), h("button", {
                className: "rlcc-clear-btn",
                onClick: handleDbOptimize,
                disabled: dbRunning,
                type: "button"
            }, dbRunning ? "Optimizing…" : "Optimize Database Now"), dbLastTimestamp > 0 && h("p", {
                className: "rlcc-hint"
            }, "Last run: ", timeAgo(dbLastTimestamp), " (" + (dbLastType === "auto" ? "automatic" : "manual") + ")", dbLastReport ? " — " + dbReportTotal(dbLastReport) + " item(s) cleaned" + (dbLastReport.optimize_tables ? ", " + dbLastReport.optimize_tables + " table(s) optimized" : "") : "")), h("div", {
            className: "rlcc-card rlcc-card--danger"
        }, h("h3", {
            className: "rlcc-card-title rlcc-card-title--danger"
        }, "Danger Zone"), h("div", {
            className: "rlcc-danger-row"
        }, h("div", {
            className: "rlcc-danger-text"
        }, h("label", null, "Delete all data on uninstall", h(InfoTip, {
            text: "Off by default. When ON, removing this plugin from Plugins → Installed Plugins deletes all of its settings and cached files, and runs one last full-site cache clear in the background."
        }))), h("button", {
            className: "rlcc-switch rlcc-switch--danger " + (deleteOnUninstall ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: handleDeleteOnUninstallToggle,
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, deleteOnUninstall ? "On" : "Off")))));
        }
        if (loading) {
            return h("div", {
                className: "rlcc-dashboard-loading"
            }, "Loading settings…");
        }
        return h("div", {
            className: "rlcc-dashboard"
        }, h("div", {
            className: "rlcc-hero"
        }, h("div", {
            className: "rlcc-hero-top"
        }, h("div", {
            className: "rlcc-hero-title-block"
        }, h("h2", {
            className: "rlcc-hero-title"
        }, h("span", {className:"rlcc-brand-mark", "aria-hidden":"true"}, "✦"), "CacheNova", h("span", {className:"rlcc-version"}, "v" + (window.RLCC_DATA.version || ""))), h("div", {
            className: "rlcc-status-pill"
        }, h("span", {
            className: "rlcc-status-dot"
        }), h("span", null, "Running in background"))), h("button", {
            className: "rlcc-clear-btn",
            onClick: handleClearNow,
            disabled: clearing
        }, clearing ? "Clearing…" : "Clear Cache Now")), h("div", {
            className: "rlcc-hero-meta"
        }, h("div", {
            className: "rlcc-countdown-row"
        }, h("span", null, "Next automatic clear in"), h("span", {
            className: "rlcc-countdown"
        }, formatCountdown(secondsLeft))), h("div", {
            className: "rlcc-hero-meta-item"
        }, "Last cleared: ", h("strong", null, timeAgo(lastCleared))), diviActive ? h("div", {
            className: "rlcc-hero-meta-item rlcc-hero-meta-item--divi"
        }, "Divi detected — cache cleared on updates and scheduled runs") : h("div", {
            className: "rlcc-hero-meta-item"
        }, "Works with WordPress themes — automatic cache clearing enabled"))), h("div", {
            className: "rlcc-tabs",
            role: "tablist"
        }, [ [ "cache", "Cache Settings" ], [ "database", "Database Optimization" ] ].map(([key, label]) => h("button", {
            key: key,
            type: "button",
            role: "tab",
            "aria-selected": activeTab === key,
            className: "rlcc-tab" + (activeTab === key ? " rlcc-tab--active" : ""),
            onClick: () => switchTab(key)
        }, label))), diviActive && activeTab === "cache" && h("div", {className:"rlcc-card rlcc-divi-compat"},
            h("h3", {className:"rlcc-card-title"}, "Divi Cache Compatibility"),
            h("p", null, "Delete the entire wp-content/et-cache folder immediately when enabled and after frontend requests. Divi may recreate it. Can significantly slow your site."),
            h("button", {type:"button", className:"rlcc-switch " + (diviPerRequest ? "rlcc-switch--on" : "rlcc-switch--off"), onClick:toggleDiviPerRequest, disabled:diviPurgeSaving, "aria-pressed":diviPerRequest},
                h("span", {className:"rlcc-switch-knob"}), h("span", {className:"rlcc-switch-label"}, diviPerRequest ? "On" : "Off"))
        ), activeTab === "database" ? renderDbTab() : h("div", {
            className: "rlcc-card-grid"
        }, h("div", {
            className: "rlcc-card"
        }, h("h3", {
            className: "rlcc-card-title"
        }, h("span", {className:"rlcc-card-symbol", "aria-hidden":"true"}, "◷"), "Schedule & Notifications", h(InfoTip, {
            text: "Cache also clears instantly every time you save a page or post — Divi Builder, Gutenberg, or any other editor — no manual reload needed."
        })), h("div", {
            className: "rlcc-grid"
        }, h("div", {
            className: "rlcc-field"
        }, h("label", null, "Auto-clear every"), h("select", {
            value: interval_,
            onChange: handleIntervalChange,
            disabled: saving,
            className: "rlcc-select"
        }, RLCC_DATA.allowedIntervals.map(m => h("option", {
            key: m,
            value: m
        }, INTERVAL_LABELS[m] || m + " min")))), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Toast notifications"), h("button", {
            className: "rlcc-switch " + (toastEnabled ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: handleToastToggle,
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, toastEnabled ? "On" : "Off"))))), h("div", {
            className: "rlcc-card"
        }, h("h3", {
            className: "rlcc-card-title"
        }, h("span", {className:"rlcc-card-symbol", "aria-hidden":"true"}, "▦"), "Cache Types", h(InfoTip, {
            text: "Whatever you switch ON here gets stored; the timer above is what clears it back out again."
        })), h("div", {
            className: "rlcc-grid rlcc-grid--4"
        }, h("div", {
            className: "rlcc-field"
        }, h("label", null, "Public Cache"), h("button", {
            className: "rlcc-switch " + (cachePublic ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: () => handleCacheToggle("cache_public"),
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, cachePublic ? "On" : "Off"))), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Private Cache"), h("button", {
            className: "rlcc-switch " + (cachePrivate ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: () => handleCacheToggle("cache_private"),
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, cachePrivate ? "On" : "Off"))), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Object Cache"), h("button", {
            className: "rlcc-switch " + (cacheObject ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: () => handleCacheToggle("cache_object"),
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, cacheObject ? "On" : "Off"))), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Browser Cache"), h("button", {
            className: "rlcc-switch " + (cacheBrowser ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: () => handleCacheToggle("cache_browser"),
            type: "button"
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, cacheBrowser ? "On" : "Off"))))), h("div", {
            className: "rlcc-card"
        }, h("h3", {
            className: "rlcc-card-title"
        }, h("span", {className:"rlcc-card-symbol", "aria-hidden":"true"}, "◇"), "Persistent Object Cache", h(InfoTip, {
            text: "A persistent object cache lets WordPress reuse database query results across requests. Off by default. Turning it on automatically detects and uses the fastest backend this server actually has working — Redis, then Memcached, then APCu, then a universal file-based fallback — with no manual picking or testing required."
        })), ocForeignDropin && h("p", {
            className: "rlcc-oc-unavailable"
        }, "An existing object-cache.php is already installed (possibly by the host or an inactive plugin). CacheNova will not overwrite it. Identify its owner and back it up before switching cache providers."), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Enable (" + (ocDropinActive ? "drop-in active" : "not active") + ")"), h("button", {
            className: "rlcc-switch " + (ocEnabled ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: handleOcToggle,
            type: "button",
            disabled: ocSaving || ocForeignDropin
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, ocEnabled ? "On" : "Off"))), ocEnabled && h("div", {
            className: "rlcc-oc-auto-status"
        }, h("span", null, "Backend in use: ", h("strong", null, OC_BACKEND_LABELS[ocBackend] || ocBackend)), h("button", {
            className: "rlcc-oc-redetect-btn",
            onClick: handleOcRedetect,
            type: "button",
            disabled: ocSaving
        }, ocSaving ? "Checking…" : "Re-detect best backend")), ocEnabled && "redis" === ocBackend && h("div", {
            className: "rlcc-oc-backend-row"
        }, h("div", {
            className: "rlcc-field"
        }, h("label", null, "Redis Host"), h("input", {
            type: "text",
            className: "rlcc-input",
            value: ocRedisHost,
            onChange: e => {
                setOcRedisHost(e.target.value);
                ocRedisHostRef.current = e.target.value;
            },
            onBlur: handleOcFieldCommit
        })), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Redis Port"), h("input", {
            type: "number",
            className: "rlcc-input",
            value: ocRedisPort,
            onChange: e => {
                setOcRedisPort(e.target.value);
                ocRedisPortRef.current = e.target.value;
            },
            onBlur: handleOcFieldCommit
        }))), ocEnabled && "memcached" === ocBackend && h("div", {
            className: "rlcc-oc-backend-row"
        }, h("div", {
            className: "rlcc-field"
        }, h("label", null, "Memcache Host"), h("input", {
            type: "text",
            className: "rlcc-input",
            value: ocMemcachedHost,
            onChange: e => {
                setOcMemcachedHost(e.target.value);
                ocMemcachedHostRef.current = e.target.value;
            },
            onBlur: handleOcFieldCommit
        })), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Memcache Port"), h("input", {
            type: "number",
            className: "rlcc-input",
            value: ocMemcachedPort,
            onChange: e => {
                setOcMemcachedPort(e.target.value);
                ocMemcachedPortRef.current = e.target.value;
            },
            onBlur: handleOcFieldCommit
        }))), "idle" !== ocTestStatus && h("div", {
            className: "rlcc-oc-status rlcc-oc-status--" + ("testing" === ocTestStatus ? "idle" : ocTestStatus)
        }, "testing" === ocTestStatus ? "Checking for the fastest available backend…" : ocTestMessage)), h("div", {
            className: "rlcc-card"
        }, h("h3", {
            className: "rlcc-card-title"
        }, h("span", {className:"rlcc-card-symbol", "aria-hidden":"true"}, "⚡"), "Early-Bypass Page Cache", h(InfoTip, {
            text: "Serves cached pages before WordPress even loads. Only anonymous, cookie-free visitors; everyone else gets Private Cache instead. This is what actually improves server response time (TTFB) on speed tests."
        })), ecForeignDropin && h("p", {
            className: "rlcc-oc-unavailable"
        }, "An existing advanced-cache.php is already installed (possibly by the host or an inactive plugin). CacheNova will not overwrite it. Identify its owner and back it up before switching cache providers."), !cachePublic && !ecEnabled && h("p", {
            className: "rlcc-oc-unavailable"
        }, "Turn on Public Cache first — early-bypass caching serves the same cached files, just before WordPress loads."), h("div", {
            className: "rlcc-field"
        }, h("label", null, "Enable (" + (ecDropinActive ? "drop-in active" : "not active") + (ecEnabled ? ", WP_CACHE " + (ecWpCacheTrue ? "on" : "NOT set") : "") + ")"), h("button", {
            className: "rlcc-switch " + (ecEnabled ? "rlcc-switch--on" : "rlcc-switch--off"),
            onClick: handleEarlyCacheToggle,
            type: "button",
            disabled: ecSaving || ecForeignDropin || !cachePublic && !ecEnabled
        }, h("span", {
            className: "rlcc-switch-knob"
        }), h("span", {
            className: "rlcc-switch-label"
        }, ecEnabled ? "On" : "Off"))), "idle" !== ecResultStatus && h("div", {
            className: "rlcc-oc-status rlcc-oc-status--" + ecResultStatus
        }, ecResultMessage), !ecWpConfigWritable && h("p", {
            className: "rlcc-oc-unavailable"
        }, "wp-config.php doesn't look writable — if enabling doesn't take effect, add define('WP_CACHE', true); yourself near the top, right after the opening <?php tag.")), h("div", {
            className: "rlcc-card rlcc-card--wide"
        }, h("h3", {
            className: "rlcc-card-title"
        }, h("span", {className:"rlcc-card-symbol", "aria-hidden":"true"}, "▤"), "Last Clear Report"), h(ClearReportCard))), h(ConfirmModal, {
            modal: modal,
            onCancel: closeModal,
            onConfirm: acceptModal
        }), h(ToastList, {
            toasts: toasts,
            remove: removeToast
        }));
    }
    onReady(function() {
        const root = document.getElementById("rlcc-settings-root");
        if (!root) return;
        try {
            const tree = h(RLCCErrorBoundary, null, h(App));
            if (wp.element.createRoot) {
                wp.element.createRoot(root).render(tree);
            } else {
                wp.element.render(tree, root);
            }
        } catch (err) {
            renderFatal("dashboard failed to load", err && (err.message || String(err)) || "Unknown error.");
            console.error("CacheNova dashboard mount error:", err);
        }
    });
})();