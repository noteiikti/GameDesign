class GameManager {
    constructor(player, enemies, deckManager, ui) {
        this.player = player;
        this.enemies = enemies;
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
        
        this.deckManager.drawCards(5, () => {
            this.ui.log("🔄 Колода порожня! Відбій перетасовано.");
        }); 
        
        this.enemies.forEach(enemy => {
            if (!enemy.isDead()) enemy.generateIntent();
        });
        
        this.updateUI(true); 
    }

    playCard(cardIndex, targetEnemyIndex = null) {
        if (!this.isPlayerTurn) return;
        if (targetEnemyIndex === -2) {
            this.updateUI(false); 
            return;
        }

        const card = this.deckManager.hand[cardIndex];
        
        if (!this.player.canPlayCard(card.cost)) {
            this.ui.log(`Недостатньо енергії для "${card.name}"!`);
            this.updateUI(false);
            return;
        }

        let target = null;
        if (card.needsTarget) {
            if (targetEnemyIndex === null || targetEnemyIndex < 0 || this.enemies[targetEnemyIndex].isDead()) {
                this.ui.log(`Карта "${card.name}" потребує цілі! Виберіть ворога.`);
                this.updateUI(false);
                return;
            }
            target = this.enemies[targetEnemyIndex];
        }

        // Застосування логіки карти
        const result = this.deckManager.playCardFromHand(cardIndex, this.player, target);
        this.ui.log(result.message); 

        // ВИКЛИК ВІЗУАЛЬНИХ АНІМАЦІЙ
        if (card.type === 'attack') {
            this.ui.playEntityAnimation(targetEnemyIndex, 'damage');
        } else if (card.type === 'skill') {
            this.ui.playEntityAnimation('player', 'buff');
        }

        this.ui.updateStats(this.player, this.enemies, this.deckManager); 

        this.ui.animateDiscard([cardIndex], () => {
            this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i, t) => this.playCard(i, t), false);
            this.checkGameOver();
        });
    }

    endPlayerTurn() {
        if (!this.isPlayerTurn) return;
        this.isPlayerTurn = false;
        this.ui.log("Гравець завершує хід...");
        
        const allIndices = this.deckManager.hand.map((_, i) => i);
        this.deckManager.discardHand(); 
        this.ui.updateStats(this.player, this.enemies, this.deckManager); 

        this.ui.animateDiscard(allIndices, () => {
            this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i, t) => this.playCard(i, t), false);
            setTimeout(() => this.startEnemyTurn(), 300); 
        });
    }

    async startEnemyTurn() {
        this.ui.log(`\n--- ХІД ${this.turn}: ВОРОГИ ---`);
        
        for (let enemy of this.enemies) {
            if (!enemy.isDead()) {
                enemy.startTurn();
                
                // Якщо ворог б'є — трусимо гравця
                if (enemy.intent && enemy.intent.type === 'attack') {
                    this.ui.playEntityAnimation('player', 'damage');
                } else if (enemy.intent && enemy.intent.type === 'defend') {
                    this.ui.playEntityAnimation(this.enemies.indexOf(enemy), 'buff');
                }

                enemy.executeIntent(this.player, this.ui);
                this.updateUI(false);
                
                await new Promise(r => setTimeout(r, 600)); // Затримка між ходами різних ворогів
            }
        }

        if (!this.checkGameOver()) {
            this.turn++;
            setTimeout(() => this.startPlayerTurn(), 500); 
        }
    }

    checkGameOver() {
        const allEnemiesDead = this.enemies.every(e => e.isDead());
        
        if (allEnemiesDead) {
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
        this.ui.updateStats(this.player, this.enemies, this.deckManager);
        this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i, t) => this.playCard(i, t), animateDraw);
    }
}