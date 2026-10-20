plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.daywin.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.daywin.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        viewBinding = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.appcompat:appcompat:1.6.1")
    implementation("com.google.android.material:material:1.11.0")
    implementation("androidx.constraintlayout:constraintlayout:2.1.4")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("org.json:json:20231013")
}

// Frontend path is rooted beside DayWinAndroid in the repository layout.
// Use npm's platform-independent script so builds work on Windows, macOS,
// and Linux. Always rebuild and replace the matching generated asset set.
val reactAppDir = file("${project.rootDir.parentFile}/daywin_v2/daywin-v2-main/obsessiondashboard-main")
val reactDistDir = file("${reactAppDir}/dist")

tasks.register<Exec>("buildReactApp") {
    group = "daywin"
    description = "Builds the React frontend for the Android WebView"
    workingDir = reactAppDir
    commandLine("npm", "run", "build")
    isIgnoreExitValue = false
}

tasks.register<Copy>("copyReactAssets") {
    group = "daywin"
    description = "Copies the latest Vite bundle into Android assets"
    dependsOn("buildReactApp")
    from(reactDistDir)
    into(layout.projectDirectory.dir("src/main/assets"))
    duplicatesStrategy = DuplicatesStrategy.INCLUDE
}

tasks.named("preBuild") {
    dependsOn("copyReactAssets")
}
