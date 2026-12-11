const hero = new Player("Kot-Rycerz", 50, 4);

const enemies = [
    new Enemy("Piekielny Odkurzacz", 50, "odkurzacz"),
    new Enemy("Przeklęta Miotła", 35, "miotla")
];

// Konfiguracja startowej talii gracza
const deckConfig = {
    "strike": 5,        // 5 zwykłych ataków
    "defend": 5,        // 5 zwykłych bloków
    "heavy_strike": 2,  // 2 ciężkie ataki
    "quick_strike": 1,  // 1 szybki atak
    "iron_will": 1,      // 1 żelazna wola
    "heal": 1           // 1 karta leczenia
};

// Składamy talię za pomocą naszego generatora
const startingCards = generateDeck(deckConfig);

const deckManager = new DeckManager();
deckManager.initializeDeck(startingCards);

const ui = new UIManager(); 
const game = new GameManager(hero, enemies, deckManager, ui); 

document.getElementById('end-turn-btn').addEventListener('click', () => {
    game.endPlayerTurn();
});
document.getElementById('restart-btn').addEventListener('click', () => {
    location.reload(); 
});
document.getElementById('draw-pile').addEventListener('click', () => {
    ui.openPileModal('draw', deckManager);
});
document.getElementById('discard-pile').addEventListener('click', () => {
    ui.openPileModal('discard', deckManager);
});
document.getElementById('toggle-ai-btn').addEventListener('click', () => {
    ui.openAITreeModal(enemies);
});

game.startGame();