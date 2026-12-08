importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js");


// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDCzjAJYvUd65LC5VrkxXFxzMXjNUyevBk",
  authDomain: "storysubmissiontracker.firebaseapp.com",
  projectId: "storysubmissiontracker",
  storageBucket: "storysubmissiontracker.firebasestorage.app",
  messagingSenderId: "976500576183",
  appId: "1:976500576183:web:4956c5e0d189eaf3182232"
};

firebaseConfig.messaging();

const STATIC_CACHE = "storytracker-static-v3";
const DYNAMIC_CACHE = "storytracker-dynamic-v3";
const CACHE_PREFIX = "storytracker-";
const CURRENT_CACHES =[STATIC_CACHE, DYNAMIC_CACHE];
const APP_SHELL = [
    "/",
    "/index.html",
    "/offline.html",
    "pages/signin.html",
    "/css/styles.css",
    "/manifest.json",
    "/js/app.js",
    "/js/ui.js",
    "/js/auth.js",
    "/js/signin.js",
    "/js/tracker-service.js",
    "/js/firebaseConfig.js",
    "/js/idb-Storage.js",
    "/images/icons/pen.png",
    "/images/icons/maskable-icon.png",
    "/images/screenshots/narrow.png",
    "/images/screenshots/wide.png",
    
]; 

//Install
self.addEventListener("install",(event)=> {
    event.waitUntil(
        caches.open(STATIC_CACHE).then(async(cache)=>{
            await cache.addAll(APP_SHELL);
 })
        .then(() =>self.skipWaiting())
    );
})

//Activate
self.addEventListener("activate",(event)=>{
    event.waitUntil(
        caches.keys().then((keys)=>{
            const oldCaches = keys.filter((key)=>key.startsWith(CACHE_PREFIX)&&
        !CURRENT_CACHES.includes(key)
    );
    return Promise.all(oldCaches.map((key) => caches.delete(key)));

        })
        .then(()=>self.clients.claim())
    );
});

//Helper Functions
function isApiRequested(url){
    return (url.origin === self.location.origin && url.pathname.startsWith("/api/"));
}

function isApprovedExternalAsset(url){
return [
    "cdnjs.cloudflare.com", 
    "fonts.googleapis.com", 
    "fonts.gstatic.com",
    "www.gstatic.com"
    ].includes(url.hostname);
}


function shouldRuntimeCache(request, url){
    const cacheDestinations = new Set([
        "document", "style","script","image", "font"
    ]);
if (!cacheDestinations.has(request.destination)){
    return false;
}
return url.origin === self.location.origin || isApprovedExternalAsset(url)
}


async function cacheFirst(request) {

    const cached = await caches.match(request);

    if (cached) {
        return cached;
    }

    try {

        const response = await fetch(request);

        const url = new URL(request.url);

        if (
            shouldRuntimeCache(request, url) &&
            (response.ok || response.type === "opaque")
        ) {

            const cache = await caches.open(DYNAMIC_CACHE);

            await cache.put(request, response.clone());
        }

        return response;

    } catch (error) {

        console.error("Service worker fetch failed:", request.url, error);

        if (request.mode === "navigate") {

            const offlinePage = await caches.match("/offline.html");

            if (offlinePage) {
                return offlinePage;
            }
        }

        return new Response(
            "Resource unavailable while offline",
            {
                status: 504,
                statusText: "offline"
            }
        );
    }
}



//fetch
self.addEventListener("fetch",(event)=>{
   const request  = event.request;
   if(request.method !== "GET") return;
   const url = new URL(request.url);
   if(isApiRequested(url)){
    event.respondWith(fetch(request));
    return;
   }

   event.respondWith(cacheFirst(request));
});