import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAFiBOu__R6GoWuZKRhZoQHJIbs4HBAb-c",
  authDomain: "eureka-51397.firebaseapp.com",
  projectId: "eureka-51397",
  storageBucket: "eureka-51397.firebasestorage.app",
  messagingSenderId: "1049077206919",
  appId: "1:1049077206919:web:efcb0f3912403278a34d22"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function test() {
  try {
    console.log("Fetching timetable without auth...");
    const q = query(collection(db, 'timetable'));
    const snap = await getDocs(q);
    console.log("Success! Docs count:", snap.size);
    process.exit(0);
  } catch (err) {
    console.error("FIREBASE ERROR:", err.message);
    process.exit(1);
  }
}
test();
