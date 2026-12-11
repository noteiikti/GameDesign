/**
 * Raport o zadanych obrażeniach.
 * @typedef {Object} DamageReport
 * @property {number} blocked - Ilość zablokowanych obrażeń.
 * @property {number} hpDamage - Ilość obrażeń, które przeszły na zdrowie.
 */

/**
 * Zamiar wroga na następną turę.
 * @typedef {Object} Intent
 * @property {string} type - Typ akcji ('attack' lub 'defend').
 * @property {number} value - Wartość siły akcji.
 * @property {string} text - Tekst do wyświetlenia w interfejsie.
 */

/**
 * Klasa bazowa dla wszystkich istot w grze (gracz, wrogowie).
 */
class Entity {
    /**
     * @param {string} name - Imię / nazwa istoty.
     * @param {number} maxHp - Maksymalna ilość zdrowia.
     */
    constructor(name, maxHp) {
        /** @type {string} */
        this.name = name;
        /** @type {number} */
        this.maxHp = maxHp;
        /** @type {number} */
        this.currentHp = maxHp;
        /** @type {number} */
        this.block = 0;
    }

    /**
     * Zadaje obrażenia istocie z uwzględnieniem pancerza.
     * @param {number} amount - Ilość wchodzących obrażeń.
     * @returns {DamageReport} Szczegółowy raport o ciosie.
     */
    takeDamage(amount) {
        let blocked = 0;
        let hpDamage = 0;

        if (this.block > 0) {
            if (this.block >= amount) {
                blocked = amount;
                this.block -= amount;
            } else {
                blocked = this.block;
                hpDamage = amount - this.block;
                this.block = 0;
            }
        } else {
            hpDamage = amount;
        }
        
        this.currentHp -= hpDamage;
        if (this.currentHp < 0) this.currentHp = 0;

        return { blocked: blocked, hpDamage: hpDamage };
    }

    /**
     * Dodaje pancerz istocie.
     * @param {number} amount - Ilość pancerza.
     */
    addBlock(amount) {
        this.block += amount;
    }

    /**
     * Przygotowanie istoty do nowej tury (reset pancerza).
     */
    startTurn() {
        this.block = 0;
    }

    /**
     * Sprawdza, czy istota nie żyje.
     * @returns {boolean} True, jeśli zdrowie wynosi 0 lub mniej.
     */
    isDead() {
        return this.currentHp <= 0;
    }
}

/**
 * Klasa gracza (Kota-Rycerza).
 * @extends Entity
 */
class Player extends Entity {
    /**
     * @param {string} name - Imię gracza.
     * @param {number} maxHp - Maksymalne zdrowie.
     * @param {number} maxEnergy - Maksymalna energia na turę.
     */
    constructor(name, maxHp, maxEnergy) {
        super(name, maxHp);
        /** @type {number} */
        this.maxEnergy = maxEnergy;
        /** @type {number} */
        this.currentEnergy = maxEnergy;
    }

    /**
     * @override
     */
    startTurn() {
        super.startTurn();
        this.currentEnergy = this.maxEnergy; // Odnowienie energii
    }

    /**
     * Sprawdza, czy wystarcza energii na zagranie karty.
     * @param {number} cost - Koszt karty.
     * @returns {boolean}
     */
    canPlayCard(cost) {
        return this.currentEnergy >= cost;
    }

    /**
     * Zużywa energię gracza.
     * @param {number} cost - Ilość zużytej energii.
     */
    spendEnergy(cost) {
        this.currentEnergy -= cost;
    }
}

/**
 * Klasa wroga (Bossa / Potwora) z obsługą dynamicznego drzewa decyzyjnego.
 * @extends Entity
 */
class Enemy extends Entity {
    /**
     * @param {string} name - Nazwa wroga.
     * @param {number} maxHp - Maksymalne zdrowie.
     * @param {string | DynamicEnemyAI | DecisionNode | ActionNode} [aiProfileOrTree] - Profil SI ('odkurzacz' | 'miotla') lub obiekt drzewa.
     */
    constructor(name, maxHp, aiProfileOrTree = 'domyslny') {
        super(name, maxHp);
        /** @type {Intent | null} */
        this.intent = null;
        /** @type {string | null} Typ akcji z poprzedniej tury */
        this.lastIntentType = null;

        if (typeof aiProfileOrTree === 'string') {
            this.aiProfile = aiProfileOrTree;
            this.aiTree = createDefaultEnemyAI(aiProfileOrTree);
        } else {
            this.aiProfile = (aiProfileOrTree && aiProfileOrTree.profile) ? aiProfileOrTree.profile : 'domyslny';
            this.aiTree = aiProfileOrTree || createDefaultEnemyAI('domyslny');
        }
    }

    /**
     * Generuje zamiar za pomocą aktualnego drzewa decyzyjnego.
     * @param {Player} player - Obiekt gracza.
     * @param {Enemy[]} allies - Wszyscy wrogowie na polu bitwy.
     * @param {Object} [battleTracker] - Statystyki stylu gry gracza.
     */
    generateIntent(player, allies = [], battleTracker = {}) {
        const context = {
            enemy: this,
            player: player,
            allies: allies,
            battleTracker: battleTracker
        };
        this.intent = this.aiTree.evaluate(context);
    }

    /**
     * Przekazuje zdarzenie z walki do kontrolera SI w celu ewentualnej przebudowy drzewa.
     * @param {string} eventType - Typ zdarzenia.
     * @param {Object} [details] - Szczegóły zdarzenia.
     * @returns {{ rebuilt: boolean, reason: string, rootAttr: string, rootEntropy: number }}
     */
    notifyBattleEvent(eventType, details = {}) {
        if (this.aiTree && typeof this.aiTree.handleBattleEvent === 'function') {
            return this.aiTree.handleBattleEvent(eventType, details);
        }
        return { rebuilt: false, reason: '', rootAttr: '-', rootEntropy: 0 };
    }

    /**
     * Wykonuje wygenerowany zamiar w swojej turze.
     * @param {Player} target - Gracz.
     * @param {UIManager} ui - Interfejs do logowania zdarzeń.
     * @returns {Object | null} Raport z wykonanej akcji.
     */
    executeIntent(target, ui) {
        if (!this.intent) return null;

        let actionReport = null;

        if (this.intent.type === 'attack') {
            const report = target.takeDamage(this.intent.value);
            ui.log(`${this.name} atakuje! Obrażenia: ${report.hpDamage} | Blok: ${report.blocked}.`);
            actionReport = { type: 'attack', hpDamage: report.hpDamage, blocked: report.blocked };
        } else if (this.intent.type === 'defend') {
            this.addBlock(this.intent.value);
            ui.log(`${this.name} broni się. Otrzymano pancerz: ${this.intent.value}.`);
            actionReport = { type: 'defend', blockAdded: this.intent.value };
        }

        this.lastIntentType = this.intent.type;
        this.intent = null;
        return actionReport;
    }
}