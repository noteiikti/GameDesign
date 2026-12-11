/**
 * Kontekst walki przekazywany do dynamicznego drzewa decyzyjnego w celu analizy.
 * @typedef {Object} AIContext
 * @property {Enemy} enemy - Aktualny wróg podejmujący decyzję.
 * @property {Player} player - Gracz.
 * @property {Enemy[]} allies - Tablica wszystkich wrogów na polu bitwy.
 * @property {Object} [battleTracker] - Obiekt śledzący styl gry gracza i statystyki tury.
 */

/**
 * Definicje 4 dyskretnych atrybutów stanu walki oraz ich dziedzin R_t.
 * Odpowiadają strukturze bazy reguł IF ... THEN ... z teorii drzew decyzyjnych.
 */
const AI_ATTRIBUTES = [
    'zagrozenieGracza',
    'stanZdrowiaWroga',
    'poprzedniaAkcja',
    'stylGracza'
];

const AI_ATTRIBUTE_DOMAINS = {
    zagrozenieGracza: ['dobijalny', 'opancerzony', 'odsloniety'],
    stanZdrowiaWroga: ['krytyczny', 'ranny', 'zdrowy'],
    poprzedniaAkcja: ['obrona', 'atak'],
    stylGracza: ['agresja', 'defensywa']
};

const AI_ATTRIBUTE_LABELS = {
    zagrozenieGracza: 'Stan gracza',
    stanZdrowiaWroga: 'Zdrowie wroga',
    poprzedniaAkcja: 'Poprzedni ruch',
    stylGracza: 'Styl gracza'
};

const AI_VALUE_LABELS = {
    dobijalny: 'Dobijalny (≤12)',
    opancerzony: 'Wysoka tarcza (≥8)',
    odsloniety: 'Odsłonięty',
    krytyczny: 'Krytyczne (<40%)',
    ranny: 'Ranny (40–74%)',
    zdrowy: 'Zdrowy (≥75%)',
    obrona: 'Obrona',
    atak: 'Atak / Start',
    agresja: 'Agresywny',
    defensywa: 'Defensywny'
};

const AI_CATEGORIES = [
    'silny_atak',
    'gleboka_obrona',
    'taktyczna_obrona',
    'standardowy_atak'
];

const AI_CATEGORY_LABELS = {
    silny_atak: '💥 Silny atak',
    gleboka_obrona: '🛡️ Głęboka obrona',
    taktyczna_obrona: '🛡️ Taktyczna obrona',
    standardowy_atak: '⚔️ Standardowy atak'
};

/**
 * Tworzy obiekt zamiaru (Intent) dla danej kategorii decyzji z uwzględnieniem profilu wroga.
 * @param {string} category - Kategoria decyzji z bazy reguł.
 * @param {string} profile - Profil wroga ('odkurzacz' | 'miotla' | 'domyslny').
 * @returns {Intent}
 */
function createIntentForCategory(category, profile = 'domyslny') {
    const isMiotla = profile === 'miotla';
    switch (category) {
        case 'silny_atak': {
            const val = isMiotla ? 11 : 13;
            return { type: 'attack', value: val, text: `💥 ${val}`, category };
        }
        case 'gleboka_obrona': {
            const val = isMiotla ? 8 : 11;
            return { type: 'defend', value: val, text: `🛡️ ${val}`, category };
        }
        case 'taktyczna_obrona': {
            const val = isMiotla ? 6 : 8;
            return { type: 'defend', value: val, text: `🛡️ ${val}`, category };
        }
        case 'standardowy_atak':
        default: {
            const min = isMiotla ? 7 : 8;
            const span = isMiotla ? 4 : 4;
            const dmg = Math.floor(Math.random() * span) + min;
            return { type: 'attack', value: dmg, text: `⚔️ ${dmg}`, category: 'standardowy_atak' };
        }
    }
}

/**
 * Przekształca ciągły stan pola bitwy (AIContext) na wektor 4 dyskretnych atrybutów.
 * @param {AIContext} context
 * @returns {Object} Obiekt z wartościami 4 atrybutów.
 */
