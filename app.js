// @ts-nocheck
import {
  db,
  doc,
  getDoc,
  addDoc,
  collection,
  serverTimestamp
} from "./firebase.js";

const $ = (id) => document.getElementById(id);

const portfolioRef = doc(db, "portfolio", "main");

// Theme toggle
const themeToggle = $("themeToggle");
const themeIcon = $("themeIcon");

const savedTheme = localStorage.getItem("portfolio-theme");

if (savedTheme === "light") {
  document.body.classList.add("light");
}

function updateThemeIcon() {
  themeIcon.textContent =
    document.body.classList.contains("light") ? "☾" : "☼";
}

updateThemeIcon();

themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light");

  const theme = document.body.classList.contains("light")
    ? "light"
    : "dark";

  localStorage.setItem("portfolio-theme", theme);
  updateThemeIcon();
});

// Load portfolio information
async function loadPortfolio() {
  try {
    const snapshot = await getDoc(portfolioRef);

    if (!snapshot.exists()) return;

    const data = snapshot.data();

    // About
    if (data.about) {
      $("aboutText").textContent = data.about;
    }

    // Profile photo
    if (data.photoData) {
      $("profilePhoto").src = data.photoData;
    }

    // Skills
    if (Array.isArray(data.skills)) {
      const skillsGrid = $("skillsGrid");
      skillsGrid.innerHTML = "";

      data.skills.forEach((skill, index) => {
        const card = document.createElement("div");
        card.className = "skill-card";

        const icon = document.createElement("span");
        icon.className = "skill-icon";
        icon.textContent = ["</>", "#", "JS", "✦"][index % 4];

        const name = document.createElement("b");
        name.textContent = skill;

        const small = document.createElement("small");
        small.textContent = "Technology";

        card.append(icon, name, small);
        skillsGrid.appendChild(card);
      });
    }

    // Projects
    if (Array.isArray(data.projects)) {
      const grid = $("projectsGrid");
      const empty = $("projectsEmpty");

      grid.innerHTML = "";

      empty.style.display = data.projects.length ? "none" : "";

      data.projects.forEach((project) => {
        const card = document.createElement("div");
        card.className = "project-card glass-card";

        const title = document.createElement("h3");
        title.textContent = project.title || "Untitled project";

        const description = document.createElement("p");
        description.textContent = project.description || "";

        card.append(title, description);

        if (project.url) {
          try {
            const url = new URL(project.url);

            if (url.protocol === "https:" || url.protocol === "http:") {
              const link = document.createElement("a");
              link.href = url.href;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.className = "btn btn-ghost";
              link.textContent = "View project ↗";
              card.appendChild(link);
            }
          } catch {}
        }

        grid.appendChild(card);
      });
    }

    // Social links
    if (Array.isArray(data.socials)) {
      const social = $("heroSocial");
      social.innerHTML = "";

      data.socials.forEach((item) => {
        try {
          const url = new URL(item);

          if (url.protocol !== "https:" && url.protocol !== "http:") {
            return;
          }

          const link = document.createElement("a");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = url.hostname.replace(/^www\./, "");
          link.style.marginRight = "16px";

          social.appendChild(link);
        } catch {}
      });
    }

    // Custom RGB photo border
    if (Array.isArray(data.colors) && data.colors.length) {
      const safeColors = data.colors.filter(color =>
        /^#[0-9a-fA-F]{6}$/.test(color)
      );

      if (safeColors.length) {
        const style = document.createElement("style");

        style.textContent = `
          .photo-orbit {
            background: conic-gradient(
              from 0deg,
              ${safeColors.join(",")}
            ) !important;
          }
        `;

        document.head.appendChild(style);
      }
    }

  } catch (error) {
    console.error("Portfolio loading error:", error);
  }
}

loadPortfolio();

// Contact form: save messages in Firestore
const contactForm = $("contactForm");
const formStatus = $("formStatus");
const sendBtn = $("sendBtn");

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  sendBtn.disabled = true;
  formStatus.textContent = "Sending...";

  const name = contactForm.elements.from_name.value.trim();
  const email = contactForm.elements.reply_to.value.trim();
  const message = contactForm.elements.message.value.trim();

  if (!name || !email || !message || message.length > 2000) {
    formStatus.textContent = "Please check your message details.";
    sendBtn.disabled = false;
    return;
  }

  try {
    await addDoc(collection(db, "messages"), {
      name,
      email,
      message,
      createdAt: serverTimestamp()
    });

    formStatus.textContent = "Message submitted successfully!";
    contactForm.reset();

  } catch (error) {
    console.error(error);
    formStatus.textContent = "Could not send. Please try again.";
  } finally {
    sendBtn.disabled = false;
  }
});

// Current year
$("year").textContent = new Date().getFullYear();

// Contact note correction
const note = document.querySelector(".tiny-note");

if (note) {
  note.textContent =
    "Messages submitted here are saved securely for admin review.";
}