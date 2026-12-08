const {onDocumentCreated} = require("firebase-functions/vs/firestore");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
const {getMessaging} = require("firebase-admin/messaging");
const { onSchedule } = require("firebase-functions/scheduler");

initializeApp();
const database = getFirestore();
const APP_URL = "";

exports.notifyOwnerAboutTracker = onDocumentCreated("trackers/{trackerID}",
    async (event) =>{
        const tracker = event.data?.data();
        if(!tracker){
            console.log("No tracker data was found.");
            return;
        }
        const userId = tracker.ownerUid;
        if(!userId){
            console.log("Tracker has no ownerUid.")
        }
        const registrations = await database
        .collection("users")
        .doc(userId)
        .collection("notificationInstallation".get());
        const installationIds = registrations.doc.map((registration) => registration.id);
        console.log(`Found${installationIds.length} installations.`)
        if(installationIds.length === 0){
            console.log("No installations found. No notifications sent.");
            return;
        }
        const messages = installationIds.map((installationId) =>({
            fid: installationId,
            notification: {
                title: "Story Submission Tracker",
                body: "A new tracker was added to your account.",
            },
            webpush:{
                fcmOptions:{
                    link: APP_URL,
                },
            },
     }));
     const results = await Promise.all(
        messages.map((messages)=>getMessaging().send(message)),

     );
     console.log(`Sent ${results.length} notifications`);
    },
);

exports.sendDueReminders = onSchedule("Every 1 minutes", async()=>{
    const pendingReminders = await database.collection("trackers").where("reminderSent", "==", false).get();
    const now = Date.now();
    for(const trackerDoc of pendingReminders.docs){
        const tracker = trackerDoc.data();
        if(!tracker.reminderAtMs || tracker.reminderAtMs > now) continue;
        const userId = observation.ownerUid;
        if(!userId){
            await trackerDoc.ref.update({reminderSent: true});
            continue;
        }
        const registrations = await database.collection("users").doc(userId).collection("notificationInstallations");
        const installationIds = registrations.doc.map((registrations= registrations.id),
    );
    const messages = installationIds.map((installationIds)=>({
        fid:installationId,
        notification:{
            title:"Story Submission Tracker reminder",
            body:(tracker.title || "Your tracker") + "is due",
        },
        webpush: {
            fcmOptions:{
                link:APP_URL,
            },
        },
    }));
    if (messages.length){
        await Promise.all(messages.map(( message )=>getMessaging().send(message)),
        );
      }
      await trackerDoc.ref.update({
        reminderSent: true,
        reminderSentAtMs:now,
      });
    }
});