function extractDiscreteBattleState(context) {
    const player = context.player;
    const enemy = context.enemy;
    const tracker = context.battleTracker || {};

    const effectiveHp = player.currentHp + player.block;
    const finisherThreshold = enemy && enemy.aiProfile === 'miotla' ? 11 : 13;

    let zagrozenieGracza = 'odsloniety';
    if (effectiveHp <= finisherThreshold) {
        zagrozenieGracza = 'dobijalny';
    } else if (player.block >= 8) {
        zagrozenieGracza = 'opancerzony';
    }

    const hpRatio = enemy.maxHp > 0 ? (enemy.currentHp / enemy.maxHp) : 1;
    let stanZdrowiaWroga = 'zdrowy';
    if (hpRatio < 0.4) {
        stanZdrowiaWroga = 'krytyczny';
    } else if (hpRatio < 0.75) {
        stanZdrowiaWroga = 'ranny';
    }

    const poprzedniaAkcja = enemy.lastIntentType === 'defend' ? 'obrona' : 'atak';

    const attacksPlayed = tracker.attacksPlayed || 0;
    const skillsPlayed = tracker.skillsPlayed || 0;
    const recentHeavyHit = Boolean(tracker.recentHeavyHit);
    const stylGracza = (recentHeavyHit || attacksPlayed > skillsPlayed) ? 'agresja' : 'defensywa';

    return {
        zagrozenieGracza,
        stanZdrowiaWroga,
        poprzedniaAkcja,
        stylGracza
    };
}

/**
 * Węzeł liścia drzewa decyzyjnego — zwraca konkretny zamiar (kategorię akcji).
 */
class ActionNode {
    /**
     * @param {string} category - Kategoria decyzji ('silny_atak', 'gleboka_obrona', itp.).
     * @param {number[]} ruleIds - Numery reguł z bazy P przypisane do tego liścia.
     * @param {string} profile - Profil wroga.
     */
    constructor(category, ruleIds = [], profile = 'domyslny') {
        this.isLeaf = true;
        this.category = category;
        this.ruleIds = ruleIds;
        this.profile = profile;
        this.nodeId = '';
    }

    /**
     * @param {AIContext} _context
     * @param {string[]} pathCollector - Tablica zapisująca odwiedzone węzły.
     * @returns {Intent}
     */
    evaluate(_context, pathCollector = []) {
        if (this.nodeId) pathCollector.push(this.nodeId);
        return createIntentForCategory(this.category, this.profile);
    }
}

/**
 * Wielogałęziowy węzeł decyzyjny — bada wybrany atrybut o najniższej entropii E_t(P)
 * i kieruje sterowanie do odpowiedniej gałęzi dla wartości r in R_t.
 */
class DecisionNode {
    /**
     * @param {string} attribute - Nazwa wybranego atrybutu t.
     * @param {number} entropy - Obliczona entropia E_t(P) w tym węźle.
     * @param {Object.<string, DecisionNode|ActionNode>} branches - Poddrzewa dla wartości atrybutu.
     * @param {ActionNode} fallbackNode - Domyślny liść (kategoria większościowa P) dla niepokrytych wartości.
     * @param {Object.<string, number>} candidateEntropies - Mapa entropii wszystkich badanych atrybutów.
     * @param {number[]} ruleIds - Numery reguł w podzbiorze P tego węzła.
     */
    constructor(attribute, entropy, branches, fallbackNode, candidateEntropies = {}, ruleIds = []) {
        this.isLeaf = false;
        this.attribute = attribute;
        this.entropy = entropy;
        this.branches = branches;
        this.fallbackNode = fallbackNode;
        this.candidateEntropies = candidateEntropies;
        this.ruleIds = ruleIds;
        this.nodeId = '';
    }

    /**
     * Rekurencyjnie schodzi po drzewie aż do węzła liścia.
     * @param {AIContext} context
     * @param {string[]} pathCollector
     * @returns {Intent}
     */
    evaluate(context, pathCollector = []) {
        if (this.nodeId) pathCollector.push(this.nodeId);
        const state = context.discreteState || extractDiscreteBattleState(context);
        const value = state[this.attribute];
        const targetBranch = this.branches[value] || this.fallbackNode;
        return targetBranch.evaluate(context, pathCollector);
    }
}

