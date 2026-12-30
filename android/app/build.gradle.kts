plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The build number comes from the build workflow (run number + 1000, as for the iPad)
val buildNumber = (System.getenv("STAND_BUILD") ?: "1").toInt()

android {
    namespace = "app.stand.android"
    compileSdk = 36
    defaultConfig {
        // (the same name as the iPad app's: com.paulo.stand — it can never change once on Google Play)
        applicationId = "com.paulo.stand"
        minSdk = 29          // Android 10: the oldest the current WebView (Chrome) still updates on
        targetSdk = 36       // what Google Play asks for new apps
        versionCode = buildNumber
        versionName = System.getenv("STAND_VERSION") ?: "1.0"
    }
    // Signed for Google Play only in the build workflow: the key lives in GitHub's secrets, never here
    val ks = System.getenv("STAND_KEYSTORE")
    if (ks != null) {
        signingConfigs {
            create("release") {
                storeFile = file(ks)
                storeType = System.getenv("STAND_KEYSTORE_TYPE") ?: "pkcs12"
                storePassword = System.getenv("STAND_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("STAND_KEY_ALIAS")
                keyPassword = System.getenv("STAND_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            if (ks != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    // the web part of Stand (the same files as on the iPad), put in at build time
    sourceSets["main"].assets.srcDirs("build/www-assets")
    // The instrument sounds (about 200 MB) are too big for the app itself on Google Play: they come
    // with it as a pack installed at the same time (soundpack). A test build carries them inside.
    sourceSets["debug"].assets.srcDirs("build/sounds-assets")
    assetPacks += listOf(":soundpack")
    androidResources { noCompress += listOf("pdf", "mp3", "wasm", "bcmap", "pfb", "ttf") }
}

// Copies Stand's web files (index.html, js, css, …) into the app, as the iPad's build does
val copyWeb by tasks.registering(Sync::class) {
    val root = rootProject.projectDir.parentFile
    from(root) {
        include("index.html", "media.html", "manifest.webmanifest")
        include("css/**", "js/**", "vendor/**", "icons/**", "covers/**", "examples/**", "img/**")
        exclude("vendor/sounds/**")
    }
    into(layout.buildDirectory.dir("www-assets/www"))
}
val copySounds by tasks.registering(Sync::class) {
    from(rootProject.projectDir.parentFile) { include("vendor/sounds/**") }
    into(layout.buildDirectory.dir("sounds-assets/www"))
}
tasks.named("preBuild") { dependsOn(copyWeb, copySounds) }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core:1.16.0")
    implementation("com.google.android.gms:play-services-mlkit-document-scanner:16.0.0")
    // reading words and a wink: Google's readers inside Stand itself (they work at once, even offline);
    // a photo's subject: Play services fetches its reader once (asked for ahead, StandExtras.prepare)
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.mlkit:face-detection:16.1.7")
    implementation("com.google.android.gms:play-services-mlkit-subject-segmentation:16.0.0-beta1")
    implementation("androidx.camera:camera-camera2:1.4.2")
    implementation("androidx.camera:camera-lifecycle:1.4.2")
    // a new version on Google Play offered inside Stand
    implementation("com.google.android.play:app-update:2.1.0")
}
