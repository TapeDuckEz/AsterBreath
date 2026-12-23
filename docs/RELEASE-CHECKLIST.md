# Rights and release checklist

This document records the preliminary review of the BreathFlow source tree and npm lockfile on 24 December 2026. It is not a legal clearance opinion or a complete license bundle for a distributable binary.

## Original project and third-party material

- The app is an independent breathing-session timer. Its interface, phase prompts, visual animations and application logic are developed in this repository. The procedural icon generator is in `scripts/generate-assets.cjs`; the achievement illustrations are in `assets/achievements/`. All 12 achievement illustrations were visually reviewed: they depict generic astronomical objects, with no identifiable third-party logo or character. The visual check does not establish ownership; record the original source or generation history of contributed illustrations before distributing them.
- No official Wim Hof Method logos, course recordings, voice recordings or music were identified in the reviewed source tree. Do not copy or market the app using another project's protected visual identity or instructional materials.
- General breathing methods and timing concepts are different from copyrighted expression. See the [U.S. Copyright Office's explanation](https://www.copyright.gov/help/faq/faq-protect.html) and the [official method reference](https://www.wimhofmethod.com/breathing-exercises/). This project is not affiliated with Wim Hof Method or Innerfire. See [the rightsholder's terms](https://www.wimhofmethod.com/conditions).
- The repository does not currently grant a general open-source license for its own application code and artwork. Third-party components retain their own licenses.

## Name

The former title, BreathFlow, was replaced with AsterBreath after a preliminary name search. The former name already appears in the breathing-app category ([Google Play](https://play.google.com/store/apps/details?id=com.breathflow.breathe), [App Store](https://apps.apple.com/us/app/breathflow-breathing-exercises/id6757087451)), and [SnoreLab uses BreathFlow™](https://www.snorelab.com/insights/snorelab-launches-breathflow-tm-a-new-way-to-understand-your-breathing-stability-during-sleep) for a breathing-related feature. AsterBreath did not produce an exact match for a breathing app in the preliminary web search; clear the new name before public distribution. A marketplace search is not a trademark or patent clearance; check the official registers in intended release countries. Do not change the existing installed application's package identifier without a data migration plan.

## Dependency licensing

The lockfile contains 671 non-root package entries (including development tools, platform-specific packages and multiple installed versions). Direct dependencies and their declared licenses:

| Components | License |
|---|---|
| Expo, Expo Haptics, Expo Keep Awake, Expo SQLite, Expo Status Bar, Expo Metro Runtime | MIT |
| React, React DOM, React Native, React Native Web | MIT |
| React Native SVG, React Native Safe Area Context | MIT |
| @types/react | MIT |
| TypeScript | Apache-2.0 |

The lockfile primarily uses permissive licenses (MIT, ISC, BSD, Apache-2.0, Blue Oak, CC0 and similar). Pay particular attention to:

- `caniuse-lite` (CC-BY-4.0): attribution and related terms if redistributed.
- `lightningcss` and platform-specific packages (MPL-2.0): comply with applicable file-level source and notice requirements if distributing covered files.
- `node-forge` (BSD-3-Clause OR GPL-2.0): the BSD option is available subject to its terms.
- `qrcode-terminal` 0.11.0 and `requireg` 0.2.2 lack a standardized license value in this lockfile. Their upstream projects publish [Apache-2.0 and a bundled MIT QR-code notice](https://github.com/gtanner/qrcode-terminal/blob/master/LICENSE) and [MIT terms](https://github.com/h2non/requireg#license), respectively. The LICENSE files in the exact installed versions were also checked: qrcode-terminal 0.11.0 contains Apache-2.0; requireg 0.2.2 contains MIT (Tomas Aparicio, 2013).

The lockfile review is not an inventory of the native code inside Android/iOS builds. Before shipping an APK/IPA or web bundle:

1. Generate a third-party notice inventory from the actual installed package versions and the native dependency artifacts included in the release.
2. Preserve copyright, license and NOTICE files, attributions and any applicable source availability requirements.
3. Confirm artwork provenance, clear the app name and branding, and review relevant patents/trademarks and store requirements for the target jurisdictions.
4. Re-run the tests and verify installation, offline operation, phase timing, interruptions and accessibility on physical devices.

Do not advertise clinical effects. Keep the in-app safety warnings visible and allow users to end breath holds at any time.
