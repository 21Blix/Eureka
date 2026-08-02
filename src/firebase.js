import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// IMPORTANT: Replace these with your actual Firebase project configuration
const firebaseConfig = {
  apiKey: "AIzaSyAFiBOu__R6GoWuZKRhZoQHJIbs4HBAb-c",
  authDomain: "eureka-51397.firebaseapp.com",
  projectId: "eureka-51397",
  storageBucket: "eureka-51397.firebasestorage.app",
  messagingSenderId: "1049077206919",
  appId: "1:1049077206919:web:efcb0f3912403278a34d22"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
