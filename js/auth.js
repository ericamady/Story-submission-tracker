import { 
    onAuthStateChanged, 
    signOut 
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {auth} from "./firebaseConfig.js";
export function requiredSignedInUser(onSignedIn){
    onAuthStateChanged(auth, (user)=>{
        if(!user){
            window.location.replace("/signin.html");
            return;
        }
        onSignedIn(user);
    });
}
export async function signOutUser(){
    await signOut(auth);
    window.location.replace("/signin.html");
}