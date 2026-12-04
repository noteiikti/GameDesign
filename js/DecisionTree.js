/**
 * Kontekst walki przekazywany do drzewa decyzyjnego w celu analizy.
 * @typedef {Object} AIContext
 * @property {Enemy} enemy - Aktualny wróg podejmujący decyzję.
 * @property {Player} player - Gracz.
 * @property {Enemy[]} allies - Tablica wszystkich wrogów na polu bitwy.
 */

/**
 * Węzeł liścia drzewa — zwraca konkretny zamiar (akcję).
 */
class ActionNode {
    /**
     * @param {(context: AIContext) => Intent} actionFn - Funkcja generująca zamiar.
     */
    constructor(actionFn) {
        this.actionFn = actionFn;
    }

    /**
     * @param {AIContext} context
     * @returns {Intent}
     */
    evaluate(context) {
        return this.actionFn(context);
    }
}

/**
 * Węzeł rozgałęzienia — sprawdza warunek i przekazuje sterowanie dalej.
 */
class DecisionNode {
    /**
     * @param {(context: AIContext) => boolean} conditionFn - Funkcja warunkowa.
     * @param {DecisionNode | ActionNode} trueNode - Gałąź, gdy warunek jest prawdziwy.
     * @param {DecisionNode | ActionNode} falseNode - Gałąź, gdy warunek jest fałszywy.
     */
    constructor(conditionFn, trueNode, falseNode) {
        this.conditionFn = conditionFn;
        this.trueNode = trueNode;
        this.falseNode = falseNode;
    }

    /**
     * Rekurencyjnie schodzi po drzewie aż do węzła liścia.
     * @param {AIContext} context
     * @returns {Intent}
     */
    evaluate(context) {
        if (this.conditionFn(context)) {
            return this.trueNode.evaluate(context);
        }
        return this.falseNode.evaluate(context);
    }
}

/**
 * Tworzy domyślne drzewo decyzyjne dla wroga.
 * @returns {DecisionNode} Korzeń drzewa.
 */
function createDefaultEnemyAI() {
    // Liście (akcje)
    const executeAttack = new ActionNode(() => ({
        type: 'attack',
        value: 12,
        text: '💥 12'
    }));

    const heavyDefend = new ActionNode(() => ({
        type: 'defend',
        value: 10,
        text: '🛡️ 10'
    }));

    const tacticalDefend = new ActionNode(() => ({
        type: 'defend',
        value: 7,
        text: '🛡️ 7'
    }));

    const normalAttack = new ActionNode(() => {
        const dmg = Math.floor(Math.random() * 4) + 8; // 8–11 obrażeń
        return {
            type: 'attack',
            value: dmg,
            text: `⚔️ ${dmg}`
        };
    });

    // Gałąź 3: Jeśli gracz ma dużo pancerza — nie marnujemy ciosu, stawiamy blok
    const checkPlayerBlock = new DecisionNode(
        (ctx) => ctx.player.block >= 8 && ctx.enemy.lastIntentType !== 'defend',
        tacticalDefend,
        normalAttack
    );

    // Gałąź 2: Jeśli wróg ma mało HP (< 40%) i nie bronił się w poprzedniej turze
    const checkLowHp = new DecisionNode(
        (ctx) => (ctx.enemy.currentHp / ctx.enemy.maxHp) < 0.4 && ctx.enemy.lastIntentType !== 'defend',
        heavyDefend,
        checkPlayerBlock
    );

    // Gałąź 1 (Korzeń): Jeśli gracza można dobić jednym silnym ciosem
    const root = new DecisionNode(
        (ctx) => (ctx.player.currentHp + ctx.player.block) <= 12,
        executeAttack,
        checkLowHp
    );

    return root;
}