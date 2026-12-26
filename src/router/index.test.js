import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setActivePinia, createPinia } from "pinia";
import { createMemoryHistory } from "vue-router";
import { createAppRouter } from "./index.js";
import { useProfileStore } from "../stores/profile.js";

// Every named route stubbed out with a plain (already-"resolved") object instead of the real
// `() => import(".vue")` loader - see the comment on buildRoutes() in ./index.js for why: vue-router
// resolves the components of every entering record during navigation, even ones the guard redirects
// straight away from, and plain node:test has no bundler to parse a raw .vue file.
const STUB = {};
const STUB_COMPONENTS = {
  today: STUB,
  progress: STUB,
  "progress-overview": STUB,
  "progress-you": STUB,
  "progress-forecast": STUB,
  "progress-history": STUB,
  exercises: STUB,
  more: STUB,
  "more-schedule": STUB,
  "more-equipment": STUB,
  training: STUB,
  onboarding: STUB,
  assessment: STUB,
  import: STUB,
};

function freshRouter() {
  setActivePinia(createPinia());
  return createAppRouter({ history: createMemoryHistory(), components: STUB_COMPONENTS });
}

async function saveCompleteProfile() {
  const profileStore = useProfileStore();
  await profileStore.save({ age: 30, height_cm: 180, body_mass_kg: 80, sex: "male" });
}

test("Router-Guard: ohne Profil landet / auf /onboarding (§3.1)", async () => {
  const router = freshRouter();
  await router.push("/");
  assert.equal(router.currentRoute.value.path, "/onboarding");
});

test("Router-Guard: Profil vorhanden aber keine Benchmarks - / landet auf /assessment/baseline (§3.1)", async () => {
  const router = freshRouter();
  await saveCompleteProfile();

  await router.push("/");
  assert.equal(router.currentRoute.value.path, "/assessment/baseline");
});

test("Router-Guard: /import ist ohne Profil erreichbar und behält den Hash (§86)", async () => {
  const router = freshRouter();
  await router.push("/import#abc-_1");
  assert.equal(router.currentRoute.value.fullPath, "/import#abc-_1");
});

test("Router: /baseline redirectet auf /assessment/baseline (§3.1)", async () => {
  const router = freshRouter();
  await saveCompleteProfile();

  await router.push("/baseline");
  assert.equal(router.currentRoute.value.path, "/assessment/baseline");
});

test("Router: /benchmark redirectet auf /assessment/benchmark (§3.1)", async () => {
  const router = freshRouter();
  await saveCompleteProfile();

  await router.push("/benchmark");
  assert.equal(router.currentRoute.value.path, "/assessment/benchmark");
});

test("Router: /progress redirectet auf /progress/overview (§3.1)", async () => {
  const router = freshRouter();
  await saveCompleteProfile();

  await router.push("/progress");
  assert.equal(router.currentRoute.value.path, "/progress/overview");
});

test("Router: /calendar redirectet auf / (§3.1, Task 27: CalendarView entfernt)", async () => {
  // Profil vorhanden, keine Benchmarks: derselbe Guard wie in Test 2 greift danach für "/" selbst -
  // das beweist bereits, dass /calendar tatsächlich als "/" aufgelöst wurde (sonst bliebe "/calendar"
  // selbst unverändert, da diese Route keinen eigenen requiresBaseline-Guard hat).
  const router = freshRouter();
  await saveCompleteProfile();

  await router.push("/calendar");
  assert.equal(router.currentRoute.value.path, "/assessment/baseline");
});
