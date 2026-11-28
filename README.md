# Delight — Nursing Lecture Companion (Firebase AI)

## Setup Instructions
1. Open `app.js` and replace the placeholder values inside `firebaseConfig` with your Firebase Web App credentials from the Firebase Console.
2. Enable Firebase AI Logic in your Firebase project directory:
   ```bash
   npx -y firebase-tools@latest init ailogic
   ```
3. Serve the folder over HTTP/HTTPS (for example, `npx serve .` or Firebase Hosting) rather than opening `index.html` via `file://`, because ES module imports require a local or hosted web server.