/**
 * Firestore rules tests for Kubetopia's collections. Run with
 * `npm run test:rules`, which starts the Firestore emulator (needs Java and
 * the Firebase CLI) and runs this file against `firestore.rules`.
 *
 * The documents below have the shapes Kubetopia writes (see
 * src/lib/online/campaignRuns.ts and src/lib/firebase/progress.ts in the
 * Kubetopia repo), so a rule that is too strict fails here before it can
 * silently stop real saves: the game ignores every write error.
 */
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  setLogLevel,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

const UID = "alice";
const GOOGLE_PHOTO = "https://lh3.googleusercontent.com/a/ACg8ocJ-example=s96-c";

let env;
// Refused writes are the point of most tests: keep the SDK from logging each.
setLogLevel("silent");

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-kubequest-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});
after(async () => {
  await env?.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
});

const asAlice = () => env.authenticatedContext(UID).firestore();
const asBob = () => env.authenticatedContext("bob").firestore();
const asGuest = () => env.unauthenticatedContext().firestore();

// ---------------------------------------------------------------- leaderboard

/** What `recordCampaignRun` writes for a CKA player. */
function entry(overrides = {}) {
  return {
    uid: UID,
    displayName: "Alice Example",
    photoURL: GOOGLE_PHOTO,
    track: "cka",
    missionsCleared: 7,
    totalStars: 21,
    totalScore: 7264,
    totalTimeTicks: 1210,
    cleanClears: 5,
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}
const entryRef = (db, board = "campaign_cka", uid = UID) =>
  doc(db, "kubetopia_leaderboards", board, "entries", uid);
/** The app's real call: setDoc with merge. */
const writeEntry = (db, data, board, uid) => setDoc(entryRef(db, board, uid), data, { merge: true });

describe("leaderboard entries", () => {
  test("the app's real write passes, and so does the next one", async () => {
    await assertSucceeds(writeEntry(asAlice(), entry()));
    await assertSucceeds(writeEntry(asAlice(), entry({ totalStars: 21, totalScore: 7300 })));
  });

  test("a CKAD entry on the CKAD board passes", async () => {
    await assertSucceeds(
      writeEntry(asAlice(), entry({ track: "ckad", missionsCleared: 5, totalStars: 15, cleanClears: 5, totalScore: 6940 }), "campaign_ckad")
    );
  });

  test("the edges pass: no photo, fallback name, a fresh player, the maximum score", async () => {
    await assertSucceeds(writeEntry(asAlice(), entry({ photoURL: null, displayName: "Anonymous SRE" })));
    await assertSucceeds(
      writeEntry(asAlice(), entry({ missionsCleared: 0, totalStars: 0, totalScore: 0, totalTimeTicks: 0, cleanClears: 0 }))
    );
    await assertSucceeds(writeEntry(asAlice(), entry({ totalScore: 9190 })));
  });

  test("a name of up to 60 UTF-16 units passes", async () => {
    // The rules' string.size() counts UTF-16 units (like JavaScript's
    // .length), so the game trims names to 60 of those before writing.
    await assertSucceeds(writeEntry(asAlice(), entry({ displayName: "a".repeat(60) })));
    await assertSucceeds(writeEntry(asAlice(), entry({ displayName: "é".repeat(60) })));
    await assertSucceeds(writeEntry(asAlice(), entry({ displayName: "🚀".repeat(30) })));
    await assertFails(writeEntry(asAlice(), entry({ displayName: "a".repeat(61) })));
  });

  test("anyone can read the board, signed in or not", async () => {
    await assertSucceeds(writeEntry(asAlice(), entry()));
    await assertSucceeds(getDocs(collection(asGuest(), "kubetopia_leaderboards", "campaign_cka", "entries")));
    await assertSucceeds(getDoc(entryRef(asBob())));
  });

  test("only the owner writes or deletes their entry", async () => {
    await assertFails(writeEntry(asGuest(), entry()));
    await assertFails(writeEntry(asBob(), entry()));
    await assertFails(writeEntry(asBob(), entry({ uid: "bob" })));
    await assertSucceeds(writeEntry(asAlice(), entry()));
    await assertFails(deleteDoc(entryRef(asBob())));
    await assertSucceeds(deleteDoc(entryRef(asAlice())));
  });

  test("the uid, track and board must agree", async () => {
    await assertFails(writeEntry(asAlice(), entry({ uid: "bob" })));
    await assertFails(writeEntry(asAlice(), entry({ track: "ckad" })));
    await assertFails(writeEntry(asAlice(), entry(), "campaign_ckad"));
    await assertFails(writeEntry(asAlice(), entry({ track: "cks" }), "campaign_cks"));
    await assertFails(writeEntry(asAlice(), entry(), "something_else"));
  });

  test("a displayName that is not a 1 to 60 character string fails", async () => {
    for (const displayName of ["", 42, null, ["Alice"], { name: "Alice" }]) {
      await assertFails(writeEntry(asAlice(), entry({ displayName })));
    }
  });

  test("a photo from any host but Google's profile images fails", async () => {
    for (const photoURL of [
      "https://evil.example/pixel.png",
      "http://lh3.googleusercontent.com/a/x",
      "https://lh3.googleusercontent.com.evil.example/a/x",
      "https://lh3xgoogleusercontent.com/a/x",
      "https://lh3.googleusercontent.com/" + "a".repeat(2100),
      42,
      { url: GOOGLE_PHOTO },
    ]) {
      await assertFails(writeEntry(asAlice(), entry({ photoURL })));
    }
  });

  test("counts must be integers within the track's limits", async () => {
    const bad = [
      { totalStars: "999" },
      { totalStars: 22 },
      { totalStars: -1 },
      { totalStars: 20.5 },
      { missionsCleared: 8 },
      { cleanClears: 8 },
      { missionsCleared: 3, cleanClears: 4 },
      { totalScore: 9191 },
      { totalScore: -5 },
      { totalTimeTicks: -1 },
      { totalTimeTicks: "fast" },
    ];
    for (const o of bad) await assertFails(writeEntry(asAlice(), entry(o)));
    await assertFails(
      writeEntry(asAlice(), entry({ track: "ckad", missionsCleared: 5, totalStars: 15, cleanClears: 5, totalScore: 6941 }), "campaign_ckad")
    );
  });

  test("updatedAt must be the server's time", async () => {
    await assertFails(writeEntry(asAlice(), entry({ updatedAt: Timestamp.fromMillis(0) })));
    await assertFails(writeEntry(asAlice(), entry({ updatedAt: "now" })));
  });

  test("extra or missing fields fail, including through a merge", async () => {
    await assertFails(writeEntry(asAlice(), entry({ isAdmin: true })));
    const { photoURL: _drop, ...noPhoto } = entry();
    await assertFails(setDoc(entryRef(asAlice()), noPhoto));
    await assertSucceeds(writeEntry(asAlice(), entry()));
    // A partial merge still has every field once merged, but it must not
    // smuggle in a bad value or a new key.
    await assertFails(writeEntry(asAlice(), { totalStars: 99, updatedAt: serverTimestamp() }));
    await assertFails(writeEntry(asAlice(), { extra: "x", updatedAt: serverTimestamp() }));
  });

  test("board metadata is read-only", async () => {
    await assertFails(setDoc(doc(asAlice(), "kubetopia_leaderboards", "campaign_cka"), { title: "x" }));
  });
});

// ---------------------------------------------------------------- run history

/** What `recordCampaignRun` appends for one finished mission. */
function run(overrides = {}) {
  return {
    track: "cka",
    levelId: 3,
    levelSlug: "blackout-at-midnight",
    missionNumber: 3,
    score: 1060,
    stars: 3,
    timeTicks: 118,
    hintsUsed: 0,
    cleanClear: true,
    commandLog: [
      { raw: "kubectl get nodes", tick: 4, ok: true },
      { raw: "kubectl drain node-2", tick: 12, ok: true },
    ],
    completedAt: serverTimestamp(),
    ...overrides,
  };
}
const runs = (db, uid = UID) => collection(db, "kubetopia_campaign_runs", uid, "runs");

describe("run history", () => {
  test("the app's real write passes", async () => {
    await assertSucceeds(addDoc(runs(asAlice()), run()));
    await assertSucceeds(addDoc(runs(asAlice()), run({ track: "ckad", levelId: 12, levelSlug: "x", missionNumber: 5 })));
    await assertSucceeds(addDoc(runs(asAlice()), run({ commandLog: [] })));
  });

  test("a command log of 500 passes, 501 fails", async () => {
    const log = (n) => Array.from({ length: n }, (_, i) => ({ raw: "kubectl get pods", tick: i }));
    await assertSucceeds(addDoc(runs(asAlice()), run({ commandLog: log(500) })));
    await assertFails(addDoc(runs(asAlice()), run({ commandLog: log(501) })));
  });

  test("private to the owner, and append-only", async () => {
    await assertFails(addDoc(runs(asBob(), UID), run()));
    await assertFails(addDoc(runs(asGuest(), UID), run()));
    const ref = await assertSucceeds(addDoc(runs(asAlice()), run()));
    await assertFails(getDoc(doc(asBob(), ref.path)));
    await assertSucceeds(getDoc(doc(asAlice(), ref.path)));
    await assertFails(setDoc(doc(asAlice(), ref.path), run({ score: 1 })));
    await assertFails(deleteDoc(doc(asAlice(), ref.path)));
  });

  test("bad fields fail", async () => {
    const bad = [
      { stars: 4 },
      { stars: -1 },
      { stars: "3" },
      { levelId: 13 },
      { levelId: 0 },
      { levelId: "3" },
      { track: "cks" },
      { missionNumber: 8 },
      { missionNumber: 0 },
      { score: -1 },
      { score: "lots" },
      { timeTicks: -1 },
      { hintsUsed: 1.5 },
      { cleanClear: "yes" },
      { commandLog: "kubectl get pods" },
      { levelSlug: "x".repeat(101) },
      { completedAt: Timestamp.fromMillis(0) },
      { extra: 1 },
    ];
    for (const o of bad) await assertFails(addDoc(runs(asAlice()), run(o)));
    const { commandLog: _drop, ...noLog } = run();
    await assertFails(addDoc(runs(asAlice()), noLog));
  });
});

// ----------------------------------------------------------------- cloud save

/** What `saveCloudProgress` writes, for a player who has cleared 3 missions. */
function save(overrides = {}) {
  return {
    unlocked: 4,
    bestScores: { 1: 790, 2: 1080, 3: 1060 },
    stars: { 1: 3, 2: 3, 3: 2 },
    bestTimes: { 1: 75, 2: 110, 3: 160 },
    cleanClears: { 1: true, 2: false, 3: true },
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}
const saveRef = (db, uid = UID) => doc(db, "kubetopia", uid);
const writeSave = (db, data, uid) => setDoc(saveRef(db, uid), data, { merge: true });

describe("cloud save", () => {
  test("the app's real writes pass, first save and later ones", async () => {
    await assertSucceeds(writeSave(asAlice(), save()));
    await assertSucceeds(writeSave(asAlice(), save({ unlocked: 5, bestScores: { 4: 1200 } })));
    // A brand-new player with nothing cleared, and an older save without
    // the optional maps.
    const asCarol = env.authenticatedContext("carol").firestore();
    await assertSucceeds(writeSave(asCarol, { unlocked: 1, bestScores: {}, stars: {}, updatedAt: serverTimestamp() }, "carol"));
  });

  test("a full campaign (all 12 missions) passes", async () => {
    const all = (v) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, v]));
    await assertSucceeds(
      writeSave(asAlice(), save({ unlocked: 7, bestScores: all(900), stars: all(3), bestTimes: all(100), cleanClears: all(true) }))
    );
  });

  test("private to the owner", async () => {
    await assertSucceeds(writeSave(asAlice(), save()));
    await assertFails(getDoc(saveRef(asBob(), UID)));
    await assertFails(writeSave(asBob(), save(), UID));
    await assertFails(writeSave(asGuest(), save(), UID));
    await assertSucceeds(getDoc(saveRef(asAlice())));
    await assertSucceeds(deleteDoc(saveRef(asAlice())));
  });

  test("bad fields fail", async () => {
    const thirteen = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i + 1, 1]));
    const bad = [
      { unlocked: "4" },
      { unlocked: 4.5 },
      { bestScores: "lots" },
      { stars: [3, 3, 3] },
      { bestTimes: thirteen },
      { cleanClears: thirteen },
      { padding: "x".repeat(1000) },
    ];
    for (const o of bad) await assertFails(writeSave(asAlice(), save(o)));
  });

  test("a merge cannot push a map past one key per mission", async () => {
    await assertSucceeds(writeSave(asAlice(), save()));
    const more = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [100 + i, 1]));
    await assertFails(writeSave(asAlice(), { stars: more, updatedAt: serverTimestamp() }));
  });
});

// ---------------------------------------------------- KubeQuest is unaffected

describe("KubeQuest's own collections are unchanged", () => {
  test("users/{uid} stays owner-only", async () => {
    await assertSucceeds(setDoc(doc(asAlice(), "users", UID), { anything: true }));
    await assertFails(getDoc(doc(asBob(), "users", UID)));
  });
  test("stats/global still counts by one", async () => {
    await assertSucceeds(setDoc(doc(asAlice(), "stats", "global"), { studiers: 1 }));
    await assertFails(setDoc(doc(asAlice(), "stats", "global"), { studiers: 5 }));
  });
});
