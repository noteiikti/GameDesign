class DeckManager {
    constructor() {
        this.deck = [];
        this.drawPile = [];
        this.discardPile = [];
        this.hand = [];
    }

    initializeDeck(startingCards) {
        this.deck = [...startingCards];
        this.drawPile = [...this.deck];
        this.shuffle(this.drawPile);
        this.discardPile = [];
        this.hand = [];
    }

    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    /**
     * @param {number} amount - Кількість карт.
     * @param {Function} onShuffleCallback - Функція, що викликається при перетасовуванні.
     */
    drawCards(amount, onShuffleCallback = null) {
        for (let i = 0; i < amount; i++) {
            // Якщо колода порожня — тасуємо відбій
            if (this.drawPile.length === 0) {
                if (this.discardPile.length === 0) break; // Більше немає карт взагалі
                
                if (onShuffleCallback) onShuffleCallback(); // Сповіщаємо UI!
                
                this.drawPile = [...this.discardPile];
                this.discardPile = [];
                this.shuffle(this.drawPile);
            }
            this.hand.push(this.drawPile.pop());
        }
        
        // АВТОМАТИЧНЕ СОРТУВАННЯ ПІСЛЯ ДОБОРУ
        this.sortHand();
    }

    sortHand() {
        const typeWeight = { 'attack': 1, 'skill': 2, 'power': 3 };
        this.hand.sort((a, b) => {
            if (typeWeight[a.type] !== typeWeight[b.type]) return typeWeight[a.type] - typeWeight[b.type];
            if (a.cost !== b.cost) return a.cost - b.cost;
            return a.name.localeCompare(b.name);
        });
    }

    discardHand() {
        this.discardPile.push(...this.hand);
        this.hand = [];
    }

    playCardFromHand(index, caster, target) {
        const card = this.hand[index];
        if (!card) return { success: false, message: "Карту не знайдено." };

        const result = card.play(caster, target);
        
        if (result.success) {
            this.hand.splice(index, 1); 
            this.discardPile.push(card);
        }
        return result; 
    }
}