import { CONFIG } from "./config.js";

let activeController = null;

export async function fetchAPI(endpoint, cancelPrevious = true) {
  if (cancelPrevious && activeController) {
    activeController.abort();
  }
  
  activeController = new AbortController();

  try {
    const response = await fetch(`${CONFIG.BASE_URL}${endpoint}`, {
      signal: activeController.signal
    });
    
    if (!response.ok) {
      throw new Error("Network response failed");
    }
    
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      return null;
    }
    throw error;
  }
}

export async function getCategories() { return await fetchAPI(CONFIG.ENDPOINTS.CATEGORIES, false); }
export async function getAreas() { return await fetchAPI(CONFIG.ENDPOINTS.AREAS, false); }
export async function searchMealsAPI(term) { return await fetchAPI(`${CONFIG.ENDPOINTS.SEARCH}${encodeURIComponent(term)}`); }
export async function filterByCategoryAPI(category) { return await fetchAPI(`${CONFIG.ENDPOINTS.FILTER_CATEGORY}${encodeURIComponent(category)}`); }
export async function filterByAreaAPI(area) { return await fetchAPI(`${CONFIG.ENDPOINTS.FILTER_AREA}${encodeURIComponent(area)}`); }
export async function getRandomMealAPI() { return await fetchAPI(CONFIG.ENDPOINTS.RANDOM, false); }
export async function getMealDetailsAPI(id) { return await fetchAPI(`${CONFIG.ENDPOINTS.LOOKUP}${id}`, false); }