/**
 * Oblicza warunkową entropię zbioru reguł P względem atrybutu t zgodnie ze wzorem:
 * E_t(P) = sum_{r in R_t} (|P_{tr}| / |P|) * sum_{d in C} ( -(|P_{tr}^d| / |P_{tr}|) * log2(|P_{tr}^d| / |P_{tr}|) )
 * Dla 0 * log2(0) przyjmujemy wartość 0.
 *
 * @param {Object[]} rules - Zbiór (lub podzbiór) reguł P.
 * @param {string} attribute - Badany atrybut t.
 * @returns {number} Wartość entropii E_t(P).
 */
function calculateAttributeEntropy(rules, attribute) {
    const totalCount = rules.length;
    if (totalCount === 0) return 0;

    const domain = AI_ATTRIBUTE_DOMAINS[attribute] || [];
    let totalEntropy = 0;

    for (const r of domain) {
        const subsetPtr = rules.filter(rule => rule[attribute] === r);
        const ptrCount = subsetPtr.length;
        if (ptrCount === 0) continue;

        let innerSum = 0;
        for (const d of AI_CATEGORIES) {
            const ptrCatCount = subsetPtr.filter(rule => rule.kategoria === d).length;
            if (ptrCatCount === 0) continue; // Uwaga: dla 0 * log2(0) przyjmujemy 0
            const prob = ptrCatCount / ptrCount;
            innerSum += -prob * Math.log2(prob);
        }

        totalEntropy += (ptrCount / totalCount) * innerSum;
    }

    return Number(totalEntropy.toFixed(4));
}

/**
 * Wyznacza dominującą kategorię w zbiorze reguł P (w razie remisu preferuje najnowsze reguły ze zdarzeń).
 * @param {Object[]} rules
 * @returns {string}
 */
function getDominantCategory(rules) {
    if (!rules || rules.length === 0) return 'standardowy_atak';
    const counts = {};
    const latestOrder = {};

    rules.forEach((rule, idx) => {
        counts[rule.kategoria] = (counts[rule.kategoria] || 0) + 1;
        latestOrder[rule.kategoria] = idx;
    });

    return Object.keys(counts).sort((a, b) => {
        if (counts[b] !== counts[a]) return counts[b] - counts[a];
        return latestOrder[b] - latestOrder[a];
    })[0];
}

/**
 * Rekurencyjny algorytm konstrukcji optymalnego (najprostszego) drzewa decyzyjnego na podstawie bazy reguł P.
 * Wybiera w każdym kroku atrybut o najniższej wartości entropii E_t(P).
 *
 * @param {Object[]} rules - Bieżący zbiór reguł P.
 * @param {string[]} availableAttributes - Pozostałe atrybuty do podziału.
 * @param {string} profile - Profil wroga ('odkurzacz' | 'miotla' | 'domyslny').
 * @param {string} pathPrefix - Identyfikator ścieżki dla wizualizacji UI.
 * @returns {DecisionNode | ActionNode}
 */
