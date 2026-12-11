class GameManager {
    constructor(player, enemies, deckManager, ui) {
        this.player = player;
        this.enemies = enemies;
        this.deckManager = deckManager;
        this.ui = ui; 
        this.turn = 1;
        this.isPlayerTurn = false;

        // Śledzenie przebiegu walki i stylu gracza dla dynamicznego drzewa SI
        this.battleTracker = {
            attacksPlayed: 0,
            skillsPlayed: 0,
            attacksThisTurn: 0,
            recentHeavyHit: false
        };
    }

    startGame() {
        this.ui.log("=== BITWA ROZPOCZĘTA ===");
        this.ui.updateAITreeBadge(this.enemies);
        this.startPlayerTurn();
    }

    startPlayerTurn() {
        this.isPlayerTurn = true;
        this.battleTracker.attacksThisTurn = 0;
        this.ui.log(`\n--- TURA ${this.turn}: GRACZ ---`);
        this.player.startTurn();
        
        this.deckManager.drawCards(5, () => {
            this.ui.log("🔄 Talia jest pusta! Karty odrzucone zostały przetasowane.");
        }); 
        
        this.enemies.forEach(enemy => {
            if (!enemy.isDead()) {
                enemy.generateIntent(this.player, this.enemies, this.battleTracker);
            }
        });

        // Po wygenerowaniu zamiarów resetujemy flagę pojedynczego ciężkiego ciosu z poprzedniej tury
        this.battleTracker.recentHeavyHit = false;
        
        this.updateUI(true);
        this.ui.refreshAITreeModalIfOpen(this.enemies);
    }

    /**
     * Powiadamia wskazanych wrogów o zdarzeniu na polu walki i loguje ewentualną przebudowę drzewa SI.
     * @param {Enemy[]} targetEnemies - Lista wrogów odbierających zdarzenie.
     * @param {string} eventType - Typ zdarzenia.
     * @param {Object} [details] - Dodatkowe parametry zdarzenia.
     * @param {Object} [options] - Opcje reakcji (np. natychmiastowa zmiana zamiaru w furii).
     */
    triggerAIEvent(targetEnemies, eventType, details = {}, options = {}) {
        let anyRebuilt = false;

        targetEnemies.forEach(enemy => {
            if (!enemy || enemy.isDead()) return;
            const res = enemy.notifyBattleEvent(eventType, details);
            if (res.rebuilt) {
                anyRebuilt = true;
                const rootLabel = (typeof AI_ATTRIBUTE_LABELS !== 'undefined' && AI_ATTRIBUTE_LABELS[res.rootAttr])
                    ? AI_ATTRIBUTE_LABELS[res.rootAttr]
                    : res.rootAttr;
                this.ui.log(`🧠 [SI] ${enemy.name} przebudowuje drzewo! (${res.reason} | Korzeń: ${rootLabel}, E=${res.rootEntropy.toFixed(3)})`);

                if (options.recalculateDefensiveIntent && enemy.intent && enemy.intent.type === 'defend') {
                    enemy.generateIntent(this.player, this.enemies, this.battleTracker);
                    this.ui.log(`⚡ [SI] ${enemy.name} zmienia zamiar na: ${enemy.intent.text}!`);
                }
            }
        });

        if (anyRebuilt) {
            this.ui.notifyAITreeRebuilt(this.enemies);
        }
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

        const prevTargetHp = target ? target.currentHp : 0;

        // Zastosowanie logiki karty
        const result = this.deckManager.playCardFromHand(cardIndex, this.player, target);
        this.ui.log(result.message); 

        // Rejestracja zdarzeń i dynamiczna przebudowa drzewa decyzyjnego SI
        if (card.type === 'attack') {
            this.battleTracker.attacksPlayed++;
            this.battleTracker.attacksThisTurn++;
            this.ui.playEntityAnimation(targetEnemyIndex, 'damage');

            if (target) {
                const dealtHpDamage = prevTargetHp - target.currentHp;

                if (target.isDead()) {
                    const survivors = this.enemies.filter(e => !e.isDead());
                    this.triggerAIEvent(
                        survivors,
                        'smierc_sojusznika',
                        { allyName: target.name },
                        { recalculateDefensiveIntent: true }
                    );
                } else {
                    if (dealtHpDamage >= 10) {
                        this.battleTracker.recentHeavyHit = true;
                        this.triggerAIEvent([target], 'ciezki_cios', { damage: dealtHpDamage });
                    }
                    if ((target.currentHp / target.maxHp) < 0.4) {
                        this.triggerAIEvent([target], 'krytyczne_hp_wroga');
                    }
                }
            }

            if (this.battleTracker.attacksThisTurn >= 3) {
                this.triggerAIEvent(this.enemies, 'seria_atakow');
            }
        } else if (card.type === 'skill') {
            this.battleTracker.skillsPlayed++;
            this.ui.playEntityAnimation('player', 'buff');

            if (card.id && card.id.startsWith('heal')) {
                this.triggerAIEvent(this.enemies, 'leczenie_gracza');
            }
            if (this.player.block >= 10) {
                this.triggerAIEvent(this.enemies, 'wysoki_pancerz_gracza', { block: this.player.block });
            }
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

                const actionReport = enemy.executeIntent(this.player, this.ui);

                // Analiza skutków ruchu wroga — uczenie się i przebudowa drzewa
                if (actionReport && actionReport.type === 'attack') {
                    if (actionReport.blocked >= 5 && actionReport.blocked >= actionReport.hpDamage) {
                        this.triggerAIEvent([enemy], 'zablokowany_atak', { blocked: actionReport.blocked });
                    }
                    if (!this.player.isDead() && this.player.currentHp <= 20) {
                        this.triggerAIEvent(this.enemies, 'oslabienie_gracza');
                    }
                }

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
