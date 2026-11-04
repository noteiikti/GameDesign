class Card {
    /**
     * @param {string} id 
     * @param {string} name 
     * @param {string} type 
     * @param {number} cost 
     * @param {number} value 
     * @param {string} description 
     * @param {boolean} needsTarget - Чи потребує карта конкретної цілі (ворога)
     * @param {Function|null} customEffect 
     */
    constructor(id, name, type, cost, value, description, needsTarget = false, customEffect = null) {
        this.id = id;
        this.name = name;
        this.type = type;
        this.cost = cost;
        this.value = value;
        this.description = description;
        this.needsTarget = needsTarget;
        this.customEffect = customEffect;
    }

    play(caster, target) {
        if (!caster.canPlayCard(this.cost)) {
            return { success: false, message: "Недостатньо енергії!" };
        }
        caster.spendEnergy(this.cost);
        
        let actionMessage = "";

        if (this.type === 'attack' && this.value > 0 && target) {
            const damageReport = target.takeDamage(this.value);
            actionMessage = `${caster.name} використовує "${this.name}" на ${target.name}. Шкода: ${damageReport.hpDamage}.`;
        } 
        else if (this.type === 'skill' && this.value > 0) {
            caster.addBlock(this.value);
            actionMessage = `${caster.name} використовує "${this.name}". Отримано броні: ${this.value}.`;
        } else {
            actionMessage = `${caster.name} використовує "${this.name}".`;
        }

        if (this.customEffect) {
            const effectLog = this.customEffect(caster, target);
            if (effectLog) actionMessage += " " + effectLog;
        }

        return { success: true, message: actionMessage }; 
    }
}