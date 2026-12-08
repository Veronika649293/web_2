// Варіант 3. Покемони PokéAPI (два запити)
// Запит 1 (список): https://pokeapi.co/api/v2/pokemon?limit=100
// Запит 2 (деталі для перших 5 збігів): https://pokeapi.co/api/v2/pokemon/{name}

const LIST_URL = "https://pokeapi.co/api/v2/pokemon?limit=100";
const DETAIL_BASE_URL = "https://pokeapi.co/api/v2/pokemon/";
const STORAGE_KEY = "pokeapi_favorites_v3";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("q");
const searchBtn = document.getElementById("search-btn");
const statusEl = document.getElementById("status");
const retryBtn = document.getElementById("retry-btn");
const resultsContainer = document.getElementById("results");
const savedContainer = document.getElementById("saved");
const savedCountEl = document.getElementById("saved-count");

let lastQuery = "";
let favorites = loadFavorites();

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(String(response.status));
  }
  return response.json();
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
}

function addToFavorites(pokemon) {
  const exists = favorites.some((item) => item.name === pokemon.name);
  if (exists) return;

  favorites.push(pokemon);
  saveFavorites();
  renderFavorites();
}

function removeFromFavorites(pokemonName) {
  favorites = favorites.filter((item) => item.name !== pokemonName);
  saveFavorites();
  renderFavorites();
}

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = type;
  retryBtn.hidden = type !== "error";
}

function createPokemonCard(pokemon, isSavedCard) {
  const card = document.createElement("article");
  card.className = "card";

  const img = document.createElement("img");
  img.className = "card-img";
  img.alt = pokemon.name;
  if (pokemon.sprite) {
    img.src = pokemon.sprite;
  }

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = pokemon.name;

  const typesBox = document.createElement("div");
  typesBox.className = "card-types";
  pokemon.types.forEach((typeName) => {
    const badge = document.createElement("span");
    badge.className = "type-badge";
    badge.textContent = typeName;
    typesBox.appendChild(badge);
  });

  const statsBox = document.createElement("div");
  statsBox.className = "card-stats";

  const heightBlock = document.createElement("div");
  const heightVal = document.createElement("strong");
  heightVal.textContent = `${pokemon.heightMeters} м`;
  const heightLabel = document.createElement("span");
  heightLabel.className = "stat-label";
  heightLabel.textContent = "Зріст";
  heightBlock.append(heightVal, heightLabel);

  const weightBlock = document.createElement("div");
  const weightVal = document.createElement("strong");
  weightVal.textContent = `${pokemon.weightKg} кг`;
  const weightLabel = document.createElement("span");
  weightLabel.className = "stat-label";
  weightLabel.textContent = "Вага";
  weightBlock.append(weightVal, weightLabel);

  statsBox.append(heightBlock, weightBlock);

  const actionBtn = document.createElement("button");
  actionBtn.type = "button";
  actionBtn.className = isSavedCard ? "card-btn btn-remove" : "card-btn btn-save";
  actionBtn.textContent = isSavedCard ? "Прибрати" : "В улюблене";

  actionBtn.addEventListener("click", () => {
    if (isSavedCard) {
      removeFromFavorites(pokemon.name);
    } else {
      addToFavorites(pokemon);
    }
  });

  card.append(img, title, typesBox, statsBox, actionBtn);
  return card;
}

function renderResults(pokemons) {
  resultsContainer.innerHTML = "";
  pokemons.forEach((pokemon) => {
    resultsContainer.appendChild(createPokemonCard(pokemon, false));
  });
}

function renderFavorites() {
  savedContainer.innerHTML = "";
  savedCountEl.textContent = String(favorites.length);

  if (favorites.length === 0) {
    const emptyMsg = document.createElement("p");
    emptyMsg.className = "empty-placeholder";
    emptyMsg.textContent = "Список улюбленого поки що порожній.";
    savedContainer.appendChild(emptyMsg);
    return;
  }

  favorites.forEach((pokemon) => {
    savedContainer.appendChild(createPokemonCard(pokemon, true));
  });
}

async function handleSearch(query) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return;

  lastQuery = normalizedQuery;
  searchBtn.disabled = true;
  resultsContainer.innerHTML = "";
  setStatus("Шукаю…", "loading");

  try {
    // 1. перший запит
    const listData = await load(LIST_URL);

    // перші 5
    const matched = (listData.results || [])
      .filter((item) => item.name.toLowerCase().includes(normalizedQuery))
      .slice(0, 5);

    if (matched.length === 0) {
      setStatus("Нічого не знайдено", "empty");
      return;
    }

    // 2. другий запит
    const detailPromises = matched.map((item) =>
      load(`${DETAIL_BASE_URL}${encodeURIComponent(item.name)}`)
    );
    const detailsList = await Promise.all(detailPromises);

    const formattedPokemons = detailsList.map((data) => ({
      name: data.name,
      sprite: data.sprites?.front_default || "",
      types: Array.isArray(data.types)
        ? data.types.map((t) => t.type.name)
        : [],
      // зріст 
      heightMeters: (data.height / 10).toFixed(1),
      // вага 
      weightKg: (data.weight / 10).toFixed(1)
    }));

    setStatus("");
    renderResults(formattedPokemons);
  } catch (error) {
    setStatus("Не вдалося завантажити", "error");
  } finally {
    searchBtn.disabled = false;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSearch(searchInput.value);
});

retryBtn.addEventListener("click", () => {
  if (lastQuery) {
    handleSearch(lastQuery);
  }
});

renderFavorites();