function buildOptimalDecisionTree(rules, availableAttributes = AI_ATTRIBUTES, profile = 'domyslny', pathPrefix = 'root') {
    const ruleIds = rules.map(r => r.nr);
    const uniqueCategories = [...new Set(rules.map(r => r.kategoria))];

    // Przypadek bazowy 1: wszystkie reguły w podzbiorze należą do jednej kategorii (czysty liść)
    if (uniqueCategories.length === 1) {
        const leaf = new ActionNode(uniqueCategories[0], ruleIds, profile);
        leaf.nodeId = pathPrefix;
        return leaf;
    }

    // Przypadek bazowy 2: brak pozostałych atrybutów
    if (availableAttributes.length === 0 || rules.length === 0) {
        const leaf = new ActionNode(getDominantCategory(rules), ruleIds, profile);
        leaf.nodeId = pathPrefix;
        return leaf;
    }

    // Obliczamy E_t(P) dla wszystkich dostępnych atrybutów
    const candidateEntropies = {};
    for (const attr of availableAttributes) {
        candidateEntropies[attr] = calculateAttributeEntropy(rules, attr);
    }

    // Rozważamy tylko atrybuty, które faktycznie dzielą zbiór P na co najmniej 2 niepuste podzbiory
    const splittingAttributes = availableAttributes.filter(attr => {
        const nonEmptyBranches = AI_ATTRIBUTE_DOMAINS[attr].filter(val =>
            rules.some(rule => rule[attr] === val)
        );
        return nonEmptyBranches.length > 1;
    });

    if (splittingAttributes.length === 0) {
        const leaf = new ActionNode(getDominantCategory(rules), ruleIds, profile);
        leaf.nodeId = pathPrefix;
        return leaf;
    }

    // Wybieramy atrybut o najmniejszej wartości entropii E_t(P)
    let bestAttribute = splittingAttributes[0];
    let minEntropy = candidateEntropies[bestAttribute];

    for (const attr of splittingAttributes) {
        if (candidateEntropies[attr] < minEntropy) {
            minEntropy = candidateEntropies[attr];
            bestAttribute = attr;
        }
    }

    const remainingAttributes = availableAttributes.filter(attr => attr !== bestAttribute);
    const fallbackCategory = getDominantCategory(rules);
    const fallbackNode = new ActionNode(fallbackCategory, ruleIds, profile);
    fallbackNode.nodeId = `${pathPrefix}:fallback`;

    const branches = {};
    for (const val of AI_ATTRIBUTE_DOMAINS[bestAttribute]) {
        const subsetPtr = rules.filter(rule => rule[bestAttribute] === val);
        if (subsetPtr.length > 0) {
            branches[val] = buildOptimalDecisionTree(
                subsetPtr,
                remainingAttributes,
                profile,
                `${pathPrefix}.${bestAttribute}=${val}`
            );
        }
    }

    const decisionNode = new DecisionNode(
        bestAttribute,
        minEntropy,
        branches,
        fallbackNode,
        candidateEntropies,
        ruleIds
    );
    decisionNode.nodeId = pathPrefix;
    return decisionNode;
}

/**
 * Tworzy początkową 15-elementową bazę reguł P dopasowaną do charakterystyki przeciwnika z GDD.
 * @param {string} profile - 'odkurzacz' | 'miotla' | 'domyslny'
 * @returns {Object[]} Początkowa baza reguł P.
 */
function createInitialRuleBase(profile = 'domyslny') {
    // 15 reguł bazowych odwzorowujących taktykę z GDD:
    // 1) Próba dobicia, 2) Samozachowanie, 3) Reakcja na pancerz gracza, 4) Utrzymywanie presji
    const rawRules = [
        ['dobijalny',   'zdrowy',    'atak',   'agresja',   'silny_atak'],
        ['dobijalny',   'ranny',     'obrona', 'defensywa', 'silny_atak'],
        ['dobijalny',   'krytyczny', 'atak',   'agresja',   'silny_atak'],
        ['odsloniety',  'krytyczny', 'atak',   'agresja',   'gleboka_obrona'],
        ['odsloniety',  'krytyczny', 'atak',   'defensywa', 'gleboka_obrona'],
        ['odsloniety',  'krytyczny', 'obrona', 'agresja',   'standardowy_atak'],
        ['opancerzony', 'krytyczny', 'atak',   'agresja',   'gleboka_obrona'],
        ['opancerzony', 'zdrowy',    'atak',   'defensywa', 'taktyczna_obrona'],
        ['opancerzony', 'ranny',     'atak',   'agresja',   'taktyczna_obrona'],
        ['opancerzony', 'zdrowy',    'obrona', 'defensywa', 'standardowy_atak'],
        ['opancerzony', 'ranny',     'obrona', 'agresja',   'standardowy_atak'],
        ['odsloniety',  'zdrowy',    'atak',   'agresja',   'standardowy_atak'],
        ['odsloniety',  'zdrowy',    'obrona', 'defensywa', 'standardowy_atak'],
        ['odsloniety',  'ranny',     'atak',   'defensywa', 'standardowy_atak'],
        ['odsloniety',  'ranny',     'obrona', 'agresja',   'standardowy_atak']
    ];

    // Przeklęta Miotła (GDD: szybki i zmienny przeciwnik) zaczyna z agresywniejszym kąsaniem i szybkimi blokami
    if (profile === 'miotla') {
        rawRules[9] = ['opancerzony', 'zdrowy', 'obrona', 'defensywa', 'silny_atak'];
        rawRules[13] = ['odsloniety', 'ranny', 'atak', 'agresja', 'taktyczna_obrona'];
    }

    return rawRules.map((row, idx) => ({
        nr: idx + 1,
        zagrozenieGracza: row[0],
        stanZdrowiaWroga: row[1],
        poprzedniaAkcja: row[2],
        stylGracza: row[3],
        kategoria: row[4],
        zrodlo: 'Bazowa'
    }));
}

