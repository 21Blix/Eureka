# Study Manager App

A completely free, responsive, modern web application designed for students to manage their timetable, weekly study tasks, and track study sessions using a Pomodoro-style timer.

This app is built with **React (Vite)** and uses **Firebase (Auth & Firestore)** for cross-device data syncing without the need to manage your own backend server.

## Features
- **Dashboard**: Overview of today's classes and weekly task progress.
- **Timetable Manager**: Add and track your weekly course schedule.
- **Weekly Tasks**: Automatically generates tasks based on your courses every week. Keep notes and track completion.
- **Study Timer**: Focus timer to log study sessions per course.
- **Analytics**: Visualize your study hours for the week.

---

## 🚀 Step 1: Set Up Firebase (Free)

To make sure your data syncs across all devices securely, we use Firebase.

1. Go to the [Firebase Console](https://console.firebase.google.com/) and log in with your Google account.
2. Click **Add project** and name it something like `study-manager`. (You can disable Google Analytics for this project).
3. Once the project is ready, click on the **Web** icon (`</>`) to add an app to the project. Give it a nickname.
4. Firebase will give you a configuration object that looks like this:
   ```javascript
   const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     storageBucket: "...",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
5. **Copy those values** and replace the placeholders in `src/firebase.js` in this codebase.

### Enable Authentication & Database
1. In the Firebase console, go to **Authentication** (left sidebar) > Get Started. Go to the **Sign-in method** tab and enable **Email/Password**.
2. Go to **Firestore Database** (left sidebar) > Create database. Choose **Start in production mode** (or if you already started in test mode, go to the **Rules** tab).
3. In the **Rules** tab, delete everything and paste the following strict security rules. This ensures that only you (the logged-in user) can read and write your own data:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         // Allow users to read/write only if they are logged in AND the document belongs to them
         allow read, write: if request.auth != null && request.auth.uid == resource.data.userId;
         // Allow creation as long as they are logged in and attaching their own user ID
         allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
       }
     }
   }
   ```
4. Click **Publish**.

---

## 💻 Step 2: Run Locally

Make sure you have [Node.js](https://nodejs.org/) installed on your PC.

1. Open a terminal in this folder (`d:\Dev\Eureka\study-manager`).
2. Run `npm install` to install dependencies (if not already done).
3. Run `npm run dev`.
4. Open the `localhost` URL provided in the terminal to view your app!

---

## 🌐 Step 3: Host it for FREE on `byraboob.in`

You can host this entirely for free using **Cloudflare Pages** or **GitHub Pages**. Cloudflare Pages is highly recommended as it automatically handles custom domains nicely.

### Using Cloudflare Pages:
1. Push this entire code repository to a private repository on **GitHub**.
2. Create a free account on [Cloudflare](https://dash.cloudflare.com/).
3. If you haven't already, add your domain (`byraboob.in`) to Cloudflare (you will need to change your domain's nameservers at your registrar to Cloudflare's).
4. Go to **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
5. Select your GitHub repository.
6. Under **Build settings**:
   - Framework preset: `Vite` (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
7. Click **Save and Deploy**.
8. Once deployed, go to the **Custom Domains** tab in the Pages project and add `byraboob.in`. Cloudflare will automatically configure the DNS and SSL for you!

Enjoy your new personal study manager!
