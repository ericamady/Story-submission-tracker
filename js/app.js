import { 
    watchTrackers,
    loadTrackerFromServer,
    syncTrackerChange,
    readPendingChanges,
} from "./tracker-service.js";

import { 
    deleteTrackAndQueue, 
    saveTrackAndQueue, 
    readAllTrackers, 
    mergeServerTrackers,
   
    removedSyncChanges
 } from "./idb-Storage.js";

 import{
    requiredSignedInUser, 
    signOutUser
}from "./auth.js";
 
import { 
    enablePushNotifications,
    disablePushNotifications 
} from "./notifications.js";

import {
    getCurrentCoordinates,
    reverseGeocode
} from "./location.js";

 

 let currentTrackers = [];
 let currentUserId= null;
 
 //sync
let syncInProgress = false;
let syncAgain = false;

//connect html and javascript
const formMarket = document.querySelector("#add-market-form");
const formStory = document.querySelector("#add-story-form");

const list = document.querySelector("#dash-list");
const statusMessage = document.querySelector("#list-status");
const title = document.querySelector("#title");
const description = document.querySelector("#description");
const contest = document.querySelector("#contest-list");
const publisher = document.querySelector("#publisher-list");
const story = document.querySelector("#story-list");
const recentContainer = document.querySelector("#recent-submissions");
const wordCount = document.querySelector("#word-count");
const countBadge = document.querySelector("#tracker-count");
const formTitle = document.querySelector("#form-title");
const saveButton = document.querySelector("#save-tracker");
const cancelEditButton = document.querySelector("#cancel-edit");
const trackerFormPanel = document.querySelector("#tracker-form");
const enablePushNotificationsButton = document.querySelector("#enable-notifications");
const disablePushNotificationsButton = document.querySelector("#disable-notifications");
const notificationStatus = document.querySelector("#notification-status");
const useCurrentLocationButton = document.querySelector("#use-current-location");
const locationInput = document.querySelector("#location");
const locationStatus = document.querySelector("#location-status");
const latitudeInput = document.querySelector("#latitude");
const longitudeInput = document.querySelector("#longitude");
const locationCoordinates = document.querySelector("#location-coordinates");
const signOutButtons = document.querySelectorAll(".sign-out-button");
const dashboardView = document.querySelector("#dashboard-view");

const dashboard = {
    recent: document.querySelector("#recent-card"),
    rejected: document.querySelector("#rejected-card"),
    accepted: document.querySelector("#accepted-card"),
    deadlines: document.querySelector("#deadlines-card"),
    newmarkets: document.querySelector("#markets-card")
};


const dashboardFilter =
    document.querySelector("#dashboard-filter");

const dashboardCards = {
    recent: document.querySelector("#recent-submissions"),
    accepted: document.querySelector("#accepted-results"),
    rejected: document.querySelector("#rejected-results"),
    deadlines: document.querySelector("#deadline-results"),
    newmarket: document.querySelector("#new-market-results")
};

function updateCoordinateDisplay() {

    if (!locationCoordinates || !latitudeInput || !longitudeInput) {
        return;
    }

    if (
        latitudeInput.value === "" ||
        longitudeInput.value === ""
    ) {
        locationCoordinates.hidden = true;
        locationCoordinates.textContent = "";
        return;
    }

    locationCoordinates.textContent =
        "Coordinates: " +
        Number(latitudeInput.value).toFixed(5) +
        ", " +
        Number(longitudeInput.value).toFixed(5);

    locationCoordinates.hidden = false;
}
if(locationInput){
    locationInput.addEventListener("input", ()=>{
        if(latitudeInput) latitudeInput.value = "";
        if(longitudeInput) longitudeInput.value = "";
        updateCoordinateDisplay();
    });
}
if(useCurrentLocationButton &&
    locationInput &&
    latitudeInput &&
    longitudeInput &&
    locationStatus){
    useCurrentLocationButton.addEventListener("click",async () =>{
        useCurrentLocationButton.disabled = true;
        locationStatus.textContent = "Finding your location..."
        try{
            const {latitude, longitude} = await getCurrentCoordinates();
            latitudeInput.value = latitude;
            longitudeInput.value = longitude;
            locationInput.value = Number(latitude).toFixed(5) + ", " 
            + Number(longitude).toFixed(5);
            updateCoordinateDisplay();
            try{
                locationInput.value = await reverseGeocode(latitude, longitude);
                locationStatus.textContent = "Address found. You can edit it if needed.";
            }catch(error){
                locationStatus.textContent = 
                "Coordinates saved. Address lookup failed, so you can enter a place name yourself.";
                console.warn("Reverse geocoding failed.", error);
            }
        }catch(error){
            locationStatus.textContent = error.message;

        }finally{
            useCurrentLocationButton.disabled = false;
            if(typeof M !== "undefined") M.updateTextFields();
        }
    });
}
signOutButtons.forEach((button)=>{
    button.addEventListener("click", async ()=>{
        try{
            await signOutUser();
        }catch(error){
            showToast(error.message);
        }

    });
});
if (enablePushNotificationsButton) {

    enablePushNotificationsButton.addEventListener("click", async () => {

        enablePushNotificationsButton.disabled = true;

        try {

            const enabled = await enablePushNotifications(currentUserId);

            if (enabled) {

                notificationStatus.textContent =
                    "Notifications are enabled on this device.";

                enablePushNotificationsButton.hidden = true;
                disablePushNotificationsButton.hidden = false;

            } else {

                notificationStatus.textContent =
                    "Permission was not granted. You can change it in your browser settings.";
            }

        } catch (error) {

            notificationStatus.textContent = error.message;

            console.error("Could not enable notifications.", error);

        } finally {

            enablePushNotificationsButton.disabled = false;
        }
    });
}

