![npm](https://img.shields.io/npm/v/web-appearance-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-appearance-kit)
![types](https://img.shields.io/npm/types/web-appearance-kit)

*[English](./README.md) · 한국어*

# web-appearance-kit

작은 TypeScript 컬러 스킴 감지기 — `prefers-color-scheme`에서 사용자의 **라이트 / 다크**
외관을 해석하고, 미디어 쿼리는 그대로 둔 채 페이지 색을 바꾸는 **삼성 인터넷의 강제 다크
모드**까지 감지하며, 바뀔 때마다 구독자에게 알립니다.

```bash
npm install web-appearance-kit
```

## API 한눈에 보기

`AppearanceKit`은 싱글톤입니다.

| 멤버 | 타입 | 설명 |
| --- | --- | --- |
| `AppearanceKit.version` | `string` | 설치된 패키지 버전 |
| `AppearanceKit.supported` | `boolean` | 이 환경에서 외관을 판별할 수 있는지 (`value`가 `'unknown'`이 아닌지) |
| `AppearanceKit.value` | `Appearances` | 현재 외관 — `'light'`, `'dark'`, `'unknown'` |
| `AppearanceKit.subscribe(callback)` | `AppearanceUnsubscribe` | 현재 외관으로 `callback`을 즉시 호출하고, 이후 바뀔 때마다 호출 |

`Appearances`는 문자열 유니온 `'unknown' | 'light' | 'dark'`입니다.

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

번들은 `exports: "named"`로 빌드되므로 싱글톤은 `.default` 아래에 있습니다.

```js
const { default: AppearanceKit } = require('web-appearance-kit')

console.log(AppearanceKit.value) // Node에서는 "unknown" — 물어볼 화면이 없습니다
```

## UMD (브라우저 `<script>`)

전역 `AppearanceKit`은 네임스페이스 객체이고, 싱글톤은 `AppearanceKit.default`입니다.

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

값 타입은 `Appearances`, 인스턴스 형태는 `AppearanceKitInstance`, `subscribe`의 콜백과
반환 타입은 `AppearanceSubscriber`, `AppearanceUnsubscribe`로 export됩니다.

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

`subscribe`는 외관을 지켜보다가 바뀔 때마다 콜백을 호출합니다. **unsubscribe** 함수를
반환하며, 호출하면 구독이 끝납니다.

```js
import AppearanceKit from 'web-appearance-kit'

// 현재 외관으로 즉시 한 번 호출되고, 이후 바뀔 때마다 다시 호출됩니다.
const unsubscribe = AppearanceKit.subscribe((appearance) => {
  console.log('현재 외관:', appearance)
})

// 구독 해제
unsubscribe()
```

CommonJS / UMD에서는 싱글톤의 메서드로 씁니다:
`require('web-appearance-kit').default.subscribe(...)` /
`window.AppearanceKit.default.subscribe(...)`.

### 동기화 방식

- 콜백은 **구독 시 한 번**, 현재 외관으로 동기 호출되고, 이후 바뀔 때마다 호출됩니다.
  같은 값이 반복되면 중복 제거됩니다.
- 모든 구독은 `(prefers-color-scheme: dark)` 미디어 쿼리의 `change` 리스너 **하나**를
  공유합니다. 첫 구독자와 함께 붙고 마지막 구독자와 함께 떨어집니다. `MediaQueryList`가
  `EventTarget`이 아닌 환경(Safari < 14, IE 10–11)에서는
  [web-event-kit](https://github.com/pjy0509/web-event-kit)이 레거시 `addListener` /
  `removeListener`로 대신 처리합니다.
- **삼성 인터넷의 강제 다크 모드는 이벤트를 발생시키지 않으므로**, 그곳에서는 구독자가 있는
  동안 엔진을 **2초**마다 폴링합니다.
- 한 콜백이 던진 예외는 다른 콜백을 막지 않습니다 — 콘솔에 드러나도록 비동기로 다시
  던집니다.

---

## 참고

- **`value`는 접근할 때마다 새로 읽습니다.** 읽기 사이에 캐시하지 않으므로 구독자가 없어도
  항상 최신 값입니다.
- **선호 없음은 `'light'`로 읽힙니다.** `prefers-color-scheme`을 이해하지만 선호가 설정되지
  않은 브라우저(`no-preference`)는 플랫폼이 실제로 그리는 대로 `'light'`가 됩니다.
  `'unknown'`은 아예 답할 수 없는 환경을 위해 남겨 둡니다.
- **삼성 인터넷은 질의하지 않고 측정합니다.** 강제 다크 모드는 미디어 쿼리 값과 상관없이
  페이지를 어둡게 하므로, 삼성 인터넷에서는 1×1 흰색 SVG를 캔버스에 그리고 픽셀을 다시
  읽습니다 — 순백이 아니면 엔진이 페이지를 어둡게 하고 있다는 뜻입니다. 이 이미지는
  비동기로 디코딩되므로 처음 사용한 직후 잠깐은 미디어 쿼리가 대신 답하고, 측정이 준비되는
  즉시 구독자에게 알립니다. 캔버스를 읽을 수 없으면 계속 미디어 쿼리가 답합니다.
- **서버 사이드 렌더링 중 import해도 안전합니다.** 미디어 쿼리와 측정용 이미지는 import
  시점이 아니라 처음 사용할 때 만들어집니다. Node에서 `value`는 `'unknown'`이고,
  `subscribe`는 `'unknown'`으로 한 번 호출한 뒤 다시 호출하지 않습니다.
- **싱글톤은 동결(freeze)되어 있습니다.** 어떤 멤버에 대입해도 무시됩니다(strict
  모드에서는 예외).
- **CJS/UMD의 `.default`**는 default export와 named export를 함께 유지한 결과입니다.

## 브라우저 지원

**IE 9**까지 동작합니다. 외관을 읽으려면 `prefers-color-scheme`(Chrome 76, Safari 12.1,
Firefox 67, Samsung Internet 12)이 필요하며, 그보다 오래된 엔진과 모든 IE는
`'unknown'`을 반환합니다.
