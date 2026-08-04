import { 
  getCategories, 
  getAreas, 
  searchMealsAPI, 
  filterByCategoryAPI, 
  filterByAreaAPI, 
  getRandomMealAPI, 
  getMealDetailsAPI 
} from "./api.js";

import { 
  renderMeals, 
  openMealDetails,
  closeMealDetails, 
  renderAutocomplete, 
  hideAutocomplete, 
  showSkeletons, 
  hideSkeletons, 
  showToast, 
  setResultHeading, 
  toggleFavorite, 
  getFavorites,
  sanitize,
  startTimer,
  stopTimer
} from "./ui.js";

import { CONFIG } from "./config.js";

let currentMealsData = [];
let debounceTimer = null;

const searchInput = document.getElementById("search-input");
const clearBtn = document.getElementById("clear-btn");
const categorySelect = document.getElementById("category-select");
const areaSelect = document.getElementById("area-select");
const sortSelect = document.getElementById("sort-select");
const searchBtn = document.getElementById("search-btn");
const randomBtn = document.getElementById("random-btn");
const favoritesBtn = document.getElementById("favorites-btn");
const themeToggleBtn = document.getElementById("theme-toggle");
const mealsContainer = document.getElementById("meals");
const autocompleteList = document.getElementById("autocomplete-list");
const backBtn = document.getElementById("back-btn");
const mealDetails = document.getElementById("meal-details");
const closeTimerBtn = document.getElementById("close-timer-btn");

document.addEventListener("DOMContentLoaded", init);

async function init() {
  initTheme();
  loadFilters();

  // Event Listeners
  searchBtn.addEventListener("click", handleSearch);
  randomBtn.addEventListener("click", handleRandom);
  favoritesBtn.addEventListener("click", handleShowFavorites);
  backBtn.addEventListener("click", closeMealDetails);
  themeToggleBtn.addEventListener("click", toggleTheme);
  closeTimerBtn.addEventListener("click", stopTimer);

  searchInput.addEventListener("input", handleSearchInput);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      hideAutocomplete();
      handleSearch();
    }
  });

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.classList.add("hidden");
    hideAutocomplete();
    searchInput.focus();
  });

  categorySelect.addEventListener("change", (e) => {
    if (e.target.value) {
      areaSelect.value = "";
      handleCategoryFilter(e.target.value);
    }
  });

  areaSelect.addEventListener("change", (e) => {
    if (e.target.value) {
      categorySelect.value = "";
      handleAreaFilter(e.target.value);
    }
  });

  sortSelect.addEventListener("change", () => renderMeals(currentMealsData, sortSelect.value));

  // Event Delegation
  mealsContainer.addEventListener("click", handleMealContainerClick);
  mealsContainer.addEventListener("keydown", (e) => {
    if(e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleMealContainerClick(e);
    }
  });
  
  autocompleteList.addEventListener("click", handleAutocompleteClick);
  autocompleteList.addEventListener("keydown", (e) => {
    if(e.key === "Enter") handleAutocompleteClick(e);
  });

  // Handle inline Timer clicks inside steps
  mealDetails.addEventListener("click", (e) => {
    const timerBtn = e.target.closest(".inline-timer-btn");
    if (timerBtn) {
      const secs = parseInt(timerBtn.getAttribute("data-sec"));
      startTimer(secs);
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".input-wrapper")) hideAutocomplete();
  });
}

// --- Theme Toggle ---
function initTheme() {
  const savedTheme = localStorage.getItem("theme") || 
                     (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  if (savedTheme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    themeToggleBtn.innerHTML = '<i class="fas fa-sun" aria-hidden="true"></i>';
  }
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  if (isDark) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("theme", "light");
    themeToggleBtn.innerHTML = '<i class="fas fa-moon" aria-hidden="true"></i>';
  } else {
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("theme", "dark");
    themeToggleBtn.innerHTML = '<i class="fas fa-sun" aria-hidden="true"></i>';
  }
}

// --- Fetch & Filters ---
async function loadFilters() {
  try {
    const [catData, areaData] = await Promise.all([getCategories(), getAreas()]);
    if (catData?.categories) {
      catData.categories.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = opt.textContent = cat.strCategory;
        categorySelect.appendChild(opt);
      });
    }
    if (areaData?.meals) {
      areaData.meals.forEach(area => {
        const opt = document.createElement("option");
        opt.value = opt.textContent = area.strArea;
        areaSelect.appendChild(opt);
      });
    }
  } catch (error) {
    showToast("Could not load filters", "error");
  }
}

function handleSearchInput() {
  const query = searchInput.value.trim();
  clearBtn.classList.toggle("hidden", query.length === 0);
  clearTimeout(debounceTimer);

  if (query.length < 2) {
    hideAutocomplete();
    return;
  }
  debounceTimer = setTimeout(async () => {
    const data = await searchMealsAPI(query);
    if (data?.meals) renderAutocomplete(data.meals);
    else hideAutocomplete();
  }, CONFIG.DEBOUNCE_DELAY);
}

