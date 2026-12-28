/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "c022daacc5e35ae8337518932a31983d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "6e6a6e40da455a6ec932cdfdf559612e"
  }, {
    "url": "pwa-192x192.png",
    "revision": "f9784f8a734f6a304b51663ad4fd3849"
  }, {
    "url": "index.html",
    "revision": "96785aaa066d5ce5f214652d1b88acd0"
  }, {
    "url": "icon.svg",
    "revision": "18757d490bdb5d4344ebfd161f436f86"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d6e0423a21a796bc0984b2a8ef86a79f"
  }, {
    "url": "src/assets/images/tex_magma_basalt_1798378951931.jpg",
    "revision": "f189b663018d3ee79b2321cf86f4b1e4"
  }, {
    "url": "src/assets/images/tex_industrial_tech_1798378951840.jpg",
    "revision": "36e42dfcd2761cb0079fbdcf61ef7546"
  }, {
    "url": "src/assets/images/tex_granite_foundry_1798378951053.jpg",
    "revision": "179a95b6d1bdc16df21246e346089883"
  }, {
    "url": "src/assets/images/tex_gilded_core_1798378952902.jpg",
    "revision": "81c83e9f2cdb9e8726978d9da823559b"
  }, {
    "url": "src/assets/images/tex_crystal_vault_1798378952870.jpg",
    "revision": "37f0c9a797b2414eb8365bdfc8d69a87"
  }, {
    "url": "src/assets/images/tex_cavern_earth_1798378950875.jpg",
    "revision": "1d5190f34f8883c92f2c43e43373e612"
  }, {
    "url": "src/assets/images/shop_surge_3x_1798380050765.jpg",
    "revision": "a76d6efa1eedbc252981410301c4daba"
  }, {
    "url": "src/assets/images/shop_sat_drop_1798380052576.jpg",
    "revision": "0de59e69aeabc9c33c1f11c874e7679b"
  }, {
    "url": "src/assets/images/shop_gem_crate_1798380050865.jpg",
    "revision": "09b49824d21287c27aeb4cb4fe93caa2"
  }, {
    "url": "src/assets/images/shop_coin_vault_1798380052864.jpg",
    "revision": "86c3f8f79b79c6f1a8b797209a5fe1f1"
  }, {
    "url": "src/assets/images/shop_boost_2x_1798380051749.jpg",
    "revision": "961b4e89e91301381f9d1bde2b284807"
  }, {
    "url": "src/assets/images/shop_ad_free_pass_1798380054907.jpg",
    "revision": "b0380e5d632e3b86c471904d5ef1404b"
  }, {
    "url": "src/assets/images/pixel_title_banner_1798375521870.jpg",
    "revision": "1013e547a1eb4cebff0bee9953aafb01"
  }, {
    "url": "src/assets/images/pixel_tech_bay_1798375523378.jpg",
    "revision": "aa85e6db1d3e259f8c4c3e8e8f2fd5a8"
  }, {
    "url": "src/assets/images/pixel_surface_sky_1798375521609.jpg",
    "revision": "b20ea90862002bea72f4fdd640819c6d"
  }, {
    "url": "src/assets/images/pixel_stone_tile_1798375521986.jpg",
    "revision": "9c016c40f26609609010f338915547e5"
  }, {
    "url": "src/assets/images/pixel_dirt_strata_1798375522995.jpg",
    "revision": "4bc3ae413ddc9fade8d24aea4d9a4457"
  }, {
    "url": "src/assets/images/pixel_crystal_tile_1798375522784.jpg",
    "revision": "33711de89a8e781c015bd721ae9a4261"
  }, {
    "url": "assets/tex_granite_foundry_1798378951053-4BLCX6Od.jpg",
    "revision": null
  }, {
    "url": "assets/tex_gilded_core_1798378952902-BGO9vpjj.jpg",
    "revision": null
  }, {
    "url": "assets/index-DFA1zLpd.js",
    "revision": null
  }, {
    "url": "assets/index-DEwdu8Hg.css",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4db1e743.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-28-00-58-54-947_com.cryptoempire.tycoon_7e1ddd83.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-27-14-49-26-838_com.fumbgames.bitcoinminor_0b1397c1.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-12-27-13-43-56-195_com.fumbgames.bitcoinminor_7a05e73e.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d6e0423a21a796bc0984b2a8ef86a79f"
  }, {
    "url": "icon.svg",
    "revision": "18757d490bdb5d4344ebfd161f436f86"
  }, {
    "url": "pwa-192x192.png",
    "revision": "f9784f8a734f6a304b51663ad4fd3849"
  }, {
    "url": "pwa-512x512.png",
    "revision": "6e6a6e40da455a6ec932cdfdf559612e"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "c022daacc5e35ae8337518932a31983d"
  }, {
    "url": "manifest.webmanifest",
    "revision": "5cd47f6bc9ecbaa723d8ec002e10fd93"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
