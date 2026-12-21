import packageJSON from "./package.json" with {type: 'json'};
import PlatformKit from 'web-platform-kit';
import EventKit from 'web-event-kit';

declare const global: unknown;

interface GlobalLike {
    document?: Document;
    Image?: typeof Image;

    matchMedia?(query: string): MediaQueryList;

    setInterval?(handler: () => void, timeout: number): unknown;

    clearInterval?(id: unknown): void;

    setTimeout?(handler: () => void, timeout: number): unknown;
}

interface EngineProbe {
    image: HTMLImageElement;
    context: CanvasRenderingContext2D;
}

interface Subscription {
    callback: AppearanceSubscriber;
    active: boolean;
}

/**
 * The resolved color scheme: `'light'`, `'dark'`, or `'unknown'` when it cannot be determined.
 */
export type Appearances = 'unknown' | 'light' | 'dark';
export declare type AppearanceSubscriber = (appearance: Appearances) => void;
export declare type AppearanceUnsubscribe = () => void;

/**
 * Resolves the user's light / dark appearance and reports every change.
 *
 * Reads `prefers-color-scheme` through `matchMedia`, and on Samsung Internet — whose
 * forced dark mode recolors pages without touching the media query — probes the
 * rendering engine directly instead.
 *
 * @remarks
 * The media query and the engine probe are created on first use, so importing during
 * server-side rendering does not throw; `value` is `'unknown'` there. The bundled kits do
 * run at import: web-platform-kit reads `navigator.userAgent` and calls
 * `navigator.userAgentData.getHighEntropyValues()` where it exists, and web-event-kit adds
 * and removes a test listener on a document fragment. Samsung Internet is told from that
 * user agent; a page's own `PlatformKit.userAgent` does not reach the bundled copy.
 *
 * @example
 * ```ts
 * const unsubscribe = AppearanceKit.subscribe(function (appearance) {
 *   document.documentElement.setAttribute('data-theme', appearance === 'dark' ? 'dark' : 'light');
 * });
 * ```
 */
export interface AppearanceKitInstance {
    /**
     * The installed package version.
     */
    readonly version: string;

    /**
     * Whether the appearance can be determined in this environment.
     *
     * @remarks
     * `true` when the browser understands `prefers-color-scheme`, or when the Samsung
     * Internet engine probe is ready. When `false`, {@link AppearanceKitInstance.value}
     * is `'unknown'`.
     */
    get supported(): boolean;

    /**
     * The current appearance: `'light'`, `'dark'`, or `'unknown'`.
     *
     * @remarks
     * Read fresh on every access. A browser that understands the media query but reports no
     * preference resolves to `'light'`. On Samsung Internet the engine probe decides, so a
     * page recolored by its forced dark mode reads `'dark'` even though the media query says
     * otherwise; until the probe image has decoded (a moment after first use) the media query
     * answers instead.
     */
    get value(): Appearances;

    /**
     * Observes the appearance, invoking the callback once immediately and again on every change.
     *
     * @param callback - Invoked synchronously with the current appearance on subscribe, then on each change. Repeated identical values are de-duplicated.
     * @returns An unsubscribe function. Calling it more than once is a no-op.
     *
     * @remarks
     * All subscriptions share one `change` listener on the media query, attached with the
     * first subscriber and released with the last. On Samsung Internet, whose forced dark mode
     * fires no event, the engine is also polled every 2 seconds while anyone is subscribed.
     * An exception thrown by one callback does not stop the others; it is re-thrown
     * asynchronously.
     */
    subscribe(callback: AppearanceSubscriber): AppearanceUnsubscribe;
}

const PREFERS_DARK_QUERY: string = '(prefers-color-scheme: dark)';
const UNSUPPORTED_MEDIA: string = 'not all';
// A 1×1 white SVG. Samsung Internet's forced dark mode recolors images it draws, so a pixel that comes back anything but pure white means the engine is darkening the page.
const SVG_PIXEL_DATA_URL: string = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxIiBoZWlnaHQ9IjEiPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik0wIDBoMXYxSDB6Ii8+PC9zdmc+';
const ENGINE_POLLING_INTERVAL: number = 2000;
const NOOP: () => void = function (): void {
};

function getGlobal(): GlobalLike {
    if (typeof globalThis !== 'undefined') return globalThis as GlobalLike;
    if (typeof self !== 'undefined') return self as GlobalLike;
    if (typeof window !== 'undefined') return window as GlobalLike;
    if (typeof global !== 'undefined') return global as GlobalLike;

    return {};
}

const GLOBAL: GlobalLike = getGlobal();
const SUBSCRIPTIONS: Subscription[] = [];

let mediaQueryList: MediaQueryList | null | undefined = undefined;
let engineProbe: EngineProbe | null | undefined = undefined;
let last: Appearances | null = null;
let releaseMediaQuery: (() => void) | null = null;
let pollingId: unknown = null;

function getMediaQueryList(): MediaQueryList | null {
    if (typeof mediaQueryList !== 'undefined') return mediaQueryList;
    if (typeof GLOBAL.matchMedia !== 'function') return mediaQueryList = null;

    try {
        mediaQueryList = GLOBAL.matchMedia(PREFERS_DARK_QUERY);
    } catch (_: unknown) {
        mediaQueryList = null;
    }

    if (typeof mediaQueryList === 'undefined') mediaQueryList = null;

    return mediaQueryList;
}

