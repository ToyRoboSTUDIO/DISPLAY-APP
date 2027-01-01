# Carousel Presenter for Android, Chromebook and Google TV

Same app as the desktop version, in three ways to run it on Google / Android devices.

## 1. Install as a web app (no build needed)
Host the `www/` folder on any HTTPS site (GitHub Pages, Netlify, your own server).
Open it in Chrome on Android or a Chromebook, then menu > "Install app" / "Add to Home screen".
It works offline after the first visit and keeps your settings and images on the device.

## 2. Build an APK with GitHub (no Android tools on your computer)
1. Put this folder in a GitHub repository.
2. Open the Actions tab > "Build Android APK" > Run workflow.
3. Download `CarouselPresenter-debug-apk` from the finished run, unzip it and copy `app-debug.apk` to your device.
   On the device, allow "Install unknown apps" for your file manager, then open the APK.

## 3. Build on your own computer
Needs Node 20+, JDK 17+ and the Android SDK (Android Studio installs it).
    npm install
    npm run apk        # writes android/app/build/outputs/apk/debug/app-debug.apk
    npm run open       # or open the project in Android Studio

After you change anything in `www/`, run `npm run sync`.

## Notes
- Debug APKs are fine for your own devices. Publishing on Google Play needs a signed release build.
- The Android TV / Google TV launcher entry is included. Use the remote's D-pad: left/right = previous/next.
- Presenter mode uses the browser's fullscreen. Exit with the Back button.
- Touch: swipe to move, tap a side card to jump to it.
