/**
 * Звіт про завдану шкоду.
 * @typedef {Object} DamageReport
 * @property {number} blocked - Кількість заблокованої шкоди.
 * @property {number} hpDamage - Кількість шкоди, що пройшла по здоров'ю.
 */

/**
 * Намір ворога на наступний хід.
 * @typedef {Object} Intent
 * @property {string} type - Тип дії ('attack' або 'defend').
 * @property {number} value - Значення сили дії.
 * @property {string} text - Текст для відображення в інтерфейсі.
 */

/**
 * Базовий клас для всіх істот у грі (гравець, вороги).
 */
class Entity {
    /**
     * @param {string} name - Ім'я сутності.
     * @param {number} maxHp - Максимальна кількість здоров'я.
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
     * Завдає шкоди сутності з урахуванням броні.
     * @param {number} amount - Об'єм вхідної шкоди.
     * @returns {DamageReport} Детальний звіт про удар.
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
     * Додає броню сутності.
     * @param {number} amount - Кількість броні.
     */
    addBlock(amount) {
        this.block += amount;
    }

    /**
     * Підготовка сутності до нового ходу (скидання броні).
     */
    startTurn() {
        this.block = 0;
    }

    /**
     * Перевіряє, чи жива сутність.
     * @returns {boolean} True, якщо здоров'я 0 або менше.
     */
    isDead() {
        return this.currentHp <= 0;
    }
}

/**
 * Клас гравця (Кота-Лицаря).
 * @extends Entity
 */
class Player extends Entity {
    /**
     * @param {string} name - Ім'я гравця.
     * @param {number} maxHp - Максимальне здоров'я.
     * @param {number} maxEnergy - Максимальна енергія на хід.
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
        this.currentEnergy = this.maxEnergy; // Відновлення енергії
    }

    /**
     * Перевіряє, чи вистачає енергії для розіграшу карти.
     * @param {number} cost - Вартість карти.
     * @returns {boolean}
     */
    canPlayCard(cost) {
        return this.currentEnergy >= cost;
    }

    /**
     * Витрачає енергію гравця.
     * @param {number} cost - Кількість витраченої енергії.
     */
    spendEnergy(cost) {
        this.currentEnergy -= cost;
    }
}

/**
 * Клас ворога (Боса / Монстра).
 * @extends Entity
 */
class Enemy extends Entity {
    /**
     * @param {string} name - Ім'я ворога.
     * @param {number} maxHp - Максимальне здоров'я.
     */
    constructor(name, maxHp) {
        super(name, maxHp);
        /** @type {Intent | null} Поточний намір ворога */
        this.intent = null;
    }

    /**
     * Генерує випадковий намір перед початком ходу гравця.
     */
    generateIntent() {
        const rand = Math.random();
        
        if (rand < 0.6) {
            const damage = Math.floor(Math.random() * 6) + 8; // 8-13
            this.intent = { type: 'attack', value: damage, text: `⚔️ ${damage}` };
        } else {
            const block = Math.floor(Math.random() * 5) + 5; // 5-9
            this.intent = { type: 'defend', value: block, text: `🛡️ ${block}` };
        }
    }

    /**
     * Виконує згенерований намір у свій хід.
     * @param {Player} target - Гравець, на якого спрямована дія.
     * @param {UIManager} ui - Інтерфейс для виведення логів.
     */
    executeIntent(target, ui) {
        if (!this.intent) return;

        if (this.intent.type === 'attack') {
            const report = target.takeDamage(this.intent.value);
            ui.log(`${this.name} атакує! Шкода: ${report.hpDamage} | Блок: ${report.blocked}.`);
        } else if (this.intent.type === 'defend') {
            this.addBlock(this.intent.value);
            ui.log(`${this.name} захищається. Отримано броні: ${this.intent.value}.`);
        }

        this.intent = null;
    }
}