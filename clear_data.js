import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, deleteDoc, doc } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAFiBOu__R6GoWuZKRhZoQHJIbs4HBAb-c",
  authDomain: "eureka-51397.firebaseapp.com",
  projectId: "eureka-51397",
  storageBucket: "eureka-51397.firebasestorage.app",
  messagingSenderId: "1049077206919",
  appId: "1:1049077206919:web:efcb0f3912403278a34d22"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function clearData() {
  try {
    console.log("Authenticating...");
    await signInAnonymously(auth);
    
    console.log("Clearing timetable...");
    const timetableSnap = await getDocs(collection(db, 'timetable'));
    for (const d of timetableSnap.docs) {
      await deleteDoc(doc(db, 'timetable', d.id));
    }
    console.log(`Deleted ${timetableSnap.size} timetable entries.`);

    console.log("Clearing tasks...");
    const tasksSnap = await getDocs(collection(db, 'tasks'));
    for (const d of tasksSnap.docs) {
      await deleteDoc(doc(db, 'tasks', d.id));
    }
    console.log(`Deleted ${tasksSnap.size} tasks.`);

    process.exit(0);
  } catch (err) {
    console.error("Error clearing data:", err);
    process.exit(1);
  }
}
clearData();