if (disablePushNotificationsButton) {

    disablePushNotificationsButton.addEventListener("click", async () => {

        disablePushNotificationsButton.disabled = true;

        try {

            await disablePushNotifications(currentUserId);

            notificationStatus.textContent =
                "Notifications are off on this device.";

            disablePushNotificationsButton.hidden = true;
            enablePushNotificationsButton.hidden = false;

        } catch (error) {

            notificationStatus.textContent = error.message;

            console.error("Could not disable notifications.", error);

        } finally {

            disablePushNotificationsButton.disabled = false;
        }
    });
}

    //service worker registration
    if("serviceWorker" in navigator){
        window.addEventListener("load", async() =>{
            try{
                const registration = await navigator.serviceWorker.register("/sw.js",
                    { scope: "/" }
                );
                console.log("Story Submission Tracker service worker registered", registration.scope);
            }catch(error){
                console.error("Story Submission Tracker registration failed;", error);
            }
        });
    
}

//PWA install button
     let installPrompt  = null;
     const installButton = document.querySelector("#installApp");
     window.addEventListener("beforeinstallprompt", (event) =>{
        event.preventDefault();
        installPrompt = event;

        if(installButton){
            installButton.hidden = false;
        }
    });

   if (installButton) {

    installButton.addEventListener("click", async () => {

        if (!installPrompt) return;

        const deferredPrompt = installPrompt;

        installPrompt = null;

        await deferredPrompt.prompt();

        const result = await deferredPrompt.userChoice;

        console.log("Install choice:", result.outcome);

        installButton.hidden = true;
    });
   }
    

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  if (installButton) installButton.hidden = true;
  console.log("Story Submission Tracker was installed.");
});


const editingTrackerIds = {
    market: null,
    story: null
};

const dataSource = document.querySelector("#data-source");
let serverSnapshotRecieved = false;


function showDataSource(message){
    if(dataSource) dataSource.textContent = message;
}

function cancelEditOnline(id) {
    for (const form of forms) {
        const type = getFormType(form);

        if (editingTrackerIds[type] === id) {
            resetFormToCreateMode(form);
        }
    }

    return true;
}
function toLocalTracker(item){
    
    return {
        id: item.id,
        title: item.title || "",
        category: item.category || "other",
        genre: item.genre || "",
        website: item.website || "",
        email: item.email || "",
        address: item.address || "",
        location: item.location || "",
        latitude: item.latitude ?? null,
        longitude: item.longitude ?? null,
        wordCount: item.wordCount || "",
        notes: item.notes || "",
        status: item.status || "active",

        createdAtMs:
            item.createdAtMs ??
            item.createdAt?.toMillis?.() ??
            null,

        reminderAtMs: item.reminderAtMs ?? null,
        reminderSent: item.reminderSent === true,

        updatedAtMs:
            item.updatedAtMs ??
            item.updatedAt?.toMillis?.() ??
            null,
    };
}

function showToast(message){
    if(typeof M !=="undefined"){
        M.toast({html: message});
} else{
        console.log(message);
      }
    }
function escapeHTML(value = ""){
        return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
      }
