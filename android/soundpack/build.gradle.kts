// Stand's instrument sounds, installed together with the app from Google Play
plugins { id("com.android.asset-pack") }

assetPack {
    packName.set("soundpack")
    dynamicDelivery { deliveryType.set("install-time") }
}

val copySounds by tasks.registering(Sync::class) {
    from(rootProject.projectDir.parentFile) { include("vendor/sounds/**") }
    into(layout.projectDirectory.dir("src/main/assets/www"))
}
tasks.matching { it.name.startsWith("generate") || it.name.contains("AssetPack") }.configureEach { dependsOn(copySounds) }
