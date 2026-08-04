export const CONFIG = Object.freeze({
  BASE_URL: "https://www.themealdb.com/api/json/v1/1/",
  ENDPOINTS: {
    SEARCH: "search.php?s=",
    LOOKUP: "lookup.php?i=",
    RANDOM: "random.php",
    CATEGORIES: "categories.php",
    AREAS: "list.php?a=list",
    FILTER_CATEGORY: "filter.php?c=",
    FILTER_AREA: "filter.php?a="
  },
  DEBOUNCE_DELAY: 300,
  FALLBACK_IMAGE: "https://via.placeholder.com/400x300?text=Image+Not+Found"
});