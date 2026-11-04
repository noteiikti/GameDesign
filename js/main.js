const hero = new Player("Кіт-Лицар", 50, 4);

const enemies = [
    new Enemy("Пекельний Пилосос", 50),
    new Enemy("Проклятий Віник", 35)
];

// Конфігурація стартової колоди гравця
const deckConfig = {
    "strike": 5,        // 5 звичайних атак
    "defend": 5,        // 5 звичайних блоків
    "heavy_strike": 2,  // 2 важкі атаки
    "quick_strike": 1,  // 1 швидкі атаки
    "iron_will": 1,      // 1 залізна воля
    "heal": 1           // 1 карта лікування
};

// Збираємо колоду за допомогою нашого нового генератора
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
    ui.renderPileModal('Залишок у колоді', deckManager.drawPile);
});
document.getElementById('discard-pile').addEventListener('click', () => {
    ui.renderPileModal('Відбій', deckManager.discardPile);
});

game.startGame();