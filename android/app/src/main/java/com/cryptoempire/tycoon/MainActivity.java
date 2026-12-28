package com.cryptoempire.tycoon;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.core.content.pm.PackageInfoCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;
import com.unity3d.services.banners.BannerErrorInfo;
import com.unity3d.services.banners.BannerView;
import com.unity3d.services.banners.UnityBannerSize;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final long RETRY_DELAY_MS = 5000L;
    private static final int MAX_AUTO_RETRIES = 5;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean unityInitialized = false;
    private boolean unityInitializing = false;
    private boolean rewardedReady = false;
    private boolean rewardedLoading = false;
    private boolean interstitialReady = false;
    private boolean interstitialLoading = false;
    private boolean bannerWanted = false;
    private BannerView bannerView = null;
    private int rewardedRetryCount = 0;
    private int interstitialRetryCount = 0;

    private final Runnable rewardedRetryRunnable = this::preloadRewarded;
    private final Runnable interstitialRetryRunnable = this::preloadInterstitial;

    private String initStatus = "not_started";
    private String rewardedStatus = "idle";
    private String interstitialStatus = "idle";
    private String bannerStatus = "idle";

    private String pendingNativeIdToken = null;
    private String pendingNativeAccessToken = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        applySystemBarInsetsAndColors();
        initUnityAds();

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            NativeUnityAdsBridge adsBridge = new NativeUnityAdsBridge();
            webView.addJavascriptInterface(adsBridge, "AndroidUnityAds");
            webView.addJavascriptInterface(adsBridge, "AndroidAdMob");
            webView.addJavascriptInterface(new NativeUpdaterBridge(), "AndroidUpdater");
            webView.addJavascriptInterface(new NativeAuthBridge(), "AndroidNativeAuth");
        }

        handleAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    private void applySystemBarInsetsAndColors() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.parseColor("#233342"));
        getWindow().setNavigationBarColor(Color.parseColor("#312315"));
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        View content = findViewById(android.R.id.content);
        if (content != null) {
            ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
                Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        Uri data = intent.getData();
        if (!"com.cryptoempire.tycoon".equals(data.getScheme()) || !"auth".equals(data.getHost())) {
            return;
        }
        String idToken = data.getQueryParameter("id_token");
        String accessToken = data.getQueryParameter("access_token");
        if ((idToken != null && !idToken.isEmpty()) || (accessToken != null && !accessToken.isEmpty())) {
            pendingNativeIdToken = idToken != null ? idToken : "";
            pendingNativeAccessToken = accessToken != null ? accessToken : "";
            dispatchNativeAuthToWeb(pendingNativeIdToken, pendingNativeAccessToken);
        }
    }

    private void dispatchNativeAuthToWeb(String idToken, String accessToken) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null) return;
            String js = "window.__onNativeGoogleAuth && window.__onNativeGoogleAuth("
                + JSONObject.quote(idToken)
                + ", "
                + JSONObject.quote(accessToken == null ? "" : accessToken)
                + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        destroyBannerView();
        super.onDestroy();
    }

    private void initUnityAds() {
        if (unityInitialized || unityInitializing) return;
        unityInitializing = true;
        initStatus = "initializing";
        String gameId = getString(R.string.unity_game_id);
        boolean testMode = getResources().getBoolean(R.bool.unity_test_mode);

        UnityAds.initialize(
            getApplicationContext(),
            gameId,
            testMode,
            new IUnityAdsInitializationListener() {
                @Override
                public void onInitializationComplete() {
                    runOnUiThread(() -> {
                        unityInitializing = false;
                        unityInitialized = true;
                        initStatus = "ready (testMode=" + testMode + ")";
                        preloadRewarded();
                        preloadInterstitial();
                        if (bannerWanted) {
                            loadAndAttachBanner();
                        }
                    });
                }

                @Override
                public void onInitializationFailed(
                    UnityAds.UnityAdsInitializationError error,
                    String message
                ) {
                    runOnUiThread(() -> {
                        unityInitializing = false;
                        unityInitialized = false;
                        initStatus = "init_failed:" + error + (message != null ? " (" + message + ")" : "");
                    });
                }
            }
        );
    }

    private void scheduleRewardedRetry() {
        if (rewardedRetryCount >= MAX_AUTO_RETRIES) return;
        rewardedRetryCount += 1;
        mainHandler.removeCallbacks(rewardedRetryRunnable);
        mainHandler.postDelayed(rewardedRetryRunnable, RETRY_DELAY_MS);
    }

    private void scheduleInterstitialRetry() {
        if (interstitialRetryCount >= MAX_AUTO_RETRIES) return;
        interstitialRetryCount += 1;
        mainHandler.removeCallbacks(interstitialRetryRunnable);
        mainHandler.postDelayed(interstitialRetryRunnable, RETRY_DELAY_MS);
    }

    private void preloadRewarded() {
        if (!unityInitialized || rewardedReady || rewardedLoading) return;
        mainHandler.removeCallbacks(rewardedRetryRunnable);
        String placementId = getString(R.string.unity_rewarded_placement_id);
        rewardedLoading = true;
        rewardedStatus = "loading:" + placementId;
        UnityAds.load(
            placementId,
            new IUnityAdsLoadListener() {
                @Override
                public void onUnityAdsAdLoaded(String id) {
                    runOnUiThread(() -> {
                        rewardedLoading = false;
                        rewardedReady = true;
                        rewardedRetryCount = 0;
                        rewardedStatus = "ready:" + placementId;
                    });
                }

                @Override
                public void onUnityAdsFailedToLoad(
                    String id,
                    UnityAds.UnityAdsLoadError error,
                    String message
                ) {
                    runOnUiThread(() -> {
                        rewardedLoading = false;
                        rewardedReady = false;
                        rewardedStatus =
                            "failed:" + placementId + ":" + error + (message != null ? " (" + message + ")" : "");
                        if (
                            error == UnityAds.UnityAdsLoadError.TIMEOUT
                                || error == UnityAds.UnityAdsLoadError.INTERNAL_ERROR
                        ) {
                            scheduleRewardedRetry();
                        }
                    });
                }
            }
        );
    }

    private void preloadInterstitial() {
        if (!unityInitialized || interstitialReady || interstitialLoading) return;
        mainHandler.removeCallbacks(interstitialRetryRunnable);
        String placementId = getString(R.string.unity_interstitial_placement_id);
        interstitialLoading = true;
        interstitialStatus = "loading:" + placementId;
        UnityAds.load(
            placementId,
            new IUnityAdsLoadListener() {
                @Override
                public void onUnityAdsAdLoaded(String id) {
                    runOnUiThread(() -> {
                        interstitialLoading = false;
                        interstitialReady = true;
                        interstitialRetryCount = 0;
                        interstitialStatus = "ready:" + placementId;
                    });
                }

                @Override
                public void onUnityAdsFailedToLoad(
                    String id,
                    UnityAds.UnityAdsLoadError error,
                    String message
                ) {
                    runOnUiThread(() -> {
                        interstitialLoading = false;
                        interstitialReady = false;
                        interstitialStatus =
                            "failed:" + placementId + ":" + error + (message != null ? " (" + message + ")" : "");
                        if (
                            error == UnityAds.UnityAdsLoadError.TIMEOUT
                                || error == UnityAds.UnityAdsLoadError.INTERNAL_ERROR
                        ) {
                            scheduleInterstitialRetry();
                        }
                    });
                }
            }
        );
    }

    private void loadAndAttachBanner() {
        if (!unityInitialized || !bannerWanted) return;
        if (bannerView != null) {
            return;
        }
        String placementId = getString(R.string.unity_banner_placement_id);
        bannerStatus = "loading:" + placementId;
        bannerView = new BannerView(MainActivity.this, placementId, new UnityBannerSize(320, 50));
        bannerView.setListener(new BannerView.Listener() {
            @Override
            public void onBannerLoaded(BannerView loadedView) {
                runOnUiThread(() -> {
                    if (!bannerWanted || bannerView == null) {
                        destroyBannerView();
                        notifyBannerHeight(0);
                        return;
                    }
                    bannerStatus = "loaded:" + placementId;
                    ViewGroup root = findViewById(android.R.id.content);
                    if (root == null) return;
                    if (loadedView.getParent() instanceof ViewGroup) {
                        ((ViewGroup) loadedView.getParent()).removeView(loadedView);
                    }
                    FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.WRAP_CONTENT,
                        FrameLayout.LayoutParams.WRAP_CONTENT,
                        Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                    );
                    root.addView(loadedView, params);
                    notifyBannerHeight(50);
                });
            }

            @Override
            public void onBannerFailedToLoad(BannerView failedView, BannerErrorInfo errorInfo) {
                runOnUiThread(() -> {
                    String errMsg = errorInfo != null ? errorInfo.errorMessage : "unknown";
                    bannerStatus = "failed:" + placementId + ":" + errMsg;
                    notifyBannerHeight(0);
                    destroyBannerView();
                });
            }
        });
        bannerView.load();
    }

    private void destroyBannerView() {
        if (bannerView != null) {
            if (bannerView.getParent() instanceof ViewGroup) {
                ((ViewGroup) bannerView.getParent()).removeView(bannerView);
            }
            bannerView.destroy();
            bannerView = null;
        }
        notifyBannerHeight(0);
    }

    private void notifyBannerHeight(int heightDp) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null) return;
            String js = "window.__onNativeBannerHeight && window.__onNativeBannerHeight(" + heightDp + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void notifyWeb(String requestId, boolean completed, String reason) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null) return;
            String js = "window.__onNativeAdMobResult && window.__onNativeAdMobResult("
                + JSONObject.quote(requestId)
                + ", "
                + (completed ? "true" : "false")
                + ", "
                + JSONObject.quote(reason)
                + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void notifyUpdateWeb(
        String requestId,
        boolean hasUpdate,
        String versionName,
        String apkUrl,
        String error
    ) {
        runOnUiThread(() -> {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null) return;
            String js = "window.__onNativeUpdateResult && window.__onNativeUpdateResult("
                + JSONObject.quote(requestId)
                + ", "
                + (hasUpdate ? "true" : "false")
                + ", "
                + JSONObject.quote(versionName == null ? "" : versionName)
                + ", "
                + JSONObject.quote(apkUrl == null ? "" : apkUrl)
                + ", "
                + JSONObject.quote(error == null ? "" : error)
                + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private long getCurrentVersionCode() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return PackageInfoCompat.getLongVersionCode(info);
        } catch (Exception e) {
            return 1L;
        }
    }

    private String getCurrentVersionName() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return info.versionName != null ? info.versionName : "1.0.1";
        } catch (Exception e) {
            return "1.0.1";
        }
    }

    private class NativeUnityAdsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public String getProvider() {
            return "unity_ads";
        }

        @JavascriptInterface
        public String getStatus() {
            return "Init=" + initStatus
                + " | Rewarded=" + rewardedStatus
                + " | Interstitial=" + interstitialStatus
                + " | Banner=" + bannerStatus;
        }

        @JavascriptInterface
        public void retryLoad() {
            runOnUiThread(() -> {
                rewardedRetryCount = 0;
                interstitialRetryCount = 0;
                if (!unityInitialized) {
                    initUnityAds();
                } else {
                    preloadRewarded();
                    preloadInterstitial();
                    if (bannerWanted) {
                        destroyBannerView();
                        loadAndAttachBanner();
                    }
                }
            });
        }

        @JavascriptInterface
        public void setBannerVisible(boolean visible) {
            runOnUiThread(() -> {
                bannerWanted = visible;
                if (visible) {
                    if (unityInitialized) {
                        loadAndAttachBanner();
                    } else if (!unityInitializing) {
                        initUnityAds();
                    }
                } else {
                    destroyBannerView();
                }
            });
        }

        @JavascriptInterface
        public void showRewarded(String requestId) {
            runOnUiThread(() -> {
                if (!unityInitialized) {
                    if (!unityInitializing) {
                        initUnityAds();
                    }
                    notifyWeb(requestId, false, "not_ready:" + initStatus);
                    return;
                }
                if (!rewardedReady) {
                    rewardedRetryCount = 0;
                    preloadRewarded();
                    notifyWeb(requestId, false, "not_ready:" + rewardedStatus);
                    return;
                }
                rewardedReady = false;
                String placementId = getString(R.string.unity_rewarded_placement_id);
                UnityAds.show(
                    MainActivity.this,
                    placementId,
                    new UnityAdsShowOptions(),
                    new IUnityAdsShowListener() {
                        @Override
                        public void onUnityAdsShowFailure(
                            String id,
                            UnityAds.UnityAdsShowError error,
                            String message
                        ) {
                            runOnUiThread(() -> {
                                rewardedStatus = "show_failed:" + error + (message != null ? " (" + message + ")" : "");
                                preloadRewarded();
                                notifyWeb(requestId, false, "not_ready:" + rewardedStatus);
                            });
                        }

                        @Override
                        public void onUnityAdsShowStart(String id) {}

                        @Override
                        public void onUnityAdsShowClick(String id) {}

                        @Override
                        public void onUnityAdsShowComplete(
                            String id,
                            UnityAds.UnityAdsShowCompletionState state
                        ) {
                            runOnUiThread(() -> {
                                boolean completed = state == UnityAds.UnityAdsShowCompletionState.COMPLETED;
                                preloadRewarded();
                                notifyWeb(requestId, completed, completed ? "rewarded" : "skipped");
                            });
                        }
                    }
                );
            });
        }

        @JavascriptInterface
        public void showInterstitial(String requestId) {
            runOnUiThread(() -> {
                if (!unityInitialized) {
                    if (!unityInitializing) {
                        initUnityAds();
                    }
                    notifyWeb(requestId, false, "not_ready:" + initStatus);
                    return;
                }
                if (!interstitialReady) {
                    interstitialRetryCount = 0;
                    preloadInterstitial();
                    notifyWeb(requestId, false, "not_ready:" + interstitialStatus);
                    return;
                }
                interstitialReady = false;
                String placementId = getString(R.string.unity_interstitial_placement_id);
                UnityAds.show(
                    MainActivity.this,
                    placementId,
                    new UnityAdsShowOptions(),
                    new IUnityAdsShowListener() {
                        @Override
                        public void onUnityAdsShowFailure(
                            String id,
                            UnityAds.UnityAdsShowError error,
                            String message
                        ) {
                            runOnUiThread(() -> {
                                interstitialStatus = "show_failed:" + error + (message != null ? " (" + message + ")" : "");
                                preloadInterstitial();
                                notifyWeb(requestId, false, "not_ready:" + interstitialStatus);
                            });
                        }

                        @Override
                        public void onUnityAdsShowStart(String id) {}

                        @Override
                        public void onUnityAdsShowClick(String id) {}

                        @Override
                        public void onUnityAdsShowComplete(
                            String id,
                            UnityAds.UnityAdsShowCompletionState state
                        ) {
                            runOnUiThread(() -> {
                                preloadInterstitial();
                                notifyWeb(requestId, true, "closed");
                            });
                        }
                    }
                );
            });
        }
    }

    private class NativeUpdaterBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public long getVersionCode() {
            return getCurrentVersionCode();
        }

        @JavascriptInterface
        public String getVersionName() {
            return getCurrentVersionName();
        }

        @JavascriptInterface
        public void checkForUpdate(String manifestUrl, String requestId) {
            new Thread(() -> {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(manifestUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(6000);
                    conn.setRequestProperty("Accept", "application/json");
                    int status = conn.getResponseCode();
                    if (status < 200 || status >= 300) {
                        notifyUpdateWeb(requestId, false, "", "", "HTTP " + status);
                        return;
                    }
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()))) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                    JSONObject json = new JSONObject(sb.toString());
                    long remoteCode = json.optLong("versionCode", 0L);
                    String remoteName = json.optString("versionName", "");
                    String apkUrl = json.optString("apkUrl", "");
                    long localCode = getCurrentVersionCode();
                    boolean hasUpdate = remoteCode > localCode && apkUrl.startsWith("https://");
                    notifyUpdateWeb(requestId, hasUpdate, remoteName, apkUrl, "");
                } catch (Exception ex) {
                    notifyUpdateWeb(requestId, false, "", "", ex.getMessage());
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }).start();
        }

        @JavascriptInterface
        public void openUpdateUrl(String apkUrl) {
            if (apkUrl == null || !apkUrl.startsWith("https://")) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl));
                startActivity(intent);
            });
        }
    }

    private class NativeAuthBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void openBrowserSignIn(String authUrl) {
            if (authUrl == null || !authUrl.startsWith("https://")) return;
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(authUrl));
                startActivity(intent);
            });
        }

        @JavascriptInterface
        public void consumePendingToken() {
            boolean hasId = pendingNativeIdToken != null && !pendingNativeIdToken.isEmpty();
            boolean hasAccess = pendingNativeAccessToken != null && !pendingNativeAccessToken.isEmpty();
            if (hasId || hasAccess) {
                String idT = hasId ? pendingNativeIdToken : "";
                String accT = hasAccess ? pendingNativeAccessToken : "";
                pendingNativeIdToken = null;
                pendingNativeAccessToken = null;
                dispatchNativeAuthToWeb(idT, accT);
            }
        }
    }
}
