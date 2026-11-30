![npm](https://img.shields.io/npm/v/web-appearance-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-appearance-kit)
![types](https://img.shields.io/npm/types/web-appearance-kit)

*English · [한국어](./README.ko.md)*

# web-appearance-kit

A tiny TypeScript color-scheme detector — resolves the user's **light / dark**
appearance from `prefers-color-scheme`, sees through **Samsung Internet's forced dark
mode** (which recolours pages without touching the media query), and notifies
subscribers on every change.

```bash
npm install web-appearance-kit
```

## API at a glance

`AppearanceKit` is a singleton.

| Member | Type | Description |
| --- | --- | --- |
| `AppearanceKit.version` | `string` | The installed package version |
| `AppearanceKit.supported` | `boolean` | Whether the appearance can be determined here (`value` is not `'unknown'`) |
| `AppearanceKit.value` | `Appearances` | The current appearance — `'light'`, `'dark'`, or `'unknown'` |
| `AppearanceKit.subscribe(callback)` | `AppearanceUnsubscribe` | Calls `callback` now with the current appearance, then on every change |

`Appearances` is the string union `'unknown' | 'light' | 'dark'`.

---

## ESM

```js
import AppearanceKit from 'web-appearance-kit'

console.log(AppearanceKit.value)     // "dark"
console.log(AppearanceKit.supported) // true

const unsubscribe = AppearanceKit.subscribe((appearance) => {
  document.documentElement.setAttribute('data-theme', appearance === 'dark' ? 'dark' : 'light')
})
```

## CommonJS

The bundle is built with `exports: "named"`, so the singleton lives under `.default`:

```js
const { default: AppearanceKit } = require('web-appearance-kit')

console.log(AppearanceKit.value) // "unknown" under Node — there is no screen to ask
```

## UMD (browser `<script>`)

The global `AppearanceKit` is a namespace object; the singleton is `AppearanceKit.default`.

```html
<script src="https://unpkg.com/web-appearance-kit/dist/appearance-kit.umd.min.js"></script>
<script>
    var appearance = window.AppearanceKit.default

    appearance.subscribe(function (value) {
        document.documentElement.className = value === 'dark' ? 'theme-dark' : 'theme-light'
    })
</script>
```

## TypeScript

The value type is exported as `Appearances`, the instance shape as `AppearanceKitInstance`,
and `subscribe`'s callback and return types as `AppearanceSubscriber` and
`AppearanceUnsubscribe`.

```ts
import AppearanceKit, {
  type Appearances,
  type AppearanceKitInstance,
  type AppearanceSubscriber,
  type AppearanceUnsubscribe,
} from 'web-appearance-kit'

function themeOf(appearance: Appearances): 'light' | 'dark' {
  return appearance === 'dark' ? 'dark' : 'light'
}

const onChange: AppearanceSubscriber = (appearance) => render(themeOf(appearance))
const off: AppearanceUnsubscribe = AppearanceKit.subscribe(onChange)
```

## Observing changes

`subscribe` watches the appearance and calls your callback whenever it changes. It
returns an **unsubscribe** function — call it to stop.

```js
import AppearanceKit from 'web-appearance-kit'

// Fires once immediately with the current appearance, then again on every change.
const unsubscribe = AppearanceKit.subscribe((appearance) => {
  console.log('appearance is now', appearance)
})

// Stop listening
unsubscribe()
```

In CommonJS / UMD the method lives on the singleton:
`require('web-appearance-kit').default.subscribe(...)` /
`window.AppearanceKit.default.subscribe(...)`.

### How it stays in sync

- The callback is invoked **once on subscribe**, synchronously, with the current
  appearance, then on every change. Repeated identical values are de-duplicated.
- All subscriptions share **one** `change` listener on the
  `(prefers-color-scheme: dark)` media query, attached with the first subscriber and
  released with the last. Where `MediaQueryList` is not an `EventTarget` (Safari < 14,
  IE 10–11) [web-event-kit](https://github.com/pjy0509/web-event-kit) falls back to the
  legacy `addListener` / `removeListener` pair.
- **Samsung Internet's forced dark mode fires no event**, so while anyone is subscribed
  there the engine is also polled every **2 seconds**.
- An exception thrown by one callback does not stop the others — it is re-thrown
  asynchronously so it still surfaces in the console.

---

## Notes

- **`value` is read fresh on every access.** Nothing is cached between reads, so it is
  always current even with no subscribers.
- **No preference reads as `'light'`.** A browser that understands
  `prefers-color-scheme` but has no preference set (`no-preference`) resolves to
  `'light'`, matching how the platform itself renders. `'unknown'` is reserved for
  environments that cannot answer at all.
- **Samsung Internet is probed, not queried.** Its forced dark mode darkens pages
  regardless of what the media query reports, so on Samsung Internet the kit draws a 1×1
  white SVG to a canvas and reads the pixel back — anything but pure white means the
  engine is darkening the page. The probe image decodes asynchronously, so for a moment
  after first use the media query answers instead; subscribers are notified as soon as the
  probe is ready. If the canvas cannot be read, the media query stays in charge.
- **Safe to import during server-side rendering.** The media query and the probe are
  created on first use, not at import. Under Node `value` is `'unknown'`, and `subscribe`
  calls back once with `'unknown'` and never again.
- **The singleton is frozen.** Assigning to any member is a no-op (and throws in strict
  mode).
- **`.default` in CJS/UMD** is a consequence of keeping both a default and named
  exports.

## Browser support

Runs down to **IE 9**. Reading the appearance needs `prefers-color-scheme` (Chrome 76,
Safari 12.1, Firefox 67, Samsung Internet 12); older engines — and every version of IE —
report `'unknown'`.
