/**
 * Клас, що представляє ігрову карту.
 */
class Card {
    /**
     * @param {string} id - Унікальний ідентифікатор.
     * @param {string} name - Назва карти.
     * @param {string} type - Тип ('attack', 'skill').
     * @param {number} cost - Вартість в енергії.
     * @param {number} value - Значення (шкода або броня).
     * @param {string} description - Текстовий опис ефекту.
     * @param {Function|null} customEffect - Додаткова унікальна логіка карти.
     */
    constructor(id, name, type, cost, value, description, customEffect = null) {
        /** @type {string} */ this.id = id;
        /** @type {string} */ this.name = name;
        /** @type {string} */ this.type = type;
        /** @type {number} */ this.cost = cost;
        /** @type {number} */ this.value = value;
        /** @type {string} */ this.description = description;
        /** @type {Function|null} */ this.customEffect = customEffect;
    }

    /**
     * Розігрує карту, застосовуючи її ефект.
     * @param {Player} caster - Гравець, який грає карту.
     * @param {Entity} target - Ціль для карти.
     * @returns {{success: boolean, message: string}} Результат дії.
     */
    play(caster, target) {
        if (!caster.canPlayCard(this.cost)) {
            return { success: false, message: "Недостатньо енергії!" };
        }

        caster.spendEnergy(this.cost);
        let actionMessage = "";

        // Базові ефекти
        if (this.type === 'attack' && this.value > 0) {
            const damageReport = target.takeDamage(this.value);
            actionMessage = `${caster.name} використовує "${this.name}". Шкода: ${damageReport.hpDamage} | Блок: ${damageReport.blocked}.`;
        } 
        else if (this.type === 'skill' && this.value > 0) {
            caster.addBlock(this.value);
            actionMessage = `${caster.name} використовує "${this.name}". Отримано броні: ${this.value}.`;
        } else {
            actionMessage = `${caster.name} використовує "${this.name}".`;
        }

        // Виконання унікальної логіки (якщо є)
        if (this.customEffect) {
            const effectLog = this.customEffect(caster, target);
            if (effectLog) actionMessage += " " + effectLog;
        }

        return { success: true, message: actionMessage }; 
    }
}