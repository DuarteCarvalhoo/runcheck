// Google sign-in and per-user storage. Firebase only loads when firebase-config.js is filled in.
import config from "./firebase-config.js";

const CDN = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
export const enabled = Boolean(config);

export async function connect(onUser) {
  const [{ initializeApp }, A, F] = await Promise.all(["app", "auth", "firestore"].map(m => import(`${CDN}${m}.js`)));
  const app = initializeApp(config), auth = A.getAuth(app), db = F.getFirestore(app);
  if (config.emulator && location.hostname === "127.0.0.1") {
    A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(db, "127.0.0.1", 8085);
  }
  A.onAuthStateChanged(auth, onUser);
  const mine = () => F.doc(db, "users", auth.currentUser.uid);
  return {
    signIn: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    signOut: () => A.signOut(auth),
    load: async () => (await F.getDoc(mine())).data()?.runs ?? [],
    save: runs => F.setDoc(mine(), { runs }),
    refreshToken: () => auth.currentUser.refreshToken, // only used by sync.py --link
    remove: () => F.deleteDoc(mine()),
  };
}
