# Bean There Together ☕♡

Our private café diary: cafés, repeat visits, drink counts, ratings, photos, hop days, a wishlist and important dates.
Runs on GitHub Pages + Firebase's free Spark plan. No card needed.

---

## Step 1: Put it on GitHub (try demo mode first)

1. Go to github.com → **New repository** → name it `bean-there-together` → **Public** → Create.
2. Click **uploading an existing file**. Drag in **everything inside this folder**, including the `css` and `js` folders. Commit.
3. Go to **Settings → Pages**. Under "Build and deployment", pick **Deploy from a branch**, branch **main**, folder **/ (root)**. Save.
4. After about a minute, your site is at `https://YOUR-GITHUB-USERNAME.github.io/bean-there-together/`

It opens in **demo mode** (yellow banner). Sign in as `gersh` or `simar` with any password to look around. Demo data only lives in that browser.

## Step 2: Create the Firebase project (with ramsaydunstan@gmail.com)

1. Go to **console.firebase.google.com** → **Create a project** → name it `bean-there-together` → turn **off** Google Analytics → Create.
2. **Turn on sign-in:** left menu **Build → Authentication → Get started** → **Email/Password** → switch on the first toggle only → Save.
3. **Create your two accounts:** Authentication → **Users** tab → **Add user**:
   - Email `gersh@beantheretogether.app`, plus a password (at least 6 characters)
   - Email `simar@beantheretogether.app`, plus a password

   These are made-up addresses that are never emailed. On the site you just type the username (`gersh` or `simar`). Each of you can change your password later in Settings.
4. **Block new sign-ups:** Authentication → **Settings** tab → **User actions** → untick **Enable create (sign-up)** → Save.
5. **Create the database:** **Build → Firestore Database → Create database** → pick a location (e.g. `northamerica-northeast2 (Toronto)`) → start in **production mode** → Create.
6. **Add the privacy rules:** in Firestore, open the **Rules** tab, delete what's there, paste everything from `firestore.rules`, and click **Publish**.
7. **Get the connection details:** click the ⚙️ gear → **Project settings** → scroll to **Your apps** → click the **</>** (Web) icon → nickname `Bean There Together` → leave Hosting unticked → **Register app**. Copy the values inside `firebaseConfig = { ... }`.

## Step 3: Connect them

1. On GitHub, open `js/firebase-config.js` → click the ✏️ pencil.
2. Replace the placeholder values with the ones from Firebase (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId). Keep the quotes and commas.
3. **Commit changes**. Wait about a minute, then refresh the site. The yellow demo banner disappears.
4. Sign in as `gersh` with the password you set. The site sets itself up the first time (your anniversary and both birthdays are added automatically).

## Step 4: Add it to your phones

- **iPhone (Safari):** open the site → Share button → **Add to Home Screen**.
- **Android (Chrome):** open the site → ⋮ menu → **Add to Home screen** / **Install app**.

---

## Good to know

- **Is it private?** Yes. The code on GitHub is public (that's required for free GitHub Pages), but your data isn't. The Firestore rules only let the two accounts read or write anything. The Firebase "apiKey" in the code is meant to be public; it is not a password.
- **Photos** are shrunk to about 200 KB each and saved in the database, so there's no paid storage. The free plan holds roughly 1 GB, which is thousands of photos. Keep your originals in your phone gallery.
- **Free limits:** about 50,000 reads and 20,000 writes per day, far more than two people use. If a limit is ever hit, the site just pauses until the next day; you are never charged on the Spark plan.
- **Forgot a password?** Firebase console → Authentication → Users → ⋮ next to the account → **Reset password** won't work (the email is made up), so instead delete that user and **Add user** again with the same email and a new password. No data is lost.
- **Change the site name, names, photos or colour** anytime in the site's Settings page.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page shell |
| `css/style.css` | The cozy café look |
| `js/app.js` | All pages and features |
| `js/store-firebase.js` | Talks to Firebase (login + database) |
| `js/store-demo.js` | Demo mode (saves in the browser) |
| `js/firebase-config.js` | **Paste your Firebase details here** |
| `js/defaults.js` | Usernames, rating categories, starting dates |
| `firestore.rules` | Privacy rules to paste into Firebase |
| `manifest.webmanifest`, `icon*.png`, `icon.svg` | Home-screen app icon |
