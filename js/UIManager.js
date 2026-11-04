class UIManager {
    constructor() {
        this.playerContainer = document.getElementById('player-container');
        this.battlefield = document.getElementById('battlefield');
        
        this.playerHpEl = document.getElementById('player-hp');
        this.playerHpFill = document.getElementById('player-hp-fill');
        this.playerBlockEl = document.getElementById('player-block');
        this.playerBlockContainer = document.getElementById('player-block-container');
        this.playerEnergyEl = document.getElementById('player-energy');
        
        this.enemiesContainer = document.getElementById('enemies-container');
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

        // Стан для клік-механіки
        this.selectedCardIndex = null;
        this.selectedCardNeedsTarget = false;
        this.playCardCallback = null;

        // Клік по гравцю (для застосування бафів/броні)
        this.playerContainer.addEventListener('click', () => {
            if (this.selectedCardIndex !== null && !this.selectedCardNeedsTarget) {
                this.triggerPlayCard(this.selectedCardIndex, null);
            }
        });

        // Клік по фону для скидання виділення
        this.battlefield.addEventListener('click', (e) => {
            if (e.target === this.battlefield) {
                this.deselectCard();
            }
        });

        document.getElementById('toggle-log-btn').addEventListener('click', () => {
            this.logPanel.classList.toggle('hidden');
        });
        document.getElementById('close-pile-btn').addEventListener('click', () => {
            this.pileModal.classList.add('hidden');
        });
    }

    triggerPlayCard(cardIndex, targetIndex) {
        const cb = this.playCardCallback;
        this.deselectCard(); // Знімаємо виділення після гри
        if (cb) cb(cardIndex, targetIndex);
    }

    deselectCard() {
        this.selectedCardIndex = null;
        document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
        document.querySelectorAll('.entity-container').forEach(e => e.classList.remove('targetable'));
    }

    selectCard(index, needsTarget) {
        this.deselectCard(); // Скидаємо попередній вибір
        this.selectedCardIndex = index;
        this.selectedCardNeedsTarget = needsTarget;
        
        // Підсвічуємо саму карту
        this.handContainer.children[index].classList.add('selected');

        // Підсвічуємо доступні цілі
        if (needsTarget) {
            document.querySelectorAll('.enemy-box').forEach(e => e.classList.add('targetable'));
        } else {
            this.playerContainer.classList.add('targetable');
        }
    }

    updateStats(player, enemies, deckManager) {
        this.playerHpEl.innerText = `${player.currentHp}/${player.maxHp}`;
        this.playerHpFill.style.width = `${(player.currentHp / player.maxHp) * 100}%`;
        this.playerEnergyEl.innerText = `${player.currentEnergy}/${player.maxEnergy}`;
        
        if (player.block > 0) {
            this.playerBlockContainer.style.display = 'block';
            this.playerBlockEl.innerText = player.block;
        } else {
            this.playerBlockContainer.style.display = 'none';
        }

        this.renderEnemies(enemies);

        this.drawCountEl.innerText = deckManager.drawPile.length;
        this.discardCountEl.innerText = deckManager.discardPile.length;
    }

    renderEnemies(enemies) {
        this.enemiesContainer.innerHTML = '';
        enemies.forEach((enemy, index) => {
            if (enemy.isDead()) return; 

            const box = document.createElement('div');
            box.className = 'entity-container enemy-box';
            box.dataset.index = index; 

            // Клік по ворогу для застосування карти атаки
            box.onclick = () => {
                if (this.selectedCardIndex !== null && this.selectedCardNeedsTarget) {
                    this.triggerPlayCard(this.selectedCardIndex, index);
                }
            };

            let intentHtml = enemy.intent ? `<div class="intent-indicator">${enemy.intent.text}</div>` : '';
            let blockHtml = enemy.block > 0 ? `<div class="block-indicator"><span>${enemy.block}</span>🛡️</div>` : '';

            box.innerHTML = `
                ${intentHtml}
                <div class="entity-sprite">👿</div>
                ${blockHtml}
                <div class="hp-bar-container">
                    <div class="hp-bar-fill" style="width: ${(enemy.currentHp / enemy.maxHp) * 100}%;"></div>
                    <span class="hp-text">${enemy.currentHp}/${enemy.maxHp}</span>
                </div>
                <div style="font-weight: bold; margin-top: 10px;">${enemy.name}</div>
            `;
            this.enemiesContainer.appendChild(box);
        });
        
        // Відновлюємо підсвітку цілей, якщо вороги перемалювалися, а карта все ще обрана
        if (this.selectedCardIndex !== null && this.selectedCardNeedsTarget) {
            document.querySelectorAll('.enemy-box').forEach(e => e.classList.add('targetable'));
        }
    }

    renderHand(hand, playerEnergy, playCardCallback, animateDraw = false) {
        this.handContainer.innerHTML = ''; 
        this.playCardCallback = playCardCallback;
        this.deselectCard(); // Знімаємо виділення при оновленні руки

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
            } else {
                // Об'єднана логіка: Клік та Перетягування
                cardEl.onmousedown = (e) => {
                    if (e.button !== 0) return; // Тільки ліва кнопка миші
                    
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let isDragging = false;
                    let shiftX, shiftY;

                    const onMouseMove = (event) => {
                        // Якщо миша зсунулась більше ніж на 5px — починаємо перетягування
                        if (!isDragging && (Math.abs(event.clientX - startX) > 5 || Math.abs(event.clientY - startY) > 5)) {
                            isDragging = true;
                            this.deselectCard(); // Скасовуємо вибір, якщо користувач почав тягнути
                            
                            const rect = cardEl.getBoundingClientRect();
                            shiftX = event.clientX - rect.left;
                            shiftY = event.clientY - rect.top;
                            
                            cardEl.style.position = 'fixed';
                            cardEl.style.zIndex = 1000;
                            cardEl.classList.remove('anim-draw');
                        }

                        if (isDragging) {
                            cardEl.style.left = event.clientX - shiftX + 'px';
                            cardEl.style.top = event.clientY - shiftY + 'px';
                            
                            // Логіка підсвітки при наведенні (Drag)
                            cardEl.style.visibility = 'hidden';
                            const elemBelow = document.elementFromPoint(event.clientX, event.clientY);
                            cardEl.style.visibility = 'visible';
                            
                            document.querySelectorAll('.enemy-box').forEach(el => el.classList.remove('targeted'));
                            if (elemBelow && card.needsTarget) {
                                const enemyBox = elemBelow.closest('.enemy-box');
                                if (enemyBox) enemyBox.classList.add('targeted');
                            }
                        }
                    };

                    const onMouseUp = (event) => {
                        document.removeEventListener('mousemove', onMouseMove);
                        document.removeEventListener('mouseup', onMouseUp);

                        if (isDragging) {
                            // Відпускання після перетягування
                            cardEl.style.visibility = 'hidden';
                            const elemBelow = document.elementFromPoint(event.clientX, event.clientY);
                            cardEl.style.visibility = 'visible';

                            document.querySelectorAll('.enemy-box').forEach(el => el.classList.remove('targeted'));
                            const isPlayZone = event.clientY < window.innerHeight - 200;
                            
                            let targetIndex = null;
                            if (elemBelow) {
                                const enemyBox = elemBelow.closest('.enemy-box');
                                if (enemyBox) targetIndex = parseInt(enemyBox.dataset.index);
                            }

                            if (isPlayZone) {
                                cardEl.remove(); 
                                this.triggerPlayCard(index, targetIndex);
                            } else {
                                this.triggerPlayCard(index, -2); // Скасування
                            }
                        } else {
                            // Це був просто клік!
                            if (this.selectedCardIndex === index) {
                                this.deselectCard(); // Клік по вже обраній карті знімає виділення
                            } else {
                                this.selectCard(index, card.needsTarget);
                            }
                        }
                    };

                    document.addEventListener('mousemove', onMouseMove);
                    document.addEventListener('mouseup', onMouseUp);
                };
                cardEl.ondragstart = () => false;
            }
            this.handContainer.appendChild(cardEl);
        });
    }

    /**
     * Грає анімацію на вказаній сутності (трясіння або пульсація)
     * @param {string|number} target - 'player' або індекс ворога
     * @param {string} type - 'damage' або 'buff'
     */
    playEntityAnimation(target, type) {
        let el = null;
        if (target === 'player') {
            el = this.playerContainer;
        } else if (target !== null && target >= 0) {
            const boxes = this.enemiesContainer.querySelectorAll(`.enemy-box[data-index="${target}"]`);
            if (boxes.length > 0) el = boxes[0];
        }

        if (el) {
            const animClass = type === 'damage' ? 'anim-shake' : 'anim-pulse-buff';
            
            // Скидаємо анімацію, щоб її можна було запустити повторно
            el.classList.remove('anim-shake', 'anim-pulse-buff');
            void el.offsetWidth; // Тригер перемальовки браузером
            el.classList.add(animClass);
        }
    }

    animateDiscard(indices, callback) {
        const cards = this.handContainer.querySelectorAll('.card');
        let hasAnimated = false;
        this.handContainer.style.pointerEvents = 'none';

        indices.forEach((index, i) => {
            const cardEl = cards[index];
            if (cardEl) {
                hasAnimated = true;
                cardEl.classList.remove('anim-draw'); 
                cardEl.style.animationDelay = `${i * 0.05}s`; 
                cardEl.classList.add('anim-discard');
            }
        });

        if (hasAnimated) {
            const maxDelay = (indices.length - 1) * 50;
            setTimeout(() => {
                this.handContainer.style.pointerEvents = 'auto'; 
                if (callback) callback();
            }, 300 + maxDelay);
        } else {
            this.handContainer.style.pointerEvents = 'auto';
            if (callback) callback();
        }
    }

    renderPileModal(title, cards) {
        // ... залишається без змін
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
        // ... залишається без змін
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