package com.cryptoempire.tycoon;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private RewardedAd rewardedAd;
    private InterstitialAd interstitialAd;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        MobileAds.initialize(this, initializationStatus -> {
            runOnUiThread(() -> {
                preloadRewarded();
                preloadInterstitial();
            });
        });

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new NativeAdMobBridge(), "AndroidAdMob");
        }
    }

    private void preloadRewarded() {
        String unitId = getString(R.string.admob_rewarded_unit_id);
        RewardedAd.load(
            this,
            unitId,
            new AdRequest.Builder().build(),
            new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    rewardedAd = ad;
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError error) {
                    rewardedAd = null;
                }
            }
        );
    }

    private void preloadInterstitial() {
        String unitId = getString(R.string.admob_interstitial_unit_id);
        InterstitialAd.load(
            this,
            unitId,
            new AdRequest.Builder().build(),
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd ad) {
                    interstitialAd = ad;
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError error) {
                    interstitialAd = null;
                }
            }
        );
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

    private class NativeAdMobBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void showRewarded(String requestId) {
            runOnUiThread(() -> {
                RewardedAd ad = rewardedAd;
                if (ad == null) {
                    preloadRewarded();
                    notifyWeb(requestId, false, "not_ready");
                    return;
                }
                final boolean[] earned = {false};
                ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdDismissedFullScreenContent() {
                        rewardedAd = null;
                        preloadRewarded();
                        notifyWeb(requestId, earned[0], earned[0] ? "rewarded" : "dismissed");
                    }

                    @Override
                    public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                        rewardedAd = null;
                        preloadRewarded();
                        notifyWeb(requestId, false, "failed_to_show");
                    }
                });
                ad.show(MainActivity.this, rewardItem -> earned[0] = true);
            });
        }

        @JavascriptInterface
        public void showInterstitial(String requestId) {
            runOnUiThread(() -> {
                InterstitialAd ad = interstitialAd;
                if (ad == null) {
                    preloadInterstitial();
                    notifyWeb(requestId, false, "not_ready");
                    return;
                }
                ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdDismissedFullScreenContent() {
                        interstitialAd = null;
                        preloadInterstitial();
                        notifyWeb(requestId, true, "closed");
                    }

                    @Override
                    public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                        interstitialAd = null;
                        preloadInterstitial();
                        notifyWeb(requestId, false, "failed_to_show");
                    }
                });
                ad.show(MainActivity.this);
            });
        }
    }
}
