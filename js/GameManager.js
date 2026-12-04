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
        this.ui.log("=== BITWA ROZPOCZĘTA ===");
        this.startPlayerTurn();
    }

    startPlayerTurn() {
        this.isPlayerTurn = true;
        this.ui.log(`\n--- TURA ${this.turn}: GRACZ ---`);
        this.player.startTurn();
        
        this.deckManager.drawCards(5, () => {
            this.ui.log("🔄 Talia jest pusta! Karty odrzucone zostały przetasowane.");
        }); 
        
        this.enemies.forEach(enemy => {
            if (!enemy.isDead()) enemy.generateIntent(this.player, this.enemies);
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
            this.ui.log(`Za mało energii na "${card.name}"!`);
            this.updateUI(false);
            return;
        }

        let target = null;
        if (card.needsTarget) {
            if (targetEnemyIndex === null || targetEnemyIndex < 0 || this.enemies[targetEnemyIndex].isDead()) {
                this.ui.log(`Karta "${card.name}" wymaga celu! Wybierz wroga.`);
                this.updateUI(false);
                return;
            }
            target = this.enemies[targetEnemyIndex];
        }

        // Zastosowanie logiki karty
        const result = this.deckManager.playCardFromHand(cardIndex, this.player, target);
        this.ui.log(result.message); 

        // WYWOŁANIE ANIMACJI WIZUALNYCH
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
        this.ui.log("Gracz kończy turę...");
        
        const allIndices = this.deckManager.hand.map((_, i) => i);
        this.deckManager.discardHand(); 
        this.ui.updateStats(this.player, this.enemies, this.deckManager); 

        this.ui.animateDiscard(allIndices, () => {
            this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i, t) => this.playCard(i, t), false);
            setTimeout(() => this.startEnemyTurn(), 300); 
        });
    }

    async startEnemyTurn() {
        this.ui.log(`\n--- TURA ${this.turn}: WROGOWIE ---`);
        
        for (let enemy of this.enemies) {
            if (!enemy.isDead()) {
                enemy.startTurn();
                
                // Jeśli wróg uderza — potrząsamy graczem
                if (enemy.intent && enemy.intent.type === 'attack') {
                    this.ui.playEntityAnimation('player', 'damage');
                } else if (enemy.intent && enemy.intent.type === 'defend') {
                    this.ui.playEntityAnimation(this.enemies.indexOf(enemy), 'buff');
                }

                enemy.executeIntent(this.player, this.ui);
                this.updateUI(false);
                
                await new Promise(r => setTimeout(r, 600)); // Opóźnienie między turami różnych wrogów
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
            this.ui.showGameOver("🏆 ZWYCIĘSTWO!");
            return true;
        } else if (this.player.isDead()) {
            this.isPlayerTurn = false;
            this.ui.showGameOver("💀 PORAŻKA...");
            return true;
        }
        return false;
    }

    updateUI(animateDraw = false) {
        this.ui.updateStats(this.player, this.enemies, this.deckManager);
        this.ui.renderHand(this.deckManager.hand, this.player.currentEnergy, (i, t) => this.playCard(i, t), animateDraw);
    }
}