/**
 * Dynamiczny kontroler SI przeciwnika zarządzający bazą reguł P
 * oraz przebudowujący drzewo decyzyjne w odpowiedzi na zdarzenia w trakcie walki.
 */
class DynamicEnemyAI {
    /**
     * @param {string} profile - 'odkurzacz' | 'miotla' | 'domyslny'
     */
    constructor(profile = 'domyslny') {
        this.profile = profile;
        this.ruleBase = createInitialRuleBase(profile);
        this.nextRuleNumber = this.ruleBase.length + 1;
        this.rebuildCount = 0;
        this.lastEventDescription = 'Inicjalizacja bazy reguł na starcie walki';
        this.eventHistory = [this.lastEventDescription];
        this.rootEntropies = {};
        this.lastEvaluatedNodeIds = [];
        this.lastDiscreteState = null;
        this.root = null;

        this.rebuildTree('Inicjalizacja bazy reguł', false);
    }

    /**
     * Przelicza entropię atrybutów i od nowa konstruuje optymalne drzewo decyzyjne.
     * @param {string} reason - Opis zdarzenia powodującego przebudowę.
     * @param {boolean} countAsRebuild - Czy zwiększyć licznik dynamicznych przebudów.
     */
    rebuildTree(reason, countAsRebuild = true) {
        this.rootEntropies = {};
        for (const attr of AI_ATTRIBUTES) {
            this.rootEntropies[attr] = calculateAttributeEntropy(this.ruleBase, attr);
        }

        this.root = buildOptimalDecisionTree(this.ruleBase, AI_ATTRIBUTES, this.profile, 'root');

        if (countAsRebuild) {
            this.rebuildCount++;
            this.lastEventDescription = reason;
            this.eventHistory.unshift(`#${this.rebuildCount}: ${reason}`);
            if (this.eventHistory.length > 8) this.eventHistory.pop();
        }
    }

    /**
     * Wstawia nowe reguły lub aktualizuje istniejące reguły w bazie P.
     * @param {Object[]} learnedRules - Lista reguł do zastosowania.
     * @param {string} sourceLabel - Krótka etykieta zdarzenia do wyświetlenia w tabeli reguł.
     * @returns {boolean} True, jeśli baza reguł P uległa zmianie.
     */
    applyRulesToBase(learnedRules, sourceLabel) {
        let changed = false;

        for (const item of learnedRules) {
            const existingIndex = this.ruleBase.findIndex(rule =>
                AI_ATTRIBUTES.every(attr => rule[attr] === item[attr])
            );

            if (existingIndex >= 0) {
                if (this.ruleBase[existingIndex].kategoria !== item.kategoria) {
                    this.ruleBase[existingIndex].kategoria = item.kategoria;
                    this.ruleBase[existingIndex].zrodlo = sourceLabel;
                    this.ruleBase[existingIndex].zmodyfikowana = true;
                    changed = true;
                }
            } else {
                this.ruleBase.push({
                    nr: this.nextRuleNumber++,
                    zagrozenieGracza: item.zagrozenieGracza,
                    stanZdrowiaWroga: item.stanZdrowiaWroga,
                    poprzedniaAkcja: item.poprzedniaAkcja,
                    stylGracza: item.stylGracza,
                    kategoria: item.kategoria,
                    zrodlo: sourceLabel,
                    nowa: true
                });
                changed = true;
            }
        }

        return changed;
    }

