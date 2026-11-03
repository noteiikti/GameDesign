/**
 * Клас для оновлення HTML/CSS інтерфейсу гри.
 */
class UIManager {
    constructor() {
        this.playerHpEl = document.getElementById('player-hp');
        this.playerHpFill = document.getElementById('player-hp-fill');
        this.playerBlockEl = document.getElementById('player-block');
        this.playerBlockContainer = document.getElementById('player-block-container');
        this.playerEnergyEl = document.getElementById('player-energy');

        this.enemyHpEl = document.getElementById('enemy-hp');
        this.enemyHpFill = document.getElementById('enemy-hp-fill');
        this.enemyBlockEl = document.getElementById('enemy-block');
        this.enemyBlockContainer = document.getElementById('enemy-block-container');
        this.enemyIntentEl = document.getElementById('enemy-intent');
        
        this.drawCountEl = document.getElementById('draw-count');
        this.discardCountEl = document.getElementById('discard-count');
        
        this.handContainer = document.getElementById('hand-container');
        this.logArea = document.getElementById('battle-log');
        
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.gameOverTitle = document.getElementById('game-over-title');
        this.logPanel = document.getElementById('log-panel');

        this.pileModal = document.getElementById('pile-modal');
        this.pileTitle = document.getElementById('pile-modal-title');
        this.pileGrid = document.getElementById('pile-grid');

        document.getElementById('toggle-log-btn').addEventListener('click', () => {
            this.logPanel.classList.toggle('hidden');
        });

        document.getElementById('close-pile-btn').addEventListener('click', () => {
            this.pileModal.classList.add('hidden');
        });
    }

    updateStats(player, enemy, deckManager) {
        this.playerHpEl.innerText = `${player.currentHp}/${player.maxHp}`;
        this.playerHpFill.style.width = `${(player.currentHp / player.maxHp) * 100}%`;
        this.playerEnergyEl.innerText = `${player.currentEnergy}/${player.maxEnergy}`;
        
        if (player.block > 0) {
            this.playerBlockContainer.style.display = 'block';
            this.playerBlockEl.innerText = player.block;
        } else {
            this.playerBlockContainer.style.display = 'none';
        }

        this.enemyHpEl.innerText = `${enemy.currentHp}/${enemy.maxHp}`;
        this.enemyHpFill.style.width = `${(enemy.currentHp / enemy.maxHp) * 100}%`;
        
        if (enemy.block > 0) {
            this.enemyBlockContainer.style.display = 'block';
            this.enemyBlockEl.innerText = enemy.block;
        } else {
            this.enemyBlockContainer.style.display = 'none';
        }
        
        if (enemy.intent) {
            this.enemyIntentEl.innerText = enemy.intent.text;
            this.enemyIntentEl.style.display = 'block';
        } else {
            this.enemyIntentEl.style.display = 'none';
        }

        this.drawCountEl.innerText = deckManager.drawPile.length;
        this.discardCountEl.innerText = deckManager.discardPile.length;
    }

    renderHand(hand, playerEnergy, playCardCallback, animateDraw = false) {
        this.handContainer.innerHTML = ''; 

        hand.forEach((card, index) => {
            const cardEl = document.createElement('div');
            cardEl.className = 'card';
            cardEl.style.zIndex = index;
            
            if (animateDraw) {
                cardEl.classList.add('anim-draw');
                cardEl.style.animationDelay = `${index * 0.1}s`; 
            }
            
            cardEl.innerHTML = `
                <div class="card-cost">${card.cost}</div>
                <div class="card-title">${card.name}</div>
                <div class="card-desc">${card.description}</div>
            `;
            
            if (card.cost > playerEnergy) {
                cardEl.classList.add('disabled');
                cardEl.onclick = () => this.log(`Недостатньо енергії для "${card.name}"!`);
            } else {
                cardEl.onclick = () => playCardCallback(index);
            }
            
            this.handContainer.appendChild(cardEl);
        });
    }

    /**
     * Анімує зникнення карт у відбій.
     * @param {number[]} indices - Масив індексів карт у DOM.
     * @param {Function} callback - Функція, що викличеться після анімації.
     */
    animateDiscard(indices, callback) {
        const cards = this.handContainer.querySelectorAll('.card');
        let hasAnimated = false;

        // Блокуємо кліки по руці під час анімації, щоб індекси не збилися
        this.handContainer.style.pointerEvents = 'none';

        indices.forEach((index, i) => {
            const cardEl = cards[index];
            if (cardEl) {
                hasAnimated = true;
                cardEl.classList.remove('anim-draw'); // Прибираємо стару анімацію появи
                cardEl.style.animationDelay = `${i * 0.05}s`; // Затримка для красивого віяла
                cardEl.classList.add('anim-discard');
            }
        });

        if (hasAnimated) {
            const maxDelay = (indices.length - 1) * 50;
            // Чекаємо 300мс (час анімації) + затримка останньої карти
            setTimeout(() => {
                this.handContainer.style.pointerEvents = 'auto'; // Розблоковуємо руку
                if (callback) callback();
            }, 300 + maxDelay);
        } else {
            this.handContainer.style.pointerEvents = 'auto';
            if (callback) callback();
        }
    }

    renderPileModal(title, cards) {
        this.pileTitle.innerText = `${title} (${cards.length})`;
        this.pileGrid.innerHTML = '';
        
        cards.forEach(card => {
            const cardEl = document.createElement('div');
            cardEl.className = 'card';
            cardEl.innerHTML = `
                <div class="card-cost">${card.cost}</div>
                <div class="card-title">${card.name}</div>
                <div class="card-desc">${card.description}</div>
            `;
            this.pileGrid.appendChild(cardEl);
        });

        this.pileModal.classList.remove('hidden');
    }

    log(message) {
        const p = document.createElement('p');
        p.innerText = message;
        this.logArea.appendChild(p);
        this.logArea.scrollTop = this.logArea.scrollHeight;
    }

    showGameOver(message) {
        this.gameOverTitle.innerText = message;
        this.gameOverScreen.classList.remove('hidden');
    }
}