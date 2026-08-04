import { CONFIG } from "./config.js";

const skeletonContainer = document.getElementById("skeleton-container");
const mealsContainer = document.getElementById("meals");
const autocompleteList = document.getElementById("autocomplete-list");
const resultHeading = document.getElementById("result-heading");
const mealDetails = document.getElementById("meal-details");
const mealDetailsContent = document.querySelector(".meal-details-content");
const toastContainer = document.getElementById("toast-container");

// Timer Elements
const timerWidget = document.getElementById("cooking-timer");
const timerDisplay = document.getElementById("timer-display");
const closeTimerBtn = document.getElementById("close-timer-btn");

let currentInstructions = [];
let currentStepIndex = 0;
let wakeLock = null;
let activeTimerInterval = null;
let previousFocus = null;

export function sanitize(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.setAttribute("role", "alert");
  toast.innerHTML = `<i class="fas ${type === 'error' ? 'fa-exclamation-circle' : 'fa-check-circle'}" aria-hidden="true"></i> <span>${sanitize(message)}</span>`;
  
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

export function showSkeletons(count = 8) {
  mealsContainer.innerHTML = "";
  skeletonContainer.classList.remove("hidden");
  skeletonContainer.innerHTML = Array.from({ length: count }).map(() => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton-img"></div>
      <div class="skeleton-text" style="height:16px; margin:20px; background:var(--border-color); border-radius:4px;"></div>
      <div class="skeleton-text" style="height:16px; width:50%; margin:0 20px; background:var(--border-color); border-radius:4px;"></div>
    </div>
  `).join("");
}

export function hideSkeletons() {
  skeletonContainer.classList.add("hidden");
  skeletonContainer.innerHTML = "";
}

export function renderMeals(meals, sortOrder = "default") {
  hideSkeletons();
  if (!meals || meals.length === 0) {
    mealsContainer.innerHTML = "";
    return;
  }

  const sortedMeals = [...meals];
  if (sortOrder === "az") {
    sortedMeals.sort((a, b) => a.strMeal.localeCompare(b.strMeal));
  } else if (sortOrder === "za") {
    sortedMeals.sort((a, b) => b.strMeal.localeCompare(a.strMeal));
  }

  const favorites = getFavorites();

  mealsContainer.innerHTML = sortedMeals.map(meal => `
    <article class="meal" tabindex="0" role="button" aria-label="View recipe for ${sanitize(meal.strMeal)}" data-meal-id="${sanitize(meal.idMeal)}">
      <button class="fav-btn ${favorites.includes(meal.idMeal) ? 'active' : ''}" 
              aria-label="${favorites.includes(meal.idMeal) ? 'Remove from favorites' : 'Save to favorites'}" 
              data-fav-id="${sanitize(meal.idMeal)}">
          <i class="fas fa-heart" aria-hidden="true"></i>
      </button>
      <img src="${sanitize(meal.strMealThumb)}" alt="Photo of ${sanitize(meal.strMeal)}" loading="lazy" onerror="this.src='${CONFIG.FALLBACK_IMAGE}'">
      <div class="meal-info">
          <h3 class="meal-title">${sanitize(meal.strMeal)}</h3>
          ${meal.strCategory ? `<span class="meal-category">${sanitize(meal.strCategory)}</span>` : ""}
      </div>
    </article>
  `).join("");
}

export function renderAutocomplete(meals) {
  if (!meals || meals.length === 0) {
    autocompleteList.classList.add("hidden");
    return;
  }
  autocompleteList.innerHTML = meals.slice(0, 5).map(meal => `
    <div class="autocomplete-item" role="option" tabindex="0" data-meal-id="${sanitize(meal.idMeal)}">
      <img src="${sanitize(meal.strMealThumb)}" alt="" aria-hidden="true" onerror="this.src='${CONFIG.FALLBACK_IMAGE}'">
      <span>${sanitize(meal.strMeal)}</span>
    </div>
  `).join("");
  autocompleteList.classList.remove("hidden");
}

export function hideAutocomplete() {
  autocompleteList.classList.add("hidden");
}

export function getFavorites() {
  return JSON.parse(localStorage.getItem("recipeFavorites")) || [];
}

export function toggleFavorite(mealId) {
  let favorites = getFavorites();
  const index = favorites.indexOf(mealId);
  let isAdded = false;

  if (index > -1) {
    favorites.splice(index, 1);
  } else {
    favorites.push(mealId);
    isAdded = true;
  }
  localStorage.setItem("recipeFavorites", JSON.stringify(favorites));
  showToast(isAdded ? "Added to favorites" : "Removed from favorites", isAdded ? "success" : "info");
  return isAdded;
}

// ----------------- Wake Lock API -----------------
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (err) {
    console.warn("Wake lock failed:", err);
  }
}
export function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release();
    wakeLock = null;
  }
}

// ----------------- Meal Details & Cooking Mode -----------------
export function openMealDetails(meal) {
  hideSkeletons();
  requestWakeLock();
  
  // 1. Dynamic Document Title
  document.title = `${sanitize(meal.strMeal)} | Recipe Finder`;
  
  // Accessibility Focus Management
  previousFocus = document.activeElement;

  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    if (meal[`strIngredient${i}`] && meal[`strIngredient${i}`].trim() !== "") {
      ingredients.push({
        ingredient: sanitize(meal[`strIngredient${i}`]),
        measure: sanitize(meal[`strMeasure${i}`])
      });
    }
  }

  currentInstructions = meal.strInstructions
    .split(/(?:\r\n|\r|\n)+/)
    .filter(step => step.trim().length > 5)
    .map(step => sanitize(step));
  
  currentStepIndex = 0;

  mealDetailsContent.innerHTML = `
    <h2 id="detail-title" class="meal-details-title">${sanitize(meal.strMeal)}</h2>
    
    <div class="meal-details-category">
        <span class="meal-category">${sanitize(meal.strCategory || "Uncategorized")}</span>
    </div>

    <!-- 2. Share Button UI -->
    <div class="action-bar">
        <button class="share-btn" id="share-recipe-btn" aria-label="Share this recipe">
            <i class="fas fa-share-alt"></i> Share Recipe
        </button>
    </div>

    <img src="${sanitize(meal.strMealThumb)}" alt="Finished ${sanitize(meal.strMeal)}" class="meal-details-img" onerror="this.src='${CONFIG.FALLBACK_IMAGE}'">
    
    <div class="meal-details-instructions">
        <h3>Step-by-Step Cooking</h3>
        <p id="step-text" aria-live="polite"></p>
        
        <div class="step-controls">
            <button id="prev-step" aria-label="Previous step" disabled><i class="fas fa-chevron-left"></i> Prev</button>
            <span id="step-indicator" aria-live="polite">Step 1 of ${currentInstructions.length}</span>
            <button id="next-step" aria-label="Next step">Next <i class="fas fa-chevron-right"></i></button>
        </div>
    </div>

    <div class="meal-details-ingredients">
        <h3>Ingredients</h3>
        <ul class="ingredients-list">
        ${ingredients.map(item => `
            <li><i class="fas fa-check-circle" aria-hidden="true"></i> <span><strong>${item.measure}</strong> ${item.ingredient}</span></li>
        `).join("")}
        </ul>
    </div>
  `;

  bindStepControls();
  
  // 3. Native Web Share API Logic
  const shareBtn = mealDetailsContent.querySelector('#share-recipe-btn');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const shareData = {
        title: `${meal.strMeal} Recipe`,
        text: `Check out this amazing recipe for ${meal.strMeal} I found!`,
        url: window.location.href // Shares the current app URL
      };

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          showToast("Thanks for sharing!", "success");
        } catch (err) {
          // User canceled or share failed silently
          console.warn("Share canceled or failed", err);
        }
      } else {
        // Fallback for desktop browsers that don't support navigator.share
        navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
        showToast("Recipe link copied to clipboard!", "info");
      }
    });
  }

  mealDetails.classList.remove("hidden");
  document.getElementById("results-section").classList.add("hidden");
  mealDetails.scrollIntoView({ behavior: "smooth" });
  
  // Shift focus into modal container
  mealDetails.focus();
}

export function closeMealDetails() {
  // Revert Document Title
  document.title = "Recipe Finder";
  
  mealDetails.classList.add("hidden");
  document.getElementById("results-section").classList.remove("hidden");
  releaseWakeLock();
  stopTimer(); // Ensure timer stops if they leave recipe
  if (previousFocus) previousFocus.focus();
}

function bindStepControls() {
  const prevBtn = document.getElementById("prev-step");
  const nextBtn = document.getElementById("next-step");

  prevBtn?.addEventListener("click", () => changeStep(-1));
  nextBtn?.addEventListener("click", () => changeStep(1));
  updateStepUI();
}

function changeStep(direction) {
  currentStepIndex += direction;
  updateStepUI();
}

function updateStepUI() {
  const stepText = document.getElementById("step-text");
  const stepIndicator = document.getElementById("step-indicator");
  const prevBtn = document.getElementById("prev-step");
  const nextBtn = document.getElementById("next-step");

  if (!stepText) return;

  // Regex to detect times like "15 minutes" or "1 hour" and inject Timer Buttons
  let text = currentInstructions[currentStepIndex] || "Enjoy your meal!";
  
  const timeRegex = /\b(\d+)\s*(min(?:ute)?s?|h(?:ou)?rs?)\b/gi;
  text = text.replace(timeRegex, (match, amount, unit) => {
    let seconds = 0;
    if (unit.toLowerCase().startsWith('h')) {
      seconds = parseInt(amount) * 3600;
    } else {
      seconds = parseInt(amount) * 60;
    }
    return `<button class="inline-timer-btn" data-sec="${seconds}" aria-label="Start timer for ${match}"><i class="fas fa-clock" aria-hidden="true"></i> ${match}</button>`;
  });

  stepText.innerHTML = text; // Safe because input was sanitized before regex
  stepIndicator.textContent = `Step ${currentStepIndex + 1} of ${currentInstructions.length}`;

  prevBtn.disabled = currentStepIndex === 0;
  nextBtn.disabled = currentStepIndex === currentInstructions.length - 1;
}

// ----------------- Cooking Timer Logic -----------------
export function startTimer(seconds) {
  clearInterval(activeTimerInterval);
  let remaining = seconds;
  
  timerWidget.classList.remove("hidden");
  updateTimerDisplay(remaining);

  activeTimerInterval = setInterval(() => {
    remaining--;
    updateTimerDisplay(remaining);
    
    if (remaining <= 0) {
      clearInterval(activeTimerInterval);
      playTimerSound();
      showToast("Timer finished!", "success");
      setTimeout(() => timerWidget.classList.add("hidden"), 5000);
    }
  }, 1000);
}

export function stopTimer() {
  clearInterval(activeTimerInterval);
  timerWidget.classList.add("hidden");
}

function updateTimerDisplay(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  
  if (h > 0) {
    timerDisplay.textContent = `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  } else {
    timerDisplay.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
}

function playTimerSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch(e) { /* Ignore if blocked by browser policy */ }
}

export function setResultHeading(text) {
  resultHeading.textContent = text;
}