    /**
     * Reaguje na zdarzenie z pola walki, adaptuje bazę reguł P i dynamicznie przebudowuje drzewo.
     * @param {string} eventType - Identyfikator zdarzenia.
     * @param {Object} [details] - Dodatkowe dane zdarzenia.
     * @returns {{ rebuilt: boolean, reason: string, rootAttr: string, rootEntropy: number }}
     */
    handleBattleEvent(eventType, details = {}) {
        let learnedRules = [];
        let reason = '';
        let sourceLabel = '';

        switch (eventType) {
            case 'ciezki_cios': {
                const dmg = details.damage || 10;
                reason = `Otrzymano potężny cios (${dmg} HP) — wzmocnienie samozachowania`;
                sourceLabel = `Ciężki cios (${dmg} HP)`;
                learnedRules = [
                    { zagrozenieGracza: 'odsloniety',  stanZdrowiaWroga: 'ranny',     poprzedniaAkcja: 'atak', stylGracza: 'agresja',   kategoria: 'gleboka_obrona' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'ranny',     poprzedniaAkcja: 'atak', stylGracza: 'agresja',   kategoria: 'gleboka_obrona' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'krytyczny', poprzedniaAkcja: 'atak', stylGracza: 'defensywa', kategoria: 'gleboka_obrona' }
                ];
                break;
            }

            case 'krytyczne_hp_wroga': {
                reason = 'Zdrowie spadło poniżej 40% — priorytet głębokiej obrony';
                sourceLabel = 'Krytyczne HP (<40%)';
                learnedRules = [
                    { zagrozenieGracza: 'dobijalny',   stanZdrowiaWroga: 'krytyczny', poprzedniaAkcja: 'atak',   stylGracza: 'agresja',   kategoria: 'gleboka_obrona' },
                    { zagrozenieGracza: 'dobijalny',   stanZdrowiaWroga: 'krytyczny', poprzedniaAkcja: 'atak',   stylGracza: 'defensywa', kategoria: 'gleboka_obrona' },
                    { zagrozenieGracza: 'odsloniety',  stanZdrowiaWroga: 'krytyczny', poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'taktyczna_obrona' }
                ];
                break;
            }

            case 'wysoki_pancerz_gracza': {
                const block = details.block || 10;
                reason = `Gracz wzniósł wysoki pancerz (${block}🛡️) — adaptacja defensywna`;
                sourceLabel = `Mur tarcz (${block}🛡️)`;
                learnedRules = [
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'atak', stylGracza: 'agresja',   kategoria: 'taktyczna_obrona' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'atak', stylGracza: 'defensywa', kategoria: 'taktyczna_obrona' }
                ];
                break;
            }

            case 'zablokowany_atak': {
                const blocked = details.blocked || 5;
                reason = `Atak zablokowany tarczą (${blocked}🛡️) — nauka przełamywania gardy`;
                sourceLabel = 'Przełamanie gardy';
                learnedRules = [
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'agresja',   kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'silny_atak' }
                ];
                break;
            }

