// DOM Elements
const searchInput = document.getElementById("search-input");
const clearBtn = document.getElementById("clear-btn");
const categorySelect = document.getElementById("category-select");
const searchBtn = document.getElementById("search-btn");
const randomBtn = document.getElementById("random-btn");
const favoritesBtn = document.getElementById("favorites-btn");
const loader = document.getElementById("loader");

const mealsContainer = document.getElementById("meals");
const resultHeading = document.getElementById("result-heading");
const errorContainer = document.getElementById("error-container");
const mealDetails = document.getElementById("meal-details");
const mealDetailsContent = document.querySelector(".meal-details-content");
const backBtn = document.getElementById("back-btn");

const BASE_URL = "https://www.themealdb.com/api/json/v1/1/";

// Step-by-step State
let currentInstructions = [];
let currentStepIndex = 0;

// Initialize
init();

function init() {
    fetchCategories();
    
    searchBtn.addEventListener("click", () => searchMeals(searchInput.value));
    randomBtn.addEventListener("click", fetchRandomMeal);
    favoritesBtn.addEventListener("click", showFavorites);
    
    mealsContainer.addEventListener("click", handleMealClick);
    backBtn.addEventListener("click", () => mealDetails.classList.add("hidden"));
    
    searchInput.addEventListener("keypress", (e) => {
        if(e.key === "Enter") searchMeals(searchInput.value);
    });

    searchInput.addEventListener("input", () => {
        clearBtn.classList.toggle("hidden", searchInput.value.length === 0);
    });

    clearBtn.addEventListener("click", () => {
        searchInput.value = "";
        clearBtn.classList.add("hidden");
        searchInput.focus();
    });

    categorySelect.addEventListener("change", (e) => {
        if(e.target.value) {
            fetchByCategory(e.target.value);
        }
    });
}

// 1. Centralized Fetch Wrapper
async function fetchAPI(endpoint) {
    loader.classList.remove("hidden");
    mealsContainer.innerHTML = "";
    errorContainer.classList.add("hidden");
    mealDetails.classList.add("hidden");
    
    try {
        const response = await fetch(`${BASE_URL}${endpoint}`);
        if(!response.ok) throw new Error("Network Error");
        return await response.json();
    } catch(error) {
        showError("Something went wrong. Please try again later.");
        return null;
    } finally {
        loader.classList.add("hidden");
    }
}

// Show Error Helper
function showError(message) {
    errorContainer.querySelector("p").textContent = message;
    errorContainer.classList.remove("hidden");
    resultHeading.textContent = "";
}

// API Calls
async function fetchCategories() {
    try {
        const data = await fetch(`${BASE_URL}categories.php`);
        const json = await data.json();
        json.categories.forEach(cat => {
            const option = document.createElement("option");
            option.value = cat.strCategory;
            option.textContent = cat.strCategory;
            categorySelect.appendChild(option);
        });
    } catch(err) {
        // Silent fail for category dropdown
    }
}

async function searchMeals(term) {
    const searchTerm = term.trim();
    if(!searchTerm) return showError("Please enter a search term");

    resultHeading.textContent = `Searching for "${searchTerm}"...`;
    categorySelect.value = ""; // reset filter

    const data = await fetchAPI(`search.php?s=${searchTerm}`);
    if(!data) return;

    if(data.meals === null){
        showError(`No recipes found for "${searchTerm}". Try another search term!`);
    } else {
        resultHeading.textContent = `Search results for "${searchTerm}":`;
        displayMeals(data.meals);
        searchInput.value = "";
        clearBtn.classList.add("hidden");
    }
}

async function fetchByCategory(category) {
    searchInput.value = "";
    clearBtn.classList.add("hidden");
    resultHeading.textContent = `Meals in category: ${category}`;
    
    const data = await fetchAPI(`filter.php?c=${category}`);
    if(data && data.meals) {
        displayMeals(data.meals);
    }
}

async function fetchRandomMeal() {
    searchInput.value = "";
    clearBtn.classList.add("hidden");
    categorySelect.value = "";
    resultHeading.textContent = "Surprise Meal:";
    
    const data = await fetchAPI(`random.php`);
    if(data && data.meals) {
        displayMeals(data.meals);
    }
}

// Display Meals - Refactored to eliminate innerHTML += bottleneck
function displayMeals(meals) {
    const favorites = getFavorites();
    
    mealsContainer.innerHTML = meals.map(meal => `
        <div class="meal" data-meal-id="${meal.idMeal}">
            <button class="fav-btn ${favorites.includes(meal.idMeal) ? 'active' : ''}" 
                    aria-label="Save to favorites" 
                    onclick="toggleFavorite(event, '${meal.idMeal}', this)">
                <i class="fas fa-heart"></i>
            </button>
            <img src="${meal.strMealThumb}" alt="${meal.strMeal}" onerror="this.src='https://via.placeholder.com/400x300?text=Image+Not+Found'">
            <div class="meal-info">
                <h3 class="meal-title">${meal.strMeal}</h3>
                ${meal.strCategory ? `<div class="meal-category">${meal.strCategory}</div>` : ""}
            </div>
        </div>
    `).join("");
}

// Favorites Logic via LocalStorage
function getFavorites() {
    return JSON.parse(localStorage.getItem("recipeFavorites")) || [];
}

