/**
 * Головний контролер ігрового процесу.
 */
class GameManager {
    constructor(player, enemy, deckManager, ui) {
        this.player = player;
        this.enemy = enemy;
        this.deckManager = deckManager;
        this.ui = ui; 
        this.turn = 1;
        this.isPlayerTurn = false;
    }

    startGame() {
        this.ui.log("=== БИТВА ПОЧАЛАСЯ ===");
        this.startPlayerTurn();
    }

    startPlayerTurn() {
        this.isPlayerTurn = true;
        this.ui.log(`\n--- ХІД ${this.turn}: ГРАВЕЦЬ ---`);
        this.player.startTurn();
        
        this.deckManager.drawCards(5 , () => {
            this.ui.log("🔄 Колода порожня! Відбій перетасовано.");
        }); 
        
        this.enemy.generateIntent();
        this.updateUI(true); 
    }

    playCard(index) {
        if (!this.isPlayerTurn) return;

        const card = this.deckManager.hand[index];
        
        // Перевіряємо енергію ДО виконання будь-якої логіки чи анімацій
        if (!this.player.canPlayCard(card.cost)) {
            this.ui.log(`Недостатньо енергії для "${card.name}"!`);
            return;
        }

        // Застосовуємо логіку (шкода, броня) і прибираємо карту з масиву
        const result = this.deckManager.playCardFromHand(index, this.player, this.enemy);
        this.ui.log(result.message); 
        
        // Одразу оновлюємо HP, броню та лічильники колод на екрані
        this.ui.updateStats(this.player, this.enemy, this.deckManager); 

        // Запускаємо анімацію візуальної карти, і ТІЛЬКИ ПОТІМ стираємо її з екрана
        this.ui.animateDiscard([index], () => {
            this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i) => this.playCard(i), false);
            this.checkGameOver();
        });
    }

    endPlayerTurn() {
        if (!this.isPlayerTurn) return;
        this.isPlayerTurn = false;
        this.ui.log("Гравець завершує хід...");
        
        // Запам'ятовуємо індекси всіх карт, які зараз в руці, для анімації
        const allIndices = this.deckManager.hand.map((_, i) => i);
        
        // Логічно скидаємо карти у відбій і оновлюємо цифри
        this.deckManager.discardHand(); 
        this.ui.updateStats(this.player, this.enemy, this.deckManager); 

        // Анімуємо скидання всієї руки "віялом"
        this.ui.animateDiscard(allIndices, () => {
            this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i) => this.playCard(i), false);
            setTimeout(() => this.startEnemyTurn(), 300); // Ворог ходить одразу після того, як карти зникли
        });
    }

    startEnemyTurn() {
        this.ui.log(`\n--- ХІД ${this.turn}: ВОРОГ ---`);
        this.enemy.startTurn();
        
        if (!this.enemy.isDead()) {
            this.enemy.executeIntent(this.player, this.ui);
        }

        this.updateUI(false);
        const isGameOver = this.checkGameOver();

        if (!isGameOver) {
            this.turn++;
            setTimeout(() => this.startPlayerTurn(), 1000); 
        }
    }

    checkGameOver() {
        if (this.enemy.isDead()) {
            this.isPlayerTurn = false;
            this.ui.showGameOver("🏆 ПЕРЕМОГА!");
            return true;
        } else if (this.player.isDead()) {
            this.isPlayerTurn = false;
            this.ui.showGameOver("💀 ПОРАЗКА...");
            return true;
        }
        return false;
    }

    updateUI(animateDraw = false) {
        this.ui.updateStats(this.player, this.enemy, this.deckManager);
        this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (index) => this.playCard(index), animateDraw);
    }
}