function makeLocalId(){
    if(crypto.randomUUID) return crypto.randomUUID();
    return `tracker-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
      //json objects

function formatTimestamp(timestamp) {
    if (!timestamp) {
        return "Saving...";
    }

    let date;

    if (typeof timestamp.toDate === "function") {
        date = timestamp.toDate();
    } else if (typeof timestamp === "number") {
        date = new Date(timestamp);
    } else if (timestamp instanceof Date) {
        date = timestamp;
    } else {
        return "Date unavailable";
    }

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}



// form results for individual pages




function renderTrackers(trackers) {
    currentTrackers = trackers || [];
updateDashboard();
    Object.entries(trackerSections).forEach(
        ([sectionKey, section]) => {

            const { list, status, count, label } = section;

            // Count only submissions belonging to this category
            const filteredTrackers = currentTrackers
                .filter(item => item.category === sectionKey)
                .sort((a, b) =>
                    (b.createdAtMs || 0) - (a.createdAtMs || 0)
                );

            // Update category-specific count
            if (count) {
                count.textContent = filteredTrackers.length;
            }

            if (!list) return;

            list.innerHTML = "";

            if (filteredTrackers.length === 0) {
                const emptyMessage = document.createElement("p");

                emptyMessage.textContent =
                    `No ${label.toLowerCase()} submissions yet. Add your first submission.`;

                list.appendChild(emptyMessage);
                return;
            }

            if (status) status.hidden = true;

            filteredTrackers.forEach(item => {
                const li = document.createElement("li");

                li.className = "collection-item tracker-item";

                li.innerHTML = `
                    <div class="row valign-wrapper no-margin-bottom">
                        <div class="col s8">
                            <h6 class="black-text">
                                ${escapeHTML(item.title)}
                            </h6>
                            <p class="grey-text text-darken-1">
                                ${escapeHTML(item.email || "")}
                            </p>
                            <p class="grey-text text-darken-1">
                                ${escapeHTML(item.website || "")}
                            </p>
                            <p class="grey-text text-darken-1">
                                ${escapeHTML(item.notes || "No description")}
                            </p>
                            <small class="grey-text">
                                ${escapeHTML(item.address || "No address")}
                            </small>
                            <br>
                            <small class="grey-text">
                                Submitted:
                                ${escapeHTML(formatTimestamp(item.createdAtMs))}
                            </small>
                        </div>

                        <div class="col s4 right-align">
                            <button
                                class="btn-flat edit-btn"
                                type="button"
                                data-id="${escapeHTML(item.id)}"
                                aria-label="Edit tracker">
                                <i class="material-icons blue-text">edit</i>
                            </button>

                            <button
                                class="btn-flat delete-btn"
                                type="button"
                                data-id="${escapeHTML(item.id)}"
                                aria-label="Delete tracker">
                                <i class="material-icons red-text">delete</i>
                            </button>
                        </div>
                    </div>
                `;

                list.appendChild(li);
            });
        }
    );

    displayRecentSubmissions(
        document.querySelector("#recent-category")?.value || "story"
    );
}


const trackerSections = {
    publisher: {
        list: publisher,
        count:document.querySelector("#publisher-count"),
        label: "Publisher"
    },
    magazine: {
        list: magazine,
        count:document.querySelector("#magazine-count"),
        label: "Magazine"
    },
    contest: {
        list: contest,
        count:document.querySelector("#contest-count"),
        label: "Contest"
    },
    story: {
        list: story,
        count:document.querySelector("#story-count"),
        label: "Story"
    }
};


function getFormType(form) {
    return form === formMarket ? "market" : "story";
}

function resetFormToCreateMode(form) {
    const type = getFormType(form);

    editingTrackerIds[type] = null;

    form.reset();

fillReminderInputs(null);
if(locationStatus) locationStatus. textContent = "";
updateCoordinateDisplay();

    const title = form.querySelector("#form-title");
    const save = form.querySelector("#save-tracker");
    const cancel = form.querySelector("#cancel-edit");

    if (title) title.textContent = "Add New Tracker";

    if (save) {
        save.innerHTML =
            'Add Tracker <i class="material-icons right">save</i>';
    }

    if (cancel) cancel.hidden = true;

    if (typeof M !== "undefined") {
        M.updateTextFields();
    }
}

function startEdit(id, form) {
    const type = getFormType(form);

    const tracker = currentTrackers.find(
        item => item.id === id
    );

    if (!tracker) return;

    editingTrackerIds[type] = id;

    form.querySelector("#title").value = tracker.title || "";
    form.querySelector("#category").value = tracker.category || "";
    form.querySelector("#genre").value = tracker.genre || "";
    form.querySelector("#website").value = tracker.website || "";
    form.querySelector("#email").value = tracker.email || "";
    form.querySelector("#address").value = tracker.address || "";
    form.querySelector("#wordCount").value = tracker.wordCount || "";
    form.querySelector("#description").value = tracker.notes || "";

    const title = form.querySelector("#form-title");
    const save = form.querySelector("#save-tracker");
    const cancel = form.querySelector("#cancel-edit");

if (latitudeInput) {
    latitudeInput.value = tracker.latitude ?? "";
}

if (longitudeInput) {
    longitudeInput.value = tracker.longitude ?? "";
}
if (locationInput) {
    locationInput.value = tracker.location || "";
}
fillReminderInputs(tracker.reminderAtMs);
updateCoordinateDisplay();

    if (title) title.textContent = "Edit Tracker";

    if (save) {
        save.innerHTML =
            'Save Changes <i class="material-icons right">save</i>';
    }

    if (cancel) cancel.hidden = false;

    if (typeof M !== "undefined") {
        M.updateTextFields();

        const categorySelect = form.querySelector("#category");

        if (categorySelect) {
            const instance =
                M.FormSelect.getInstance(categorySelect);

            if (instance) instance.destroy();

            M.FormSelect.init(categorySelect);
        }
    }
}

//Connection form



const forms = [formMarket, formStory].filter(Boolean);


forms.forEach(form => {

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const type = getFormType(form);
        const editingId = editingTrackerIds[type];

        const existing = currentTrackers.find(
            item => item.id === editingId
        );

        const now = Date.now();

        const tracker = {
            id: editingId || makeLocalId(),

            title: form.querySelector("#title")?.value.trim() || "",
            category: form.querySelector("#category")?.value.trim() || "",
            genre: form.querySelector("#genre")?.value.trim() || "",
            website: form.querySelector("#website")?.value.trim() || "",
            email: form.querySelector("#email")?.value.trim() || "",
            address: form.querySelector("#address")?.value.trim() || "",
            location: locationInput?.value.trim() || "",
            latitude: latitudeInput?.value
            ? Number(latitudeInput.value)
            : null,
            longitude: longitudeInput?.value
            ? Number(longitudeInput.value)
            : null,
            wordCount: form.querySelector("#wordCount")?.value.trim() || "",
            notes: form.querySelector("#description")?.value.trim() || "",

            status: existing?.status || "active",

            createdAtMs: existing?.createdAtMs || now,
            updatedAtMs: now
        };

        const saveButton = form.querySelector("#save-tracker");

        try {
            if (saveButton) saveButton.disabled = true;

            await saveTrackAndQueue(
                currentUserId,
                tracker,
                editingId ? "update" : "create"
            );

            await refreshLocalList();
            if (navigator.onLine) {
            void synchronizePendingChanges();
            }
            

            showToast(
                "Tracker saved on this device. It will sync when online."
            );

            resetFormToCreateMode(form);

        } catch (error) {
            console.error("Could not save tracker:", error);

            showToast("Could not save tracker.");

        } finally {
            if (saveButton) saveButton.disabled = false;
        }
    });

});

//Display forms on dashboard

function displayRecentSubmissions(formType) {

    if (!recentContainer) return;

    const filtered = currentTrackers
        .filter(item => item.category === formType)
        .sort((a, b) =>
            (b.createdAtMs || 0) - (a.createdAtMs || 0)
        )
        .slice(0, 5);

    if (filtered.length === 0) {
        recentContainer.innerHTML = `
            <li class="collection-item">
                No recent ${formType} submissions found.
            </li>
        `;
        return;
    }

    recentContainer.innerHTML = filtered.map(item => `
        <li class="collection-item">
            <strong>${escapeHTML(item.title)}</strong>
            <p>${escapeHTML(item.notes || "No description")}</p>
            <small>
                Submitted: ${escapeHTML(
                    formatTimestamp(item.createdAtMs)
                )}
            </small>
        </li>
    `).join("");
}

const recentCategory = document.querySelector("#recent-category");

if (recentCategory) {
    recentCategory.addEventListener("change", () => {
        displayRecentSubmissions(recentCategory.value);
    });
}





// Display records inside a dashboard card
function renderDashboardCard(container, records, emptyMessage) {

    if (!container) return;

    if (records.length === 0) {
        container.innerHTML = `
            <li class="collection-item">
                ${escapeHTML(emptyMessage)}
            </li>
        `;
        return;
    }

    container.innerHTML = records.map(item => `
        <li class="collection-item">
            <strong>${escapeHTML(item.title)}</strong>

            <p>
                ${escapeHTML(item.notes || "No description")}
            </p>

            <small>
                ${escapeHTML(formatTimestamp(item.createdAtMs))}
            </small>
        </li>
    `).join("");
}

// Filter and display all five dashboard cards
function updateDashboard() {

    const sorted = [...currentTrackers].sort(
        (a, b) =>
            (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );

    const filter = dashboardFilter?.value || "all";

    const filtered = filter === "all"
        ? sorted
        : sorted.filter(item => {

            switch (filter) {

                case "recent":
                 return item.createdAtMs >=
                    Date.now() - (7 * 24 * 60 * 60 * 1000);

                case "accepted":
                    return item.status === "accepted";

                case "rejected":
                    return item.status === "rejected";

                case "deadlines":
                    return item.reminderAtMs &&
                        item.reminderAtMs >= Date.now();

                case "newmarket":
                    return ["publisher", "magazine", "contest"]
                        .includes(item.category);

                default:
                    return true;
            }
        });

    renderDashboardCard(
        dashboardCards.recent,
        filtered.slice(0, 5),
        "No recent submissions."
    );

    renderDashboardCard(
        dashboardCards.accepted,
        sorted.filter(item => item.status === "accepted"),
        "No accepted stories."
    );

    renderDashboardCard(
        dashboardCards.rejected,
        sorted.filter(item => item.status === "rejected"),
        "No rejected stories."
    );

    renderDashboardCard(
        dashboardCards.deadlines,
        sorted.filter(item =>
            item.reminderAtMs &&
            item.reminderAtMs >= Date.now()
        ).sort((a, b) =>
            a.reminderAtMs - b.reminderAtMs
        ),
        "No upcoming deadlines."
    );

    renderDashboardCard(
        dashboardCards.newmarket,
        sorted.filter(item =>
            ["publisher", "magazine", "contest"]
                .includes(item.category)
        ).slice(0, 5),
        "No recently added markets."
    );
}

if (
    typeof M !== "undefined" &&
    dashboardFilter
) {
    M.FormSelect.init(dashboardFilter);
}
async function refreshLocalList() {
    //checks if user is logged in.
    if(!currentUserId) return;
    try {
        const trackers = await readAllTrackers(currentUserId);
        renderTrackers(trackers);
    } catch (error) {
        console.error("Could not load trackers:", error);
        showToast("Could not load saved trackers.");
    }
}

forms.forEach(form => {
    const cancelButton = form.querySelector("#cancel-edit");
    cancelButton?.addEventListener("click", () => {
        resetFormToCreateMode(form);
    });
});

   
document.addEventListener("click", async (event) => {

    if (!(event.target instanceof Element)) return;
    // EDIT BUTTON
    const editButton = event.target.closest(".edit-btn");

    if (editButton) {

        const tracker = currentTrackers.find(
            item => item.id === editButton.dataset.id
        );

        if (!tracker) return;

        const form = [
            "publisher",
            "magazine",
            "contest"
        ].includes(tracker.category)
            ? formMarket
            : formStory;

        if (!form) return;

        startEdit(tracker.id, form);

        return;
    }

    // DELETE BUTTON
    const deleteButton = event.target.closest(".delete-btn");

    if (!deleteButton) return;

    const id = deleteButton.dataset.id;

    const tracker = currentTrackers.find(
        item => item.id === id
    );

    if (!tracker) {
        showToast("Tracker could not be found.");
        return;
    }

    // Ask for confirmation first.
    if (!window.confirm(
        `Delete ${tracker.title || "this tracker"}?`
    )) {
        return;
    }

    // Cancel editing only if this is the tracker
    // currently being edited.
    cancelEditOnline(id);

    try {

        deleteButton.disabled = true;

        // Delete locally and queue the operation.
        await deleteTrackAndQueue(id, currentUserId);

        // Refresh the interface.
        await refreshLocalList();

            showToast(
            navigator.onLine
                ? "Tracker deleted locally. Synchronization started."
                : "Tracker deleted on this device. It will sync when you're online."
        );

        // Start synchronization immediately.
        if (navigator.onLine) {
            void synchronizePendingChanges();
        }

    } catch (error) {

        console.error(
            "Could not delete tracker:",
            error
        );

        showToast("Could not delete the tracker.");

        deleteButton.disabled = false;
    }

});





function updateDashboardView(view) {

    Object.values(dashboard).forEach(card => {
        if (card) card.hidden = true;
    });

    if (view === "all") {

        Object.values(dashboard).forEach(card => {
            if (card) card.hidden = false;
        });

        return;
    }

    const selectedCard = dashboard[view];

    if (selectedCard) {
        selectedCard.hidden = false;
    }
}

if (dashboardView) {

    dashboardView.addEventListener("change", () => {
        updateDashboardView(dashboardView.value);
    });

    updateDashboardView("all");
}

async function showSavedTrackersLocal() {

    try {

        const saved = await readAllTrackers(currentUserId);

        if (!serverSnapshotRecieved) {

            renderTrackers(saved);

            if (!navigator.onLine) {

                showDataSource(
                    "Offline: showing trackers saved on this device."
                );

            } else if (saved.length) {

                showDataSource(
                    "Showing saved trackers from this device."
                );

            } else {

                showDataSource(
                    "No trackers saved on this device yet."
                );

            }
        }

    } catch (error) {

        console.error(
            "Could not read IndexedDB:",
            error
        );

        showDataSource(
            "Local storage could not be opened."
        );
    }
}




async function startApp(userId) {
    currentUserId = userId;
    await showSavedTrackersLocal();

    try {
        watchTrackers(
            currentUserId,
            async (remoteTrackers, metadata) => {
                try {
                    const merged = await mergeServerTrackers(
                        currentUserId,
                        remoteTrackers.map(toLocalTracker),
                        metadata.fromCache
                    );

                    renderTrackers(merged);

                    serverSnapshotRecieved = !metadata.fromCache;

                    showDataSource(
                        metadata.fromCache
                            ? "Showing saved records while Firestore checks for updates."
                            : "Showing the latest Firestore records and local changes."
                    );

                    
                } catch (error) {
                    console.error("Could not merge trackers:", error);
                }
            },

            error => {
                console.error("Could not listen to Firestore:", error);

                showDataSource(
                    "Firestore unavailable. Showing locally saved trackers."
                );
            }
        );

    } catch (error) {
        console.error("Could not start Firestore listener:", error);
    }

    if (navigator.onLine) {
        void synchronizePendingChanges();
    }
}



export async function synchronizePendingChanges() {
//checks if user is logged in.
if(!currentUserId) return;
    if (syncInProgress) {
        syncAgain = true;
        return;
    }

    if (!navigator.onLine) return;

    syncInProgress = true;

    try {

        do {

            syncAgain = false;

            let failed = false;

            const changes = await readPendingChanges(currentUserId);

            changes.sort(
                (a, b) => a.queuedAtms - b.queuedAtms
            );

            for (const change of changes) {

                if (!navigator.onLine) {
                    break;
                }

                try {

                    await syncTrackerChange(
                        currentUserId, 
                        change
                    );
                    await removedSyncChanges(
                        currentUserId,
                        change.trackerId,
                        change.changeId
                    );

                } catch (error) {

                    console.error(
                        "Could not sync tracker:",
                        change.trackerId,
                        error
                    );

                    failed = true;
                    break;
                }
            }

            if (failed || !navigator.onLine) {
                break;
            }

            const remaining = await readPendingChanges(currentUserId);

            if (remaining.length > 0) {
                syncAgain = true;
            }

            if (remaining.length === 0) {

                try {

                    const serverTrackers =
                        await loadTrackerFromServer(currentUserId);

                    const merged = await mergeServerTrackers(
                        currentUserId,
                        serverTrackers, 
                        false
                    );

                    renderTrackers(merged);

                } catch (error) {

                    console.warn(
                        "Could not refresh server trackers:",
                        error
                    );
                }
            }

        } while (syncAgain);

    } catch (error) {

        console.error(
            "Synchronization failed:",
            error
        );

    } finally {

        syncInProgress = false;

        // Process a request that arrived while syncing.
        if (syncAgain && navigator.onLine) {
            syncAgain = false;
            void synchronizePendingChanges();
        }
    }
}





window.addEventListener("online", async () => {
    try {
        await synchronizePendingChanges();
    } catch (error) {
        console.error("Synchronization failed:", error);
    }
});

window.addEventListener("offline", () => {
    
});


requiredSignedInUser((user)=>{
    document.body.classList.remove("auth-pending");
    signOutButtons.forEach((button)=>{
        button.hidden = false;
    });
void startApp(user.uid);
});
