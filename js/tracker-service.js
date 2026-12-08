import{
    collection,
    serverTimestamp, 
    query, 
    getDocsFromServer,
    setDoc, 
    onSnapshot,
    doc, 
    deleteDoc,
    getDoc,
    where
    } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

import {
    openDatabase,
    PENDING_STORE
    
} from "./idb-Storage.js";

import{db} from "./firebaseConfig.js";


//The name of my collection
const trackersRef = collection(db, "trackers");

function trackersQueryFor(userId){
return query(trackersRef, where("ownerUid", "==", userId));
}
function timestampToMillis(timestamp) {
    if (typeof timestamp?.toMillis === "function") {
        return timestamp.toMillis();
    }

    if (typeof timestamp === "number") {
        return timestamp;
    }

    return null;
}


function getReminderTimestamp(form) {

    const date = form.querySelector("#reminder-date")?.value;
    const time = form.querySelector("#reminder-time")?.value;

    if (!date || !time) {
        return null;
    }

    const timestamp = new Date(
        `${date}T${time}`
    ).getTime();

    return Number.isNaN(timestamp) ? null : timestamp;
}

function fromFirestore(docSnap){
    const data = docSnap.data();
    return{
        id: docSnap.id,
        ownerUid:data.ownerUid || "",
        title: data.title || "",
        category: data.category || "other",
        genre: data.genre || "",
        website: data.website || "",
        email: data.email || "",
        address: data.address || "",
        location: data.location || "",
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        reminderAtMs: data.reminderAtMs ?? null,
        reminderSent: data.reminderSent === true,
        wordCount: data.wordCount || "",
        notes: data.notes || "",
        status: data.status || "active",
        createdAtMs: timestampToMillis(data.createdAt) ?? data.createdAtMs ?? 0,
        updatedAtMs: timestampToMillis(data.updatedAt) ?? data.updatedAtMs ?? 0,
    };
}



//Read
export async function loadTrackerFromServer(userId){
    const snapshot = await getDocsFromServer(
        trackersQueryFor(userId)
    );
    return snapshot.docs.map(fromFirestore);
}
//sync data
 


export async function syncTrackerChange(userId, change) {

    if (!userId) {
        throw new Error("User must be signed in.");
    }

    if (!change || !change.trackerId) {
        throw new Error("Invalid tracker change.");
    }

    const trackerRef = doc(db, "trackers", change.trackerId);

    const existing = await getDoc(trackerRef);

    // DELETE
    if (change.type === "delete") {

        if (!existing.exists()) return;

        if (existing.data().ownerUid !== userId) {
            throw new Error(
                "You cannot delete another user's tracker."
            );
        }

        await deleteDoc(trackerRef);
        return;
    }

    // CREATE / UPDATE
    if (!change.data) {
        throw new Error("Tracker data is missing.");
    }

    if (
        existing.exists() &&
        existing.data().ownerUid !== userId
    ) {
        throw new Error(
            "You cannot modify another user's tracker."
        );
    }

    const data = change.data;

    const firestoreData = {
        title: data.title || "",
        ownerUid: userId,
        category: data.category || "other",
        genre: data.genre || "",
        website: data.website || "",
        email: data.email || "",
        address: data.address || "",
        location: data.location || "",
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        reminderAtMs: data.reminderAtMs ?? null,
        reminderSent: data.reminderSent === true,
        wordCount: data.wordCount || "",
        notes: data.notes || "",
        status: data.status || "active",
        updatedAt: serverTimestamp()
    };

    if (!existing.exists() || !existing.data()?.createdAt) {
        firestoreData.createdAt = serverTimestamp();
    }

    await setDoc(trackerRef, firestoreData, {
        merge: true
    });
}

//2nd read
export function watchTrackers(userId, onData, onError){

 return onSnapshot(
    trackersQueryFor(userId), 
    {includeMetadataChanges :true}, 
    (snapshot)=>{
    onData(snapshot.docs.map(fromFirestore),{
    fromCache:snapshot.metadata.fromCache,
    hasPendingWrites: snapshot.metadata.hasPendingWrites,
    });

 },
onError,
    );
}

export async function readPendingChanges(userId) {

    const db = await openDatabase(userId);

    return new Promise((resolve, reject) => {

        const tx = db.transaction(PENDING_STORE, "readonly");

        const request = tx.objectStore(PENDING_STORE).getAll();

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };

        tx.oncomplete = () => {
            db.close();
        };

        tx.onerror = () => {
            db.close();
            reject(tx.error);
        };

        tx.onabort = () => {
            db.close();
            reject(tx.error);
        };

    });
}