function getEngineProbe(): EngineProbe | null {
    if (typeof engineProbe !== 'undefined') return engineProbe;

    const document: Document | undefined = GLOBAL.document;
    const ImageConstructor: typeof Image | undefined = GLOBAL.Image;

    if (typeof document === 'undefined' || document === null || typeof ImageConstructor !== 'function') return engineProbe = null;

    try {
        const canvas: HTMLCanvasElement = document.createElement('canvas');

        canvas.width = 1;
        canvas.height = 1;

        const context: CanvasRenderingContext2D | null = canvas.getContext('2d', {willReadFrequently: true}) as CanvasRenderingContext2D | null;

        if (context === null) return engineProbe = null;

        const image: HTMLImageElement = new ImageConstructor();

        image.onload = refresh;
        image.src = SVG_PIXEL_DATA_URL;

        engineProbe = {image: image, context: context};
    } catch (_: unknown) {
        engineProbe = null;
    }

    return engineProbe;
}

function isSamsungInternet(): boolean {
    return PlatformKit.browser.name === 'samsung';
}

function getAppearanceFromMediaQuery(): Appearances {
    const list: MediaQueryList | null = getMediaQueryList();

    if (list === null || list.media === UNSUPPORTED_MEDIA) return 'unknown';
    if (list.matches) return 'dark';

    return 'light';
}

function getAppearanceFromEngine(): Appearances | null {
    const probe: EngineProbe | null = getEngineProbe();

    // The image decodes asynchronously; drawing it before then paints nothing, which would read as dark.
    if (probe === null || !probe.image.complete || probe.image.naturalWidth === 0) return null;

    try {
        probe.context.clearRect(0, 0, 1, 1);
        probe.context.drawImage(probe.image, 0, 0);

        const data: Uint8ClampedArray = probe.context.getImageData(0, 0, 1, 1).data;

        if (data[3] === 0) return null;
        if ((data[0] & data[1] & data[2]) < 255) return 'dark';

        return 'light';
    } catch (_: unknown) {
        return null;
    }
}

function resolveAppearance(): Appearances {
    if (isSamsungInternet()) {
        const engine: Appearances | null = getAppearanceFromEngine();

        if (engine !== null) return engine;
    }

    return getAppearanceFromMediaQuery();
}

function invoke(subscription: Subscription, appearance: Appearances): void {
    try {
        subscription.callback(appearance);
    } catch (error: unknown) {
        if (typeof GLOBAL.setTimeout === 'function') {
            GLOBAL.setTimeout(function (): void {
                throw error;
            }, 0);
        }
    }
}

function refresh(): void {
    if (SUBSCRIPTIONS.length === 0) return;

    const next: Appearances = resolveAppearance();

    if (next === last) return;

    last = next;

    const snapshot: Subscription[] = SUBSCRIPTIONS.slice();

    for (let i: number = 0; i < snapshot.length; i++) {
        if (snapshot[i].active) invoke(snapshot[i], next);
    }
}

function attach(): void {
    const list: MediaQueryList | null = getMediaQueryList();

    // web-event-kit falls back to `addListener` where MediaQueryList predates EventTarget (Safari < 14, IE 10–11).
    if (list !== null) releaseMediaQuery = EventKit.add(list, 'change', refresh);

    if (isSamsungInternet() && getEngineProbe() !== null && typeof GLOBAL.setInterval === 'function') pollingId = GLOBAL.setInterval(refresh, ENGINE_POLLING_INTERVAL);

    last = resolveAppearance();
}

function detach(): void {
    if (releaseMediaQuery !== null) releaseMediaQuery();
    if (pollingId !== null && typeof GLOBAL.clearInterval === 'function') GLOBAL.clearInterval(pollingId);

    releaseMediaQuery = null;
    pollingId = null;
    last = null;
}

const AppearanceKit: AppearanceKitInstance = {
    version: packageJSON.version,

    get supported(): boolean {
        return resolveAppearance() !== 'unknown';
    },

    get value(): Appearances {
        return resolveAppearance();
    },

    subscribe(callback: AppearanceSubscriber): AppearanceUnsubscribe {
        if (typeof callback !== 'function') return NOOP;

        const subscription: Subscription = {callback: callback, active: true};

        // Bring existing subscribers up to date first, so the newcomer is not told about the change twice.
        if (SUBSCRIPTIONS.length === 0) attach();
        else refresh();

        SUBSCRIPTIONS.push(subscription);

        invoke(subscription, last as Appearances);

        return function unsubscribe(): void {
            if (!subscription.active) return;

            subscription.active = false;

            for (let i: number = 0; i < SUBSCRIPTIONS.length; i++) {
                if (SUBSCRIPTIONS[i] === subscription) {
                    SUBSCRIPTIONS.splice(i, 1);
                    break;
                }
            }

            if (SUBSCRIPTIONS.length === 0) detach();
        };
    },
};

if (typeof Object.freeze === 'function') Object.freeze(AppearanceKit);

export default AppearanceKit;