function toggleFavorite(e, mealId, btnElement) {
    e.stopPropagation(); // Prevent opening meal details
    let favorites = getFavorites();
    
    if(favorites.includes(mealId)) {
        favorites = favorites.filter(id => id !== mealId);
        btnElement.classList.remove("active");
    } else {
        favorites.push(mealId);
        btnElement.classList.add("active");
    }
    
    localStorage.setItem("recipeFavorites", JSON.stringify(favorites));
    
    // If we are currently in the favorites view, remove the card immediately
    if (resultHeading.textContent === "My Favorite Recipes") {
        btnElement.closest('.meal').remove();
        if(favorites.length === 0) showError("You have no favorite recipes yet.");
    }
}

async function showFavorites() {
    const favorites = getFavorites();
    searchInput.value = "";
    clearBtn.classList.add("hidden");
    categorySelect.value = "";
    
    if(favorites.length === 0) {
        mealsContainer.innerHTML = "";
        resultHeading.textContent = "";
        showError("You have no favorite recipes yet. Click the heart icon on a meal to save it!");
        return;
    }

    resultHeading.textContent = "Loading your favorites...";
    
    // Fetch all favorites concurrently
    try {
        loader.classList.remove("hidden");
        errorContainer.classList.add("hidden");
        mealsContainer.innerHTML = "";
        mealDetails.classList.add("hidden");

        const promises = favorites.map(id => fetch(`${BASE_URL}lookup.php?i=${id}`).then(res => res.json()));
        const results = await Promise.all(promises);
        
        const meals = results.map(data => data.meals[0]);
        resultHeading.textContent = "My Favorite Recipes";
        displayMeals(meals);
    } catch (err) {
        showError("Could not load favorites.");
    } finally {
        loader.classList.add("hidden");
    }
}

// Meal Details View
async function handleMealClick(e) {
    const mealEl = e.target.closest(".meal");
    if(!mealEl || e.target.closest(".fav-btn")) return;

    const mealId = mealEl.getAttribute("data-meal-id");
    const data = await fetchAPI(`lookup.php?i=${mealId}`);

    if(data && data.meals && data.meals.length > 0) {
        renderMealDetails(data.meals[0]);
    }
}

function renderMealDetails(meal) {
    const ingredients = [];
    for(let i=1; i<=20; i++){
        if(meal[`strIngredient${i}`] && meal[`strIngredient${i}`].trim() !== "") {
            ingredients.push({
                ingredient: meal[`strIngredient${i}`],
                measure: meal[`strMeasure${i}`]
            });
        }
    }

    // Prepare Step-by-Step Instructions
    // Split by newlines, carriage returns, or deliberate sentence breaks, removing empty steps
    currentInstructions = meal.strInstructions
        .split(/(?:\r\n|\r|\n)+/)
        .filter(step => step.trim().length > 5);
    
    currentStepIndex = 0;

    mealDetailsContent.innerHTML = `
        <img src="${meal.strMealThumb}" alt="${meal.strMeal}" class="meal-details-img" onerror="this.src='https://via.placeholder.com/400x300?text=Image+Not+Found'">
        <h2 class="meal-details-title">${meal.strMeal}</h2>
        <div class="meal-details-category">
            <span>${meal.strCategory || "Uncategorized"}</span>
        </div>
        
        <div class="meal-details-instructions">
            <h3>Step-by-Step Instructions</h3>
            <p id="step-text">${currentInstructions[currentStepIndex]}</p>
            
            <div class="step-controls">
                <button id="prev-step" onclick="changeStep(-1)" disabled><i class="fas fa-chevron-left"></i> Previous</button>
                <span id="step-indicator">Step 1 of ${currentInstructions.length}</span>
                <button id="next-step" onclick="changeStep(1)">Next <i class="fas fa-chevron-right"></i></button>
            </div>
        </div>

        <div class="meal-details-ingredients">
            <h3>Ingredients</h3>
            <ul class="ingredients-list">
            ${ingredients.map(item => `
                <li><i class="fas fa-check-circle"></i> ${item.measure} ${item.ingredient}</li>
            `).join("")}
            </ul>
        </div>
        ${meal.strYoutube ? `
            <a href="${meal.strYoutube}" target="_blank" class="youtube-link">
                <i class="fab fa-youtube"></i> Watch Video
            </a>
        ` : ""}
    `;
    
    // Ensure button states are correct on load if there's only 1 step
    updateStepUI();
    
    mealDetails.classList.remove("hidden");
    mealDetails.scrollIntoView({ behavior: "smooth" });
}

// Step-by-Step Navigation Logic
window.changeStep = function(direction) {
    currentStepIndex += direction;
    updateStepUI();
}

function updateStepUI() {
    const stepText = document.getElementById("step-text");
    const stepIndicator = document.getElementById("step-indicator");
    const prevBtn = document.getElementById("prev-step");
    const nextBtn = document.getElementById("next-step");

    if(!stepText) return;

    stepText.textContent = currentInstructions[currentStepIndex];
    stepIndicator.textContent = `Step ${currentStepIndex + 1} of ${currentInstructions.length}`;

    prevBtn.disabled = currentStepIndex === 0;
    nextBtn.disabled = currentStepIndex === currentInstructions.length - 1;
}