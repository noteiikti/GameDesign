/**
 * Biblioteka wszystkich dostępnych kart w grze.
 * Każdy klucz zwraca funkcję tworzącą nową, niezależną instancję karty.
 */
const CardLibrary = {
    "strike": () => new Card("strike", "Cios mieczem", "attack", 1, 6, "Zadaje 6 obrażeń.", true),
    "heavy_strike": () => new Card("heavy", "Ciężki zamach", "attack", 2, 14, "Zadaje 14 obrażeń.", true),
    "quick_strike": () => new Card("quick", "Szybki wypad", "attack", 0, 4, "Zadaje 4 obrażenia. Za darmo.", true),
    "defend": () => new Card("defend", "Uniesienie tarczy", "skill", 1, 5, "Daje 5 pancerza.", false),
    "iron_will": () => new Card("iron", "Żelazna wola", "skill", 2, 12, "Daje 12 pancerza.", false),
    "heal": () => new Card("heal", "Waleriana", "skill", 2, 0, "Przywraca 10 HP.", false, (caster) => {
        const healAmount = 10;
        caster.currentHp = Math.min(caster.currentHp + healAmount, caster.maxHp);
        return `Leczenie o ${healAmount} HP.`;
    })
};

/**
 * Generuje tablicę kart na podstawie przekazanej konfiguracji.
 * @param {Object} config - Obiekt w formacie { "klucz_karty": ilość }
 * @returns {Card[]} Gotowa tablica do talii
 */
function generateDeck(config) {
    const deck = [];
    let globalId = 1; // Unikalny identyfikator dla każdej karty w talii
    
    for (const [cardKey, count] of Object.entries(config)) {
        if (!CardLibrary[cardKey]) {
            console.error(`Nie znaleziono karty "${cardKey}" w CardLibrary!`);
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