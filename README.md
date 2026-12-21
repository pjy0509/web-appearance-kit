![npm](https://img.shields.io/npm/v/web-appearance-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-appearance-kit)
![types](https://img.shields.io/npm/types/web-appearance-kit)

*English · [한국어](./README.ko.md)*

# web-appearance-kit

A TypeScript library that detects the user's light or dark appearance, in every browser from IE 9 up.

- Detects light and dark from `prefers-color-scheme`.
- Detects Samsung Internet's forced dark mode, which `prefers-color-scheme` does not show.
- Calls subscribers on every change.

```bash
npm install web-appearance-kit
```

## API at a glance

| Member | Type | Description |
| --- | --- | --- |
| `AppearanceKit.version` | `string` | Installed package version |
| `AppearanceKit.supported` | `boolean` | Whether the appearance can be detected now (`value` is not `'unknown'`) |
| `AppearanceKit.value` | `Appearances` | Current appearance: `'light'`, `'dark'` or `'unknown'` |
| `AppearanceKit.subscribe(callback)` | `AppearanceUnsubscribe` | Call `callback` with the current appearance now · then on every change |

| Type | Definition |
| --- | --- |
| `Appearances` | `'unknown' \| 'light' \| 'dark'` |
| `AppearanceSubscriber` | `(appearance: Appearances) => void` |
| `AppearanceUnsubscribe` | `() => void` · unsubscribe |
| `AppearanceKitInstance` | Type of `AppearanceKit` |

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

```js
const { default: AppearanceKit } = require('web-appearance-kit')

console.log(AppearanceKit.value) // "unknown" in Node
```

## UMD (browser `<script>`)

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

```js
import AppearanceKit from 'web-appearance-kit'

const unsubscribe = AppearanceKit.subscribe((appearance) => {
  console.log('appearance is now', appearance) // now, then on every change
})

unsubscribe() // unsubscribe
```

- The callback is called synchronously on subscribe, then only when the value changes.
- Calling the returned function unsubscribes. Calling it again does nothing.
- On Samsung Internet the appearance is detected again every 2 seconds while a subscription is active.
- After the last unsubscribe, no listener or timer is left.
- An error thrown by one callback does not stop the others. It is thrown again asynchronously and shows in the
  console.

## Notes

- The appearance is detected again on every access to `value`, with or without subscribers.
- A browser with `prefers-color-scheme` and no preference set (`no-preference`) returns `'light'`. `'unknown'`
  is returned only where the appearance cannot be detected.
- On Samsung Internet, `value` comes from forced dark mode detection, whatever `prefers-color-scheme` says:
  `'dark'` while forced dark mode darkens the page, `'light'` otherwise.
  - Right after first use, until the detection is ready, `value` follows `prefers-color-scheme`. Subscribers
    are called when the detected value differs from `prefers-color-scheme`.
  - Where a Content Security Policy restricts `img-src` or `default-src`, add `data:` to it. Without it, forced
    dark mode is not detected, `value` follows `prefers-color-scheme`, and the browser logs a policy violation.
  - Samsung Internet is detected from the `navigator.userAgent` read when the module loads. Setting
    `PlatformKit.userAgent` in the page's own web-platform-kit does not change the Samsung Internet detection.
- Importing does not throw in Node or during server-side rendering. There, `value` is `'unknown'`, and
  `subscribe` calls back once with `'unknown'` and never again.
- When the module loads in a browser, the web-platform-kit bundled in this package reads
  `navigator.userAgent` and, on Chromium browsers in a secure context (HTTPS), calls
  `navigator.userAgentData.getHighEntropyValues()`. The media query and forced dark mode detection start on
  first use.
- `AppearanceKit` is frozen. Assigning to a member changes nothing, and throws in strict mode.

## Browser support

Runs down to **IE 9**.

| Browser | `value` |
| --- | --- |
| Chrome 76+, Edge 79+, Firefox 67+, Safari 12.1+, iOS Safari 13+, Opera 62+ | `'light'` or `'dark'` from `prefers-color-scheme` |
| Samsung Internet | Forced dark mode detection · before it is ready or where it cannot run: `prefers-color-scheme` from 14.2, `'unknown'` before |
| Older browsers, IE 9–11, Node | `'unknown'` |

Changes reach subscribers in Safari 12.1–13 and iOS Safari 13 too, whose `MediaQueryList` has no
`addEventListener`.

Versions are from MDN's browser-compat-data.
