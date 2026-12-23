# AsterBreath

[English](#english) · [Русский](#русская-версия)

## English

AsterBreath is an independent breathing practice timer for Android and iOS. It lets you set your own pace, manage rounds, and keep a personal session journal. No account or server connection is required.

### Features

- Three breathing paces and customizable numbers of cycles and rounds.
- Visual guidance for inhalation, exhalation, breath holds, and recovery.
- Timed or manual breath holds that can be ended early.
- Pause, resume, and stop at any point. Interrupted holds do not resume automatically.
- Three space-inspired themes: Orbit, Nebula, and Constellation, with motion and haptic feedback settings.
- Session history, comparisons with previous sessions, and 12 achievements that do not reward longer breath holds.

Settings and practice history stay on the device. The app has no backend, accounts, or analytics.

### Download and run

You need [Node.js 22](https://nodejs.org/) with npm and a computer. To run on a phone, use a compatible version of Expo Go. For an Android emulator, install Android Studio and the Android SDK.

[Download the source ZIP](https://github.com/TapeDuckEz/AsterBreath/archive/refs/heads/main.zip) and extract it, or clone the repository with [Git](https://git-scm.com/):

```bash
git clone https://github.com/TapeDuckEz/AsterBreath.git
cd AsterBreath
```

Open a terminal in the folder containing `package.json`:

```bash
npm ci
npm start
```

Scan the QR code with a compatible version of Expo Go, or run the project on an emulator or in your browser:

```bash
npm run android
npm run ios
npm run web
```

The iOS simulator requires macOS and Xcode. The project uses TypeScript, React Native, and Expo SDK 54.

### Build and test

```bash
npm run typecheck
npm test
npm run export:android
npm run export:ios
```

The export commands validate the JavaScript bundles; they do not produce an APK or IPA. To build an Android preview APK using EAS:

```bash
npx eas-cli build --platform android --profile preview
```

You will need an [Expo account](https://expo.dev/). Sign in with `npx eas-cli login` and configure EAS if prompted. Once the build succeeds, download the APK from the EAS build link and install it on Android. A prebuilt APK is not included in this repository.

### Safety

Breath-hold exercises can cause dizziness or loss of consciousness. Practice only while sitting or lying down in a safe place, never in or near water, while driving, or in any other hazardous situation. Do not force your breathing or holds. If you feel uncomfortable, stop and return to normal breathing. Consult a healthcare professional if you have a medical condition or concerns.

AsterBreath is not a medical device and makes no therapeutic claims. Timing options are timer settings, not medical recommendations.

[Rights and third-party licenses](docs/RELEASE-CHECKLIST.md).

---

## Русская версия

Независимый таймер дыхательных практик для Android и iOS. Помогает следить за ритмом дыхания, управлять раундами и вести личную историю занятий. Не требует аккаунта или подключения к серверу.

### Возможности

- Три темпа дыхания и настраиваемое количество циклов и раундов.
- Визуальный таймер вдоха, выдоха, задержки и восстановления.
- Задержка по таймеру или до нажатия кнопки; возможность завершить её раньше.
- Пауза, возобновление и досрочное завершение. При прерывании задержка не продолжается автоматически.
- Три космические темы: Орбита, Туманность и Созвездие. Настройки движения и виброотклика.
- История практик, сравнение с предыдущей сессией и 12 достижений без соревнований на длительность задержки.

История и настройки хранятся на устройстве. Серверной части, аккаунтов и аналитики в приложении нет.

### Скачать и запустить

**Что нужно:** [Node.js 22](https://nodejs.org/) с npm, компьютер и доступ к репозиторию. Для запуска на телефоне понадобится совместимая версия Expo Go; для Android-эмулятора — Android Studio с Android SDK.

Скачайте [ZIP с исходниками](https://github.com/TapeDuckEz/AsterBreath/archive/refs/heads/main.zip) и распакуйте его (или выберите Code → Download ZIP на GitHub). Если установлен [Git](https://git-scm.com/), можно клонировать проект:

```bash
git clone https://github.com/TapeDuckEz/AsterBreath.git
cd AsterBreath
```

Откройте терминал в папке проекта, где находится `package.json`. Затем выполните:

```bash
npm ci
npm start
```

Отсканируйте QR-код в совместимой версии Expo Go или откройте приложение в эмуляторе:

```bash
npm run android
npm run ios
npm run web
```

Для iOS-симулятора нужен macOS и Xcode. Проект написан на TypeScript с React Native и Expo SDK 54.

### Сборка и тестирование

```bash
npm run typecheck
npm test
npm run export:android
npm run export:ios
```

Экспорт проверяет JavaScript-бандлы, но не создаёт APK или IPA. Для тестовой установки на Android предусмотрен профиль EAS Build:

```bash
npx eas-cli build --platform android --profile preview
```

Понадобится [учётная запись Expo](https://expo.dev/). Войдите командой `npx eas-cli login`; при первом запуске настройте проект EAS, если CLI предложит это сделать. После успешной сборки скачайте APK по ссылке из EAS и установите его на Android. Готовый APK в репозиторий не включён.

### Безопасность

Дыхательные практики с задержкой могут вызвать головокружение или потерю сознания. Занимайтесь только сидя или лёжа в безопасном месте, никогда в воде, рядом с ней, за рулём или в другой опасной ситуации. Не форсируйте дыхание и задержки: при дискомфорте остановитесь и дышите обычно. При наличии медицинских противопоказаний или сомнений проконсультируйтесь с врачом.

AsterBreath не является медицинским устройством и не обещает лечебных эффектов. Выбранные интервалы — настройки таймера, а не медицинские рекомендации.

[Права и сторонние лицензии](docs/RELEASE-CHECKLIST.md).
