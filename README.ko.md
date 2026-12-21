![npm](https://img.shields.io/npm/v/web-appearance-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-appearance-kit)
![types](https://img.shields.io/npm/types/web-appearance-kit)

*[English](./README.md) · 한국어*

# web-appearance-kit

IE 9 이상의 모든 브라우저에서 사용자의 라이트·다크 외관을 감지하는 TypeScript 라이브러리입니다.

- `prefers-color-scheme`으로 라이트·다크를 감지합니다.
- `prefers-color-scheme`에 반영되지 않는 삼성 인터넷의 강제 다크 모드를 감지합니다.
- 외관이 바뀔 때마다 구독자의 콜백을 호출합니다.

```bash
npm install web-appearance-kit
```

## API 한눈에 보기

| 멤버 | 타입 | 설명 |
| --- | --- | --- |
| `AppearanceKit.version` | `string` | 설치된 패키지 버전 |
| `AppearanceKit.supported` | `boolean` | 현재 외관 감지 가능 여부(`value`가 `'unknown'`이 아님) |
| `AppearanceKit.value` | `Appearances` | 현재 외관: `'light'`, `'dark'`, `'unknown'` |
| `AppearanceKit.subscribe(callback)` | `AppearanceUnsubscribe` | 현재 외관으로 `callback` 즉시 호출 · 이후 바뀔 때마다 호출 |

| 타입 | 정의 |
| --- | --- |
| `Appearances` | `'unknown' \| 'light' \| 'dark'` |
| `AppearanceSubscriber` | `(appearance: Appearances) => void` |
| `AppearanceUnsubscribe` | `() => void` · 구독 해제 |
| `AppearanceKitInstance` | `AppearanceKit`의 타입 |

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

console.log(AppearanceKit.value) // Node에서는 "unknown"
```

## UMD (브라우저 `<script>`)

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

## 변경 감지

```js
import AppearanceKit from 'web-appearance-kit'

const unsubscribe = AppearanceKit.subscribe((appearance) => {
  console.log('현재 외관:', appearance) // 즉시 한 번, 이후 바뀔 때마다
})

unsubscribe() // 구독 해제
```

- 콜백은 구독할 때 현재 외관으로 동기 호출되고, 이후 값이 바뀔 때만 호출됩니다.
- 반환된 함수를 호출하면 구독이 해제됩니다. 다시 호출하면 무시됩니다.
- 삼성 인터넷에서는 구독이 있는 동안 2초마다 외관을 다시 감지합니다.
- 마지막 구독을 해제하면 리스너와 타이머가 모두 해제됩니다.
- 한 콜백에서 발생한 예외는 다른 콜백의 호출을 막지 않습니다. 예외는 비동기로 다시 발생하며 콘솔에 표시됩니다.

## 참고

- `value`에 접근할 때마다 외관을 다시 감지합니다. 구독 여부와 관계없습니다.
- `prefers-color-scheme`을 지원하지만 선호가 설정되지 않은(`no-preference`) 브라우저에서는 `'light'`를 반환합니다.
  `'unknown'`은 외관을 감지할 수 없는 환경에서만 반환합니다.
- 삼성 인터넷에서는 `prefers-color-scheme` 값과 관계없이 강제 다크 모드 감지 결과를 반환합니다. 강제 다크 모드가
  페이지를 어둡게 표시하면 `'dark'`, 그렇지 않으면 `'light'`입니다.
  - 처음 사용한 직후 감지가 준비되기 전까지는 `prefers-color-scheme` 값을 반환합니다. 감지 결과가
    `prefers-color-scheme` 값과 다르면 구독자의 콜백을 호출합니다.
  - `img-src` 또는 `default-src`를 제한하는 Content Security Policy에는 `data:`를 추가합니다. 추가하지 않으면
    강제 다크 모드를 감지하지 못하고 `prefers-color-scheme` 값을 반환합니다. 브라우저 콘솔에는 정책 위반 오류가
    표시됩니다.
  - 삼성 인터넷 여부는 모듈을 불러올 때의 `navigator.userAgent`로 감지합니다. 페이지에서 사용하는
    web-platform-kit의 `PlatformKit.userAgent`를 변경해도 삼성 인터넷 감지 결과는 바뀌지 않습니다.
- Node나 서버 사이드 렌더링에서 import해도 예외가 발생하지 않습니다. 해당 환경에서 `value`는 `'unknown'`이고,
  `subscribe`는 `'unknown'`으로 콜백을 한 번만 호출합니다.
- 브라우저에서 모듈을 불러오면 패키지에 포함된 web-platform-kit이 `navigator.userAgent`를 참조합니다. 보안
  컨텍스트(HTTPS)의 Chromium 계열 브라우저에서는 `navigator.userAgentData.getHighEntropyValues()`도 호출합니다.
  미디어 쿼리와 강제 다크 모드 감지는 처음 사용할 때 시작합니다.
- `AppearanceKit`은 동결된 객체입니다. 멤버에 값을 할당해도 바뀌지 않고, strict 모드에서는 예외가 발생합니다.

## 브라우저 지원

**IE 9**까지 동작합니다.

| 브라우저 | `value` |
| --- | --- |
| Chrome 76+, Edge 79+, Firefox 67+, Safari 12.1+, iOS Safari 13+, Opera 62+ | `prefers-color-scheme`에 따라 `'light'` 또는 `'dark'` |
| 삼성 인터넷 | 강제 다크 모드 감지 결과 · 감지 준비 전이나 감지할 수 없는 환경: 14.2+는 `prefers-color-scheme`, 이전 버전은 `'unknown'` |
| 이전 버전 브라우저, IE 9–11, Node | `'unknown'` |

`MediaQueryList`에 `addEventListener`가 없는 Safari 12.1–13과 iOS Safari 13에서도 변경이 구독자에게
전달됩니다.

버전은 MDN browser-compat-data 기준입니다.
