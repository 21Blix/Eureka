import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { clearWalkthroughState } from './walkthrough';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  function signup(email, password) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function logout() {
    return signOut(auth);
  }

  async function deleteAccount(password) {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('No signed-in user to delete.');
    }

    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);

    const uid = user.uid;
    // Remove semesterPrefs first so Firestore rules allow deleting all owned
    // active & archived records for full account erasure.
    await deleteDoc(doc(db, 'semesterPrefs', uid));

    const collections = ['courses', 'timetable', 'tasks', 'study_sessions', 'semesters'];
    for (const colName of collections) {
      const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid)));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 450) {
        const batch = writeBatch(db);
        for (const d of docs.slice(i, i + 450)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }

    try {
      localStorage.removeItem(`eureka-timer-state:${uid}`);
      localStorage.removeItem('eureka-timer-state');
      localStorage.removeItem(`eureka-presets:${uid}`);
      clearWalkthroughState(uid);
    } catch {
      // Ignore storage cleanup errors
    }

    await deleteUser(user);
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, user => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    signup,
    login,
    logout,
    deleteAccount,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
