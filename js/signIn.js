import{
    createUserWithEmailAndPassword, 
    onAuthStateChanged, 
    signInWithEmailAndPassword} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {auth, db} from "./firebaseConfig.js"
import {
    getCurrentCoordinates,
    reverseGeocode
} from "./location.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";



const signInForm = document.querySelector("#sign-in-form");
const signUpForm = document.querySelector("#sign-up-form");
const message = document.querySelector("#auth-message");



const locationButton = document.querySelector("#use-current-location");
const locationInput = document.querySelector("#location");
const latitudeInput = document.querySelector("#latitude");
const longitudeInput = document.querySelector("#longitude");
const locationStatus = document.querySelector("#location-status");
const locationCoordinates = document.querySelector("#location-coordinates");





function showMessage(text){
    message.textContent = text;
}
onAuthStateChanged(auth, (user) =>{
    if(user) window.location.replace("/");
});

document.querySelector("#show-sign-up").addEventListener("click", (event)=>{
    event.preventDefault();
    
    signInForm.hidden = true;
    signUpForm.hidden = false;
    showMessage("");
    if (typeof M !== "undefined") {
    M.updateTextFields();
    }
});

document.querySelector("#show-sign-in").addEventListener("click", (event)=>{
    event.preventDefault();
    signInForm.hidden = false;
    signUpForm.hidden = true;
    showMessage("");    
});


signUpForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const firstName = document.querySelector("#first-name").value.trim();
    const lastName = document.querySelector("#last-name").value.trim();

    const address = locationInput.value.trim();

    const latitude = latitudeInput.value
        ? Number(latitudeInput.value)
        : null;

    const longitude = longitudeInput.value
        ? Number(longitudeInput.value)
        : null;

    const email = document.querySelector("#sign-up-email").value.trim();
    const password = document.querySelector("#sign-up-password").value;

    try {
        const userCredential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = userCredential.user;

        // Save user profile in Firestore
        await setDoc(doc(db, "users", user.uid), {
            uid: user.uid,
            firstName,
            lastName,
            email: user.email,
            address,
            latitude,
            longitude,
            createdAt: serverTimestamp()
        });

        window.location.replace("/");

    } catch (error) {
        showMessage(error.message);
    }
});


signInForm.addEventListener("submit", async(event)=>{
    event.preventDefault();
    const email = document.querySelector("#sign-in-email").value.trim();
    const password = document.querySelector("#sign-in-password").value;

    try{
       await signInWithEmailAndPassword(auth, email, password)
        window.location.replace("/");

    }catch(error){
        showMessage(error.message);
    }
} );

locationButton?.addEventListener("click", async () => {

    locationButton.disabled = true;
    locationStatus.textContent = "Finding your location...";

    try {
        const coordinates = await getCurrentCoordinates();

        const latitude = coordinates.latitude;
        const longitude = coordinates.longitude;

        latitudeInput.value = latitude;
        longitudeInput.value = longitude;

        locationCoordinates.textContent =
            `Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

        locationCoordinates.hidden = false;

        try {
            locationInput.value = await reverseGeocode(latitude, longitude);

            locationStatus.textContent = "Address found successfully.";

        } catch (error) {

            locationInput.value = `${latitude}, ${longitude}`;

            locationStatus.textContent =
                "Coordinates saved. Enter your address manually.";
        }

        if (typeof M !== "undefined") {
            M.updateTextFields();
        }

    } catch (error) {

        locationStatus.textContent = error.message;

    } finally {

        locationButton.disabled = false;
    }
});

locationInput?.addEventListener("input", () => {

    latitudeInput.value = "";
    longitudeInput.value = "";

    locationCoordinates.hidden = true;
    locationCoordinates.textContent = "";

});