async function handleSearch() {
  const query = searchInput.value.trim();
  if (!query) return showToast("Please enter a search term", "error");

  setResultHeading(`Searching for "${sanitize(query)}"...`);
  showSkeletons();
  resetFilterDropdowns();

  try {
    const data = await searchMealsAPI(query);
    if (!data?.meals) {
      hideSkeletons();
      setResultHeading("");
      showToast(`No recipes found for "${sanitize(query)}"`, "error");
      renderMeals([]);
    } else {
      setResultHeading(`Search results for "${sanitize(query)}":`);
      currentMealsData = data.meals;
      renderMeals(currentMealsData, sortSelect.value);
    }
  } catch (err) {
    hideSkeletons();
    showToast("Search failed", "error");
  }
}

async function handleCategoryFilter(category) {
  setResultHeading(`Meals in Category: ${sanitize(category)}`);
  showSkeletons();
  searchInput.value = "";
  clearBtn.classList.add("hidden");

  try {
    const data = await filterByCategoryAPI(category);
    if (data?.meals) {
      currentMealsData = data.meals;
      renderMeals(currentMealsData, sortSelect.value);
    }
  } catch (err) {
    hideSkeletons();
    showToast("Failed to fetch category", "error");
  }
}

async function handleAreaFilter(area) {
  setResultHeading(`Meals in Region: ${sanitize(area)}`);
  showSkeletons();
  searchInput.value = "";
  clearBtn.classList.add("hidden");

  try {
    const data = await filterByAreaAPI(area);
    if (data?.meals) {
      currentMealsData = data.meals;
      renderMeals(currentMealsData, sortSelect.value);
    }
  } catch (err) {
    hideSkeletons();
    showToast("Failed to fetch region", "error");
  }
}

async function handleRandom() {
  setResultHeading("Surprise Meal!");
  showSkeletons(1);
  resetFilterDropdowns();
  searchInput.value = "";
  clearBtn.classList.add("hidden");

  try {
    const data = await getRandomMealAPI();
    if (data?.meals) {
      currentMealsData = data.meals;
      renderMeals(currentMealsData, sortSelect.value);
      // Immediately open details for Random
      openMealDetails(data.meals[0]); 
    }
  } catch (err) {
    hideSkeletons();
    showToast("Failed to fetch random meal", "error");
  }
}

async function handleShowFavorites() {
  const favorites = getFavorites();
  resetFilterDropdowns();
  searchInput.value = "";
  clearBtn.classList.add("hidden");

  if (favorites.length === 0) {
    setResultHeading("");
    renderMeals([]);
    return showToast("You have no saved favorites yet!", "info");
  }

  setResultHeading("My Favorite Recipes");
  showSkeletons(favorites.length);

  try {
    const promises = favorites.map(id => getMealDetailsAPI(id));
    const results = await Promise.all(promises);
    currentMealsData = results.map(data => data.meals[0]).filter(Boolean);
    renderMeals(currentMealsData, sortSelect.value);
  } catch (err) {
    hideSkeletons();
    showToast("Failed to load favorites", "error");
  }
}

async function handleMealContainerClick(e) {
  const favBtn = e.target.closest(".fav-btn");
  if (favBtn) {
    e.stopPropagation();
    const mealId = favBtn.getAttribute("data-fav-id");
    const isAdded = toggleFavorite(mealId);
    favBtn.classList.toggle("active", isAdded);
    favBtn.setAttribute("aria-label", isAdded ? 'Remove from favorites' : 'Save to favorites');
    
    if (resultHeading.textContent === "My Favorite Recipes" && !isAdded) {
      favBtn.closest(".meal").remove();
      currentMealsData = currentMealsData.filter(m => m.idMeal !== mealId);
    }
    return;
  }

  const mealEl = e.target.closest(".meal");
  if (mealEl) {
    const mealId = mealEl.getAttribute("data-meal-id");
    showSkeletons(1);
    try {
      const data = await getMealDetailsAPI(mealId);
      if (data?.meals?.[0]) openMealDetails(data.meals[0]);
    } catch (err) {
      hideSkeletons();
      showToast("Could not load recipe details", "error");
    }
  }
}

async function handleAutocompleteClick(e) {
  const item = e.target.closest(".autocomplete-item");
  if (!item) return;

  const mealId = item.getAttribute("data-meal-id");
  hideAutocomplete();
  showSkeletons(1);

  try {
    const data = await getMealDetailsAPI(mealId);
    if (data?.meals?.[0]) openMealDetails(data.meals[0]);
  } catch (err) {
    hideSkeletons();
    showToast("Could not load recipe details", "error");
  }
}

function resetFilterDropdowns() {
  categorySelect.value = "";
  areaSelect.value = "";
}