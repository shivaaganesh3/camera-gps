# GPS Camera — Android
Native Android Java application for Android 10 or newer, with a native live rear-camera view, live GPS/date/time overlay, and full-resolution capture and its LocationManager for foreground GPS. A visible stamp includes latitude, longitude, reported accuracy, GPS fix time, photo/stamp time and optional note. A missing or stale fix is explicitly marked unavailable. GPS fix and capture are separate observations; the stamp is not a proof of presence and the output does not embed GPS EXIF metadata. Photos save to Pictures/GPS Camera through MediaStore. No Internet permission, ads, accounts or external data services.

## Build
Open this project with Android Studio, install Android SDK 35 and use JDK 17+ with Gradle 8.9 (Android Gradle Plugin 8.7.3). Run the app project or execute `gradle assembleDebug`. The debug APK outputs at app/build/outputs/apk/debug/app-debug.apk. Android may require allowing installation from the source app. Do not publish a debug build as a Play Store release.

## Test on a real phone
1. Try sample and check the sample label before saving to the gallery.
2. Open the app, grant camera and precise or approximate location permissions, and confirm the camera and coordinates/accuracy are visible.
3. Take a real photo, then verify date, GPS fix, and legibility. Take another photo and verify the preview resumes.
4. Save and open the JPEG in Gallery; test share. Disable GPS/deny permission and confirm the stamp says unavailable.
5. Rotate the phone and check that the portrait-locked preview and saved image remain readable. Genuine camera, location and gallery behavior require a real Android-device test.

## Automated tests
Run `bash tests/run-unit-tests.sh` with a JDK. Eleven cases cover GPS freshness, missing/future fixes, coordinate precision, negative values, invalid and boundary coordinates. GitHub Actions is configured to run these and assemble a debug APK. Physical-device tests remain separate.

The first launch requests camera and GPS together; grant permission for the live preview and a location fix. Tap Take photo, then Save to gallery. The stamp time and GPS-fix time are distinct.

## Download
A signed development APK is included at [artifacts/gps-camera-debug.apk](artifacts/gps-camera-debug.apk). Install on a test Android 10+ device first. See [verification status](TEST-RESULTS.md) for what was and was not tested. No production signing key is included.
