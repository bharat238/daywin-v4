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

// ═══════════════════════════════════════════════════════════════
// AUTOMATIC REACT SYNC (Sync-on-Run)
// This task automatically builds your React project and copies 
// the latest files to the Android app every time you click "Run".
// ═══════════════════════════════════════════════════════════════

val reactDir = file("${project.rootDir.parentFile}/daywin_v2/daywin-v2-main/obsessiondashboard-main")

tasks.register<Exec>("installReactDeps") {
    group = "daywin"
    description = "Installs React frontend dependencies via npm ci"
    workingDir = reactDir

    // npm ci installs exactly from package-lock.json — reproducible on every machine
    commandLine("cmd", "/c", "npm ci")

    standardOutput = System.out
    errorOutput = System.err
}

tasks.register<Exec>("buildReactApp") {
    group = "daywin"
    description = "Builds the React frontend"
    dependsOn("installReactDeps")
    workingDir = reactDir

    // Windows-specific execution
    commandLine("cmd", "/c", "npm run build")

    standardOutput = System.out
    errorOutput = System.err
}

tasks.register<Copy>("copyReactAssets") {
    group = "daywin"
    description = "Copies React build to Android assets"
    dependsOn("buildReactApp")

    from("${reactDir}/dist")
    into("src/main/assets")
}

// Attach these tasks to the standard Android build cycle
afterEvaluate {
    tasks.named("preBuild") {
        dependsOn("copyReactAssets")
    }
}
