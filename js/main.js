const hero = new Player("Кіт-Лицар", 50, 4);
const boss = new Enemy("Пекельний Пилосос", 100);

const startingCards = [
    new Card("c1", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди."),
    new Card("c2", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди."),
    new Card("c3", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди."),
    new Card("c4", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди."),
    new Card("c5", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди."),
    new Card("c6", "Підняти щит", "skill", 1, 5, "Дає 5 броні."),
    new Card("c7", "Підняти щит", "skill", 1, 5, "Дає 5 броні."),    
    new Card("c8", "Підняти щит", "skill", 1, 5, "Дає 5 броні."),
    new Card("c9", "Підняти щит", "skill", 1, 5, "Дає 5 броні."),
    new Card("c10", "Підняти щит", "skill", 1, 5, "Дає 5 броні."),
    new Card("c11", "Важкий розмах", "attack", 2, 14, "Завдає 14 шкоди."),
    new Card("c12", "Швидкий випад", "attack", 0, 4, "Завдає 4 шкоди. Безкоштовно."),
    new Card("c13", "Залізна воля", "skill", 2, 12, "Дає 12 броні."),
    new Card("c14", "Валеріанка", "skill", 2, 0, "Відновлює 10 HP.", (caster) => {
        const healAmount = 10;
        caster.currentHp += healAmount;
        if (caster.currentHp > caster.maxHp) caster.currentHp = caster.maxHp;
        return `Лікування на ${healAmount} HP.`;
    })
];

const deckManager = new DeckManager();
deckManager.initializeDeck(startingCards);

const ui = new UIManager(); 
const game = new GameManager(hero, boss, deckManager, ui);

// --- ПРИВ'ЯЗКА КНОПОК ---

document.getElementById('end-turn-btn').addEventListener('click', () => {
    game.endPlayerTurn();
});

document.getElementById('restart-btn').addEventListener('click', () => {
    location.reload(); 
});

// Кліки по колодах для перегляду
document.getElementById('draw-pile').addEventListener('click', () => {
    ui.renderPileModal('Залишок у колоді', deckManager.drawPile);
});

document.getElementById('discard-pile').addEventListener('click', () => {
    ui.renderPileModal('Відбій', deckManager.discardPile);
});

game.startGame();