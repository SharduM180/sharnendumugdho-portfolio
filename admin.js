// @ts-nocheck

import {
  auth,
  db,
  googleProvider,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc
} from "./firebase.js";

const ADMIN_EMAIL = "sharnendumugdho@gmail.com";
const portfolioRef = doc(db, "portfolio", "main");

const $ = (id) => document.getElementById(id);

const loginPanel = $("loginPanel");
const dashboard = $("dashboard");
const loginBtn = $("loginBtn");
const logoutBtn = $("logoutBtn");
const loginStatus = $("loginStatus");
const signedIn = $("signedIn");

const photoInput = $("photoInput");
const photoPreview = $("photoPreview");
const aboutInput = $("aboutInput");
const skillsInput = $("skillsInput");
const socialInput = $("socialInput");
const colorsInput = $("colorsInput");

const projectTitle = $("projectTitle");
const projectDescription = $("projectDescription");
const projectUrl = $("projectUrl");
const addProjectBtn = $("addProjectBtn");
const projectList = $("projectList");

const profileForm = $("profileForm");
const saveBtn = $("saveBtn");
const saveStatus = $("saveStatus");

let projects = [];
let photoData = "";

function showStatus(element, message) {
  if (element) element.textContent = message;
}

// Admin verification
function isAdmin(user) {
  return !!(
    user &&
    user.email === ADMIN_EMAIL &&
    user.emailVerified
  );
}

// Google Redirect Login
loginBtn.addEventListener("click", async () => {
  try {
    loginBtn.disabled = true;
    showStatus(loginStatus, "Google login চালু হচ্ছে...");

    await signInWithRedirect(auth, googleProvider);

  } catch (error) {
    loginBtn.disabled = false;
    showStatus(loginStatus, "Login error: " + error.message);
  }
});

// Receive Google redirect result
getRedirectResult(auth).catch((error) => {
  showStatus(loginStatus, "Login error: " + error.message);
});

// Logout
logoutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showStatus(loginStatus, "Successfully signed out.");
  } catch (error) {
    showStatus(loginStatus, "Logout error: " + error.message);
  }
});

// Login state
onAuthStateChanged(auth, async (user) => {

  if (!isAdmin(user)) {
    loginPanel.classList.remove("hidden");
    dashboard.classList.add("hidden");

    if (user) {
      await signOut(auth);
      showStatus(loginStatus, "এই Google account অনুমোদিত নয়।");
    }

    return;
  }

  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");

  signedIn.textContent = user.email;

  await loadPortfolio();
});

// Load saved data
async function loadPortfolio() {
  try {
    const snapshot = await getDoc(portfolioRef);

    if (!snapshot.exists()) return;

    const data = snapshot.data();

    aboutInput.value = data.about || "";
    skillsInput.value = (data.skills || []).join(", ");
    socialInput.value = (data.socials || []).join(", ");
    colorsInput.value = (data.colors || []).join(", ");

    projects = Array.isArray(data.projects)
      ? data.projects
      : [];

    photoData = data.photoData || "";

    if (photoData) {
      photoPreview.src = photoData;
    }

    renderProjects();

  } catch (error) {
    showStatus(saveStatus, "Load error: " + error.message);
  }
}

// Compress image before saving
async function compressImage(file) {
  if (!file.type.startsWith("image/")) {
    throw new Error("শুধু image file নির্বাচন করো।");
  }

  let bitmap;

  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("ছবিটি পড়া যাচ্ছে না। অন্য ছবি চেষ্টা করো।");
  }

  const maxSide = 650;

  const scale = Math.min(
    1,
    maxSide / Math.max(bitmap.width, bitmap.height)
  );

  const canvas = document.createElement("canvas");

  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");

  ctx.drawImage(
    bitmap,
    0,
    0,
    canvas.width,
    canvas.height
  );

  bitmap.close();

  let quality = 0.75;
  let result = canvas.toDataURL("image/jpeg", quality);

  while (result.length > 180000 && quality > 0.25) {
    quality -= 0.1;
    result = canvas.toDataURL("image/jpeg", quality);
  }

  if (result.length > 180000) {
    throw new Error("ছবিটি আরও ছোট size-এর প্রয়োজন।");
  }

  return result;
}

// Select new profile photo
photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];

  if (!file) return;

  showStatus(saveStatus, "ছবি প্রস্তুত হচ্ছে...");

  try {
    photoData = await compressImage(file);
    photoPreview.src = photoData;

    showStatus(
      saveStatus,
      "ছবি নির্বাচন হয়েছে। এবার Save changes চাপো।"
    );

  } catch (error) {
    photoInput.value = "";
    showStatus(saveStatus, error.message);
  }
});

// Render project list
function renderProjects() {
  projectList.innerHTML = "";

  projects.forEach((project, index) => {
    const item = document.createElement("div");
    item.className = "project-card";

    const title = document.createElement("strong");
    title.textContent = project.title;

    const description = document.createElement("p");
    description.textContent = project.description || "";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-ghost";
    remove.textContent = "Remove";

    remove.addEventListener("click", () => {
      projects.splice(index, 1);
      renderProjects();
    });

    item.append(title, description, remove);
    projectList.appendChild(item);
  });
}

// Add project
addProjectBtn.addEventListener("click", () => {
  const title = projectTitle.value.trim();
  const description = projectDescription.value.trim();
  const url = projectUrl.value.trim();

  if (!title) {
    showStatus(saveStatus, "Project title লিখো।");
    return;
  }

  if (url && !/^https?:\/\//i.test(url)) {
    showStatus(saveStatus, "Project URL https:// দিয়ে শুরু করো।");
    return;
  }

  projects.push({
    title,
    description,
    url
  });

  projectTitle.value = "";
  projectDescription.value = "";
  projectUrl.value = "";

  renderProjects();

  showStatus(saveStatus, "Project list-এ যোগ হয়েছে।");
});

// Save everything
profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const user = auth.currentUser;

  if (!isAdmin(user)) {
    showStatus(saveStatus, "Admin login প্রয়োজন।");
    return;
  }

  saveBtn.disabled = true;
  showStatus(saveStatus, "Saving...");

  try {
    const data = {
      about: aboutInput.value.trim(),

      skills: skillsInput.value
        .split(",")
        .map(x => x.trim())
        .filter(Boolean),

      socials: socialInput.value
        .split(",")
        .map(x => x.trim())
        .filter(Boolean),

      colors: colorsInput.value
        .split(",")
        .map(x => x.trim())
        .filter(Boolean),

      projects,
      photoData
    };

    await setDoc(portfolioRef, data, {
      merge: true
    });

    showStatus(saveStatus, "সফলভাবে Save হয়েছে!");

  } catch (error) {
    showStatus(saveStatus, "Save failed: " + error.message);

  } finally {
    saveBtn.disabled = false;
  }
});