            case 'leczenie_gracza': {
                reason = 'Gracz użył leczenia — zwiększenie presji ofensywnej';
                sourceLabel = 'Kontra na leczenie';
                learnedRules = [
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'atak',   stylGracza: 'defensywa', kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'atak',   stylGracza: 'defensywa', kategoria: 'silny_atak' }
                ];
                break;
            }

            case 'seria_atakow': {
                reason = 'Wykryto serię ataków gracza — kontra taktyczna na agresję';
                sourceLabel = 'Seria ataków gracza';
                learnedRules = [
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'atak',   stylGracza: 'agresja', kategoria: 'taktyczna_obrona' },
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'agresja', kategoria: 'silny_atak' }
                ];
                break;
            }

            case 'smierc_sojusznika': {
                const allyName = details.allyName || 'Sojusznik';
                reason = `Utrata sojusznika (${allyName}) — FURIA! Przebudowa drzewa na agresywne`;
                sourceLabel = 'Furia (strata sojusznika)';
                learnedRules = [
                    { zagrozenieGracza: 'odsloniety',  stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'atak',   stylGracza: 'agresja',   kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'odsloniety',  stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'obrona', stylGracza: 'agresja',   kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'odsloniety',  stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'atak',   stylGracza: 'defensywa', kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'opancerzony', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'silny_atak' }
                ];
                break;
            }

            case 'oslabienie_gracza': {
                reason = 'Niskie zdrowie gracza (≤20 HP) — szukanie okazji do wykończenia';
                sourceLabel = 'Osłabienie gracza';
                learnedRules = [
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'ranny',  poprzedniaAkcja: 'obrona', stylGracza: 'defensywa', kategoria: 'silny_atak' },
                    { zagrozenieGracza: 'odsloniety', stanZdrowiaWroga: 'zdrowy', poprzedniaAkcja: 'obrona', stylGracza: 'agresja',   kategoria: 'silny_atak' }
                ];
                break;
            }

            default:
                return { rebuilt: false, reason: '', rootAttr: this.getRootAttribute(), rootEntropy: this.getRootEntropy() };
        }

        const changed = this.applyRulesToBase(learnedRules, sourceLabel);
        if (!changed) {
            return { rebuilt: false, reason: '', rootAttr: this.getRootAttribute(), rootEntropy: this.getRootEntropy() };
        }

        this.rebuildTree(reason, true);
        return {
            rebuilt: true,
            reason,
            rootAttr: this.getRootAttribute(),
            rootEntropy: this.getRootEntropy()
        };
    }

    /**
     * Ewaluuje bieżący kontekst walki na aktualnym drzewie decyzyjnym.
     * @param {AIContext} context
     * @returns {Intent}
     */
    evaluate(context) {
        const discreteState = extractDiscreteBattleState(context);
        this.lastDiscreteState = discreteState;
        this.lastEvaluatedNodeIds = [];

        const enrichedContext = {
            ...context,
            discreteState
        };

        return this.root.evaluate(enrichedContext, this.lastEvaluatedNodeIds);
    }

    /**
     * @returns {string} Nazwa atrybutu w korzeniu drzewa (lub kategoria, gdy całe drzewo jest jednym liściem).
     */
    getRootAttribute() {
        if (!this.root) return '-';
        return this.root.isLeaf ? this.root.category : this.root.attribute;
    }

    /**
     * @returns {number} Entropia korzenia drzewa.
     */
    getRootEntropy() {
        if (!this.root || this.root.isLeaf) return 0;
        return this.root.entropy;
    }

    /**
     * Zwraca statystyki rozmiaru aktualnego drzewa (liczbę węzłów decyzyjnych, liści oraz głębokość).
     * @returns {{ decisionNodes: number, leaves: number, maxDepth: number }}
     */
    getTreeStats() {
        let decisionNodes = 0;
        let leaves = 0;
        let maxDepth = 0;

        const traverse = (node, depth) => {
            if (!node) return;
            if (depth > maxDepth) maxDepth = depth;
            if (node.isLeaf) {
                leaves++;
            } else {
                decisionNodes++;
                Object.values(node.branches).forEach(child => traverse(child, depth + 1));
            }
        };

        traverse(this.root, 0);
        return { decisionNodes, leaves, maxDepth };
    }
}

/**
 * Tworzy domyślny dynamiczny kontroler drzewa decyzyjnego dla wroga.
 * @param {string} [profile] - 'odkurzacz' | 'miotla' | 'domyslny'
 * @returns {DynamicEnemyAI}
 */
function createDefaultEnemyAI(profile = 'domyslny') {
    return new DynamicEnemyAI(profile);
}
