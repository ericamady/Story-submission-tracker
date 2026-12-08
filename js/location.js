const GOOGLE_MAPS_API_KEY = "AIzaSyC83RKOcEhVpcV9DRvjxJ-xhIkvUWq46Fw";
let mapsLoading = null;

export function getCurrentCoordinates(){
    return new Promise((resolve, reject)=>{
        if(!navigator.geolocation){
            reject(new Error("This browser does not support location."));
            return
        }
navigator.geolocation.getCurrentPosition((position)=>{
    resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
    })
},
()=>{
    reject(new Error("Location was not available. Check the browser permission."),
         );
       },
       {timeout: 10000, enableHighAccuracy: true},
    )
 });
}

function loadGoogleMaps(){
    if(window.google?.maps.Geocoder) return Promise.resolve(); 
    if(mapsLoading) return mapsLoading
    if(!GOOGLE_MAPS_API_KEY || GOOGLE_MAPS_API_KEY.startsWith("ADD_")){
        return Promise.reject(
            new Error("Add your google maps api key in js/location.js"),
        );
    }
  mapsLoading = new Promise((resolve, reject)=>{
    window.storySubmissionTrackerMapsReady = () => resolve();
    const script = document.createElement("script");
    const parameters = new URLSearchParams({
        key:GOOGLE_MAPS_API_KEY,
        libraries:"geocoding",
        callback:"storySubmissionTrackerMapsReady",
        v:"weekly",
     });
     script.src="https://maps.googleapis.com/maps/api/js?" + parameters.toString();
     script.async = true;
     script.onerror = () =>{
        reject(new Error("Google maps could not be loaded."));
     };
     document.head.append(script);
}).catch((error) => {
        mapsLoading = null;
        throw error;
    });
  return mapsLoading;
}

export async function reverseGeocode(latitude, longitude){
await loadGoogleMaps();
const geocoder = new window.google.maps.Geocoder();
const response = await geocoder.geocode({
    location: {lat: latitude, lng: longitude},

    });
    if(!response.results.length){
throw new Error("Google maps could not find a nearby address");
    }
    return response.results[0].formatted_address;
}

