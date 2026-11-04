/**
 * Бібліотека усіх доступних карт у грі.
 * Кожен ключ повертає функцію, яка створює новий незалежний екземпляр карти.
 */
const CardLibrary = {
    "strike": () => new Card("strike", "Удар мечем", "attack", 1, 6, "Завдає 6 шкоди.", true),
    "heavy_strike": () => new Card("heavy", "Важкий розмах", "attack", 2, 14, "Завдає 14 шкоди.", true),
    "quick_strike": () => new Card("quick", "Швидкий випад", "attack", 0, 4, "Завдає 4 шкоди. Безкоштовно.", true),
    "defend": () => new Card("defend", "Підняти щит", "skill", 1, 5, "Дає 5 броні.", false),
    "iron_will": () => new Card("iron", "Залізна воля", "skill", 2, 12, "Дає 12 броні.", false),
    "heal": () => new Card("heal", "Валеріанка", "skill", 2, 0, "Відновлює 10 HP.", false, (caster) => {
        const healAmount = 10;
        caster.currentHp = Math.min(caster.currentHp + healAmount, caster.maxHp);
        return `Лікування на ${healAmount} HP.`;
    })
};

/**
 * Генерує масив карт на основі переданої конфігурації.
 * @param {Object} config - Об'єкт у форматі { "ключ_карти": кількість }
 * @returns {Card[]} Готовий масив для колоди
 */
function generateDeck(config) {
    const deck = [];
    let globalId = 1; // Унікальний ідентифікатор для кожної карти в колоді
    
    for (const [cardKey, count] of Object.entries(config)) {
        if (!CardLibrary[cardKey]) {
            console.error(`Карту "${cardKey}" не знайдено в CardLibrary!`);
            continue;
        }
        
        for (let i = 0; i < count; i++) {
            const newCard = CardLibrary[cardKey]();
            newCard.id = `${cardKey}_${globalId++}`; 
            deck.push(newCard);
        }
    }
    
    return deck;
}