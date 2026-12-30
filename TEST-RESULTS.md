# Verification status — v1.0 (30 December 2026)

## Passed in the build environment
- 11/11 JVM stamp-rule checks: freshness at time and boundary, rejection of stale/future/missing fixes, coordinate formatting, negative coordinate values, invalid latitude/longitude/NaN and valid endpoints.
- Native Java source compiled against Android SDK 35. D8 created the Android DEX; Android resources linked successfully.
- APK was aligned, signed with an isolated development certificate, and successfully verified by Android's apksigner. Android manifest inspection confirmed launch activity, Android 10+ minimum, camera/coarse/fine location permissions, and no Internet permission.
- Separate web preview: sample photo rendered with fictional location and downloaded as JPEG.

## Not yet tested on physical Android
- Runtime camera permissions, direct live camera preview, shutter/orientation and return to preview.
- Genuine GPS fix, permission denial, stale fix, date/time overlay and image quality.
- Gallery save and share on the intended phone; Android OEM compatibility.
- Gradle/GitHub Actions build (workflow supplied; current APK compiled directly with SDK tools).

Install this debug APK on a test device first. Test the sample, then an actual photo. Do not treat the GPS stamp as tamper-proof evidence. A new debug signing certificate may require uninstalling this build before installing a separately built APK.
