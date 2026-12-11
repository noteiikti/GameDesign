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
        this.pileTabDraw = document.getElementById('pile-tab-draw');
        this.pileTabDiscard = document.getElementById('pile-tab-discard');
        this.activePileType = null; // 'draw' | 'discard' | null
        this.currentDeckManager = null;

        // Elementy modala dynamicznego drzewa decyzyjnego SI
        this.aiTreeModal = document.getElementById('ai-tree-modal');
        this.aiEnemyTabs = document.getElementById('ai-enemy-tabs');
        this.aiSummaryBar = document.getElementById('ai-summary-bar');
        this.aiEntropyStrip = document.getElementById('ai-entropy-strip');
        this.aiTreeDiagram = document.getElementById('ai-tree-diagram');
        this.aiRulesTableContainer = document.getElementById('ai-rules-table-container');
        this.toggleAiBtn = document.getElementById('toggle-ai-btn');
        this.aiRebuildBadge = document.getElementById('ai-rebuild-badge');
        this.selectedAiEnemyIndex = 0;

        // Stan dla mechaniki kliknięć
        this.selectedCardIndex = null;
        this.selectedCardNeedsTarget = false;
        this.playCardCallback = null;

        // Kliknięcie w gracza (aby użyć wzmocnień / pancerza)
        this.playerContainer.addEventListener('click', () => {
            if (this.selectedCardIndex !== null && !this.selectedCardNeedsTarget) {
                this.triggerPlayCard(this.selectedCardIndex, null);
            }
        });

        // Kliknięcie w tło w celu odznaczenia karty
        this.battlefield.addEventListener('click', (e) => {
            if (e.target === this.battlefield) {
                this.deselectCard();
            }
        });

        document.getElementById('toggle-log-btn').addEventListener('click', () => {
            this.logPanel.classList.toggle('hidden');
        });
        document.getElementById('close-pile-btn').addEventListener('click', () => {
            this.closePileModal();
        });
        if (this.pileModal) {
            this.pileModal.addEventListener('click', (e) => {
                if (e.target === this.pileModal) {
                    this.closePileModal();
                }
            });
        }
        if (this.pileTabDraw) {
            this.pileTabDraw.addEventListener('click', () => {
                if (this.currentDeckManager) {
                    this.openPileModal('draw', this.currentDeckManager);
                }
            });
        }
        if (this.pileTabDiscard) {
            this.pileTabDiscard.addEventListener('click', () => {
                if (this.currentDeckManager) {
                    this.openPileModal('discard', this.currentDeckManager);
                }
            });
        }
        const closeAiBtn = document.getElementById('close-ai-btn');
        if (closeAiBtn) {
            closeAiBtn.addEventListener('click', () => {
                this.aiTreeModal.classList.add('hidden');
            });
        }
        if (this.aiTreeModal) {
            this.aiTreeModal.addEventListener('click', (e) => {
                if (e.target === this.aiTreeModal) {
                    this.aiTreeModal.classList.add('hidden');
                }
            });
        }
    }

    triggerPlayCard(cardIndex, targetIndex) {
        const cb = this.playCardCallback;
        this.deselectCard(); // Zdejmujemy zaznaczenie po zagraniu
        if (cb) cb(cardIndex, targetIndex);
    }

    deselectCard() {
        this.selectedCardIndex = null;
        document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
        document.querySelectorAll('.entity-container').forEach(e => e.classList.remove('targetable'));
    }

    selectCard(index, needsTarget) {
        this.deselectCard(); // Resetujemy poprzedni wybór
        this.selectedCardIndex = index;
        this.selectedCardNeedsTarget = needsTarget;
        
        // Podświetlamy samą kartę
        this.handContainer.children[index].classList.add('selected');

        // Podświetlamy dostępne cele
        if (needsTarget) {
            document.querySelectorAll('.enemy-box').forEach(e => e.classList.add('targetable'));
        } else {
            this.playerContainer.classList.add('targetable');
        }
    }

    updateStats(player, enemies, deckManager) {
        this.currentDeckManager = deckManager;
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

        // Dynamiczna aktualizacja otwartego okna podglądu kart (talia / odrzucone)
        this.refreshPileModalIfOpen(deckManager);
    }

    renderEnemies(enemies) {
        this.enemiesContainer.innerHTML = '';
        enemies.forEach((enemy, index) => {
            if (enemy.isDead()) return; 

            const box = document.createElement('div');
            box.className = 'entity-container enemy-box';
            box.dataset.index = index; 

            // Kliknięcie we wroga w celu użycia karty ataku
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
                <div class="hp-bar-row">
                    <div class="hp-bar-container">
                        <div class="hp-bar-fill" style="width: ${(enemy.currentHp / enemy.maxHp) * 100}%;"></div>
                        <span class="hp-text">${enemy.currentHp}/${enemy.maxHp}</span>
                    </div>
                    ${blockHtml}
                </div>
                <div style="font-weight: bold; margin-top: 10px;">${enemy.name}</div>
            `;
            this.enemiesContainer.appendChild(box);
        });
        
        // Przywracamy podświetlenie celów, jeśli wrogowie zostali przerysowani, a karta nadal jest wybrana
        if (this.selectedCardIndex !== null && this.selectedCardNeedsTarget) {
            document.querySelectorAll('.enemy-box').forEach(e => e.classList.add('targetable'));
        }
    }

    renderHand(hand, playerEnergy, playCardCallback, animateDraw = false) {
        this.handContainer.innerHTML = ''; 
        this.playCardCallback = playCardCallback;
        this.deselectCard(); // Zdejmujemy zaznaczenie przy aktualizacji ręki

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
                // Połączona logika: Kliknięcie i Przeciąganie
                cardEl.onmousedown = (e) => {
                    if (e.button !== 0) return; // Tylko lewy przycisk myszy
                    
                    const startX = e.clientX;
                    const startY = e.clientY;
                    let isDragging = false;
                    let shiftX, shiftY;

                    const onMouseMove = (event) => {
                        // Jeśli mysz przesunęła się o więcej niż 5px — rozpoczynamy przeciąganie
                        if (!isDragging && (Math.abs(event.clientX - startX) > 5 || Math.abs(event.clientY - startY) > 5)) {
                            isDragging = true;
                            this.deselectCard(); // Anulujemy wybór, jeśli użytkownik zaczął przeciągać
                            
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
                            
                            // Logika podświetlania przy najechaniu (Drag)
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
                            // Puszczenie po przeciągnięciu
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
                                this.triggerPlayCard(index, -2); // Anulowanie
                            }
                        } else {
                            // To było zwykłe kliknięcie!
                            if (this.selectedCardIndex === index) {
                                this.deselectCard(); // Kliknięcie w już wybraną kartę zdejmuje zaznaczenie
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
     * Odtwarza animację na wskazanej istocie (potrząsanie lub pulsowanie)
     * @param {string|number} target - 'player' lub indeks wroga
     * @param {string} type - 'damage' lub 'buff'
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
            
            // Resetujemy animację, aby można ją było uruchomić ponownie
            el.classList.remove('anim-shake', 'anim-pulse-buff');
            void el.offsetWidth; // Wymuszenie przerysowania przez przeglądarkę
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

    /**
     * Otwiera dynamiczne okno podglądu wybranego stosu kart ('draw' lub 'discard').
     * @param {'draw'|'discard'} pileType
     * @param {DeckManager} deckManager
     */
    openPileModal(pileType, deckManager) {
        if (!deckManager) return;
        this.activePileType = pileType;
        this.currentDeckManager = deckManager;
        this.refreshPileModal(deckManager);
        this.pileModal.classList.remove('hidden');
    }

    /**
     * Zamyka okno podglądu stosów kart.
     */
    closePileModal() {
        this.activePileType = null;
        if (this.pileModal) {
            this.pileModal.classList.add('hidden');
        }
    }

    /**
     * Odświeża zawartość otwartego modala kart, gdy zawartość talii lub stosu odrzuconych ulega zmianie.
     * @param {DeckManager} [deckManager]
     */
    refreshPileModalIfOpen(deckManager = this.currentDeckManager) {
        if (!this.pileModal || this.pileModal.classList.contains('hidden')) return;
        if (!deckManager || !this.activePileType) return;
        this.refreshPileModal(deckManager);
    }

    /**
     * Przerysowuje aktualnie wybrany stos kart oraz liczniki na zakładkach.
     * @param {DeckManager} deckManager
     */
    refreshPileModal(deckManager) {
        const isDraw = this.activePileType === 'draw';
        const title = isDraw ? 'Pozostałe w talii' : 'Karty odrzucone';
        const cards = isDraw ? deckManager.drawPile : deckManager.discardPile;

        if (this.pileTabDraw) {
            this.pileTabDraw.innerText = `📚 Pozostałe w talii (${deckManager.drawPile.length})`;
            this.pileTabDraw.classList.toggle('active', isDraw);
        }
        if (this.pileTabDiscard) {
            this.pileTabDiscard.innerText = `🗑️ Karty odrzucone (${deckManager.discardPile.length})`;
            this.pileTabDiscard.classList.toggle('active', !isDraw);
        }

        this.renderPileModal(title, cards);
    }

    renderPileModal(title, cards) {
        if (!this.activePileType) {
            if (title === 'Pozostałe w talii') this.activePileType = 'draw';
            else if (title === 'Karty odrzucone') this.activePileType = 'discard';
        }
        this.pileTitle.innerText = `${title} (${cards.length})`;
        this.pileGrid.innerHTML = '';

        if (cards.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'pile-empty-msg';
            emptyMsg.innerText = 'Brak kart w tym stosie.';
            this.pileGrid.appendChild(emptyMsg);
        } else {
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
        }
        this.pileModal.classList.remove('hidden');
    }

    log(message) {
        // ... pozostaje bez zmian
        const p = document.createElement('p');
        p.innerText = message;
        this.logArea.appendChild(p);
        this.logArea.scrollTop = this.logArea.scrollHeight;
    }

    showGameOver(message) {
        this.gameOverTitle.innerText = message;
        this.gameOverScreen.classList.remove('hidden');
    }

    /**
     * Aktualizuje licznik przebudów drzewa SI na przycisku w górnym rogu ekranu.
     * @param {Enemy[]} enemies
     */
    updateAITreeBadge(enemies) {
        if (!this.aiRebuildBadge || !enemies) return;
        const totalRebuilds = enemies.reduce((sum, e) => {
            const count = (e.aiTree && typeof e.aiTree.rebuildCount === 'number') ? e.aiTree.rebuildCount : 0;
            return sum + count;
        }, 0);
        this.aiRebuildBadge.innerText = totalRebuilds;
    }

    /**
     * Animuje przycisk drzewa SI i odświeża widok modala po dynamicznej przebudowie drzewa.
     * @param {Enemy[]} enemies
     */
    notifyAITreeRebuilt(enemies) {
        this.updateAITreeBadge(enemies);
        if (this.toggleAiBtn) {
            this.toggleAiBtn.classList.remove('anim-ai-rebuild');
            void this.toggleAiBtn.offsetWidth;
            this.toggleAiBtn.classList.add('anim-ai-rebuild');
        }
        this.refreshAITreeModalIfOpen(enemies);
    }

    /**
     * Otwiera okno podglądu dynamicznego drzewa decyzyjnego SI.
     * @param {Enemy[]} enemies
     */
    openAITreeModal(enemies) {
        if (!this.aiTreeModal || !enemies || enemies.length === 0) return;
        if (enemies[this.selectedAiEnemyIndex] && enemies[this.selectedAiEnemyIndex].isDead()) {
            const aliveIdx = enemies.findIndex(e => !e.isDead());
            if (aliveIdx >= 0) this.selectedAiEnemyIndex = aliveIdx;
        }
        this.renderAITreeModal(enemies);
        this.aiTreeModal.classList.remove('hidden');
    }

    /**
     * Odświeża zawartość okna drzewa SI, jeśli jest ono aktualnie otwarte.
     * @param {Enemy[]} enemies
     */
    refreshAITreeModalIfOpen(enemies) {
        if (this.aiTreeModal && !this.aiTreeModal.classList.contains('hidden')) {
            this.renderAITreeModal(enemies);
        }
    }

    /**
     * Renderuje zakładki wrogów, wartości entropii E_t(P), graf drzewa oraz tabelę bazy reguł P.
     * @param {Enemy[]} enemies
     */
    renderAITreeModal(enemies) {
        this.aiEnemyTabs.innerHTML = '';
        enemies.forEach((enemy, idx) => {
            const btn = document.createElement('button');
            btn.className = 'ai-tab-btn' + (idx === this.selectedAiEnemyIndex ? ' active' : '') + (enemy.isDead() ? ' dead' : '');
            const rebuilds = enemy.aiTree && typeof enemy.aiTree.rebuildCount === 'number' ? enemy.aiTree.rebuildCount : 0;
            const statusText = enemy.isDead() ? '💀 Pokonany' : `${enemy.currentHp}/${enemy.maxHp} HP`;
            btn.innerText = `${enemy.name} (${statusText}) • Przebudowy: ${rebuilds}`;
            btn.onclick = () => {
                this.selectedAiEnemyIndex = idx;
                this.renderAITreeModal(enemies);
            };
            this.aiEnemyTabs.appendChild(btn);
        });

        const enemy = enemies[this.selectedAiEnemyIndex];
        if (!enemy || !enemy.aiTree || !enemy.aiTree.root) return;

        const ai = enemy.aiTree;
        const stats = ai.getTreeStats();
        const activeIds = new Set(ai.lastEvaluatedNodeIds || []);
        const currentIntentText = enemy.intent ? enemy.intent.text : 'Brak (po ruchu)';

        this.aiSummaryBar.innerHTML = `
            <div class="ai-stat-pill">Baza reguł |P|: <strong>${ai.ruleBase.length}</strong></div>
            <div class="ai-stat-pill">Przebudowy drzewa: <strong>${ai.rebuildCount}</strong></div>
            <div class="ai-stat-pill">Węzły / Liście: <strong>${stats.decisionNodes} / ${stats.leaves}</strong></div>
            <div class="ai-stat-pill">Aktualny zamiar: <strong>${currentIntentText}</strong></div>
            <div class="ai-stat-pill">Ostatnie zdarzenie: <strong>${ai.lastEventDescription}</strong></div>
        `;

        // Pasek entropii atrybutów E_t(P) w korzeniu
        const rootAttr = ai.getRootAttribute();
        this.aiEntropyStrip.innerHTML = AI_ATTRIBUTES.map(attr => {
            const val = typeof ai.rootEntropies[attr] === 'number' ? ai.rootEntropies[attr].toFixed(3) : '-';
            const isMin = attr === rootAttr;
            const label = AI_ATTRIBUTE_LABELS[attr] || attr;
            const currentVal = ai.lastDiscreteState ? (AI_VALUE_LABELS[ai.lastDiscreteState[attr]] || ai.lastDiscreteState[attr]) : '-';
            return `
                <div class="ai-entropy-card ${isMin ? 'min-entropy' : ''}">
                    <div><strong>${label}</strong> ${isMin ? '⭐ (Korzeń)' : ''}</div>
                    <div class="entropy-val">E(P) = ${val}</div>
                    <div style="font-size:11px; color:#aaa; margin-top:3px;">Stan w walce: ${currentVal}</div>
                </div>
            `;
        }).join('');

        // Wizualny schemat drzewa decyzyjnego
        this.aiTreeDiagram.innerHTML = this.buildTreeDiagramHtml(ai.root, null, activeIds);

        // Tabela bazy reguł P
        const rowsHtml = ai.ruleBase.map(rule => {
            const rowClass = rule.nowa ? 'rule-new' : (rule.zmodyfikowana ? 'rule-modified' : '');
            const badge = rule.nowa
                ? '<span class="rule-badge new">NOWA</span>'
                : (rule.zmodyfikowana ? '<span class="rule-badge mod">ZMIANA</span>' : '');
            return `
                <tr class="${rowClass}">
                    <td>${rule.nr}.</td>
                    <td>${AI_VALUE_LABELS[rule.zagrozenieGracza] || rule.zagrozenieGracza}</td>
                    <td>${AI_VALUE_LABELS[rule.stanZdrowiaWroga] || rule.stanZdrowiaWroga}</td>
                    <td>${AI_VALUE_LABELS[rule.poprzedniaAkcja] || rule.poprzedniaAkcja}</td>
                    <td>${AI_VALUE_LABELS[rule.stylGracza] || rule.stylGracza}</td>
                    <td><strong>${AI_CATEGORY_LABELS[rule.kategoria] || rule.kategoria}</strong></td>
                    <td>${badge}${rule.zrodlo || 'Bazowa'}</td>
                </tr>
            `;
        }).join('');

        this.aiRulesTableContainer.innerHTML = `
            <table class="ai-rules-table">
                <thead>
                    <tr>
                        <th>Nr</th>
                        <th>${AI_ATTRIBUTE_LABELS.zagrozenieGracza}</th>
                        <th>${AI_ATTRIBUTE_LABELS.stanZdrowiaWroga}</th>
                        <th>${AI_ATTRIBUTE_LABELS.poprzedniaAkcja}</th>
                        <th>${AI_ATTRIBUTE_LABELS.stylGracza}</th>
                        <th>Kategoria (Decyzja)</th>
                        <th>Źródło reguły</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
        `;
    }

    /**
     * Rekurencyjnie buduje kod HTML dla węzła drzewa decyzyjnego i jego poddrzew.
     * @param {DecisionNode | ActionNode} node
     * @param {string | null} incomingEdgeValue
     * @param {Set<string>} activeIds
     * @returns {string}
     */
    buildTreeDiagramHtml(node, incomingEdgeValue, activeIds) {
        if (!node) return '';
        const isActive = activeIds.has(node.nodeId);
        const edgeHtml = incomingEdgeValue !== null
            ? `<div class="dt-edge-label ${isActive ? 'active-path' : ''}">${AI_VALUE_LABELS[incomingEdgeValue] || incomingEdgeValue}</div>`
            : '';

        if (node.isLeaf) {
            const catLabel = AI_CATEGORY_LABELS[node.category] || node.category;
            const rulesList = node.ruleIds && node.ruleIds.length > 0 ? `{${node.ruleIds.join(', ')}}` : '';
            return `
                <div class="dt-subtree">
                    ${edgeHtml}
                    <div class="dt-node dt-leaf ${isActive ? 'active-path' : ''}">
                        <div class="dt-node-title">${catLabel}</div>
                        <div class="dt-node-meta">Reguły: ${rulesList}</div>
                    </div>
                </div>
            `;
        }

        const attrLabel = AI_ATTRIBUTE_LABELS[node.attribute] || node.attribute;
        const childrenHtml = Object.entries(node.branches)
            .map(([branchVal, childNode]) => this.buildTreeDiagramHtml(childNode, branchVal, activeIds))
            .join('');

        return `
            <div class="dt-subtree">
                ${edgeHtml}
                <div class="dt-node ${isActive ? 'active-path' : ''}">
                    <div class="dt-node-title">${attrLabel}</div>
                    <div class="dt-node-meta">E = ${node.entropy.toFixed(3)}</div>
                </div>
                <div class="dt-children">
                    ${childrenHtml}
                </div>
            </div>
        `;
    }
}