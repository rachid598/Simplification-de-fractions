// Règles des deux modes. Les fractions sont toujours strictement comprises entre 0 et 1.
const Fractions = (() => {
    'use strict';
    const rounds = 10;
    const levels = ['', 'Débutant', 'Expert', 'Légende'];
    function gcd(a, b) {
        while (b) [a, b] = [b, a % b];
        return a;
    }
    function randInt(a, b) {
        return Math.floor(Math.random() * (b - a + 1)) + a;
    }

    // Mêmes plages et mêmes facteurs qu'en mode classique dans la première version.
    function classic(level) {
        const [minN, maxN, minD, maxD] = [[1,9,2,10], [1,5,2,8], [2,12,3,18]][level - 1];
        let n, d, draws = 0;
        do {
            if (++draws > 200) { n = 2; d = 3; break; }
            n = randInt(minN, maxN);
            d = randInt(minD, maxD);
        } while (n >= d || gcd(n,d) !== 1);
        const f = level === 2 ? [10,25,50][randInt(0,2)] :
            randInt(2, level === 1 ? Math.min(10, Math.floor(99/d)) : Math.min(15, Math.floor(200/d)));
        return {num:n*f, den:d*f};
    }

    function decisionSet(level) {
        const max = [0, 30, 100, 200][level];
        // Tirer sans remise, y compris si le générateur aléatoire se répète.
        const pools = [[],[]];
        for (let den=3; den<=max; den++) {
            for (let num=2; num<den; num++) {
                const g = gcd(num,den);
                if (level === 1 && g > 10) continue;
                pools[g === 1 ? 0 : 1].push({num,den});
            }
        }
        const list = [];
        for (const pool of pools) {
            for (let i=0; i<rounds/2; i++) list.push(pool.splice(randInt(0,pool.length-1),1)[0]);
        }
        for (let i=list.length-1; i>0; i--) {
            const j = randInt(0,i);
            [list[i],list[j]] = [list[j],list[i]];
        }
        return list;
    }

    function explain(n,d) {
        const g = gcd(n,d);
        if (g > 1) return 'Les deux termes sont divisibles par ' + g +
            '. En les divisant par ' + g + ', on obtient ' + n/g + '/' + d/g + '.';
        const primes = primeFactors(n);
        if (primes.length === 1) {
            return primes[0] + ' est le seul facteur premier de ' + n + '. Il ne divise pas ' + d +
                '. La fraction est irréductible.';
        }
        return 'Les facteurs premiers de ' + n + ' sont ' + primes.slice(0,-1).join(', ') +
            ' et ' + primes[primes.length-1] + '. Aucun ne divise ' + d + '. La fraction est irréductible.';
    }

    function primeFactors(n) {
        const factors = [];
        for (let i=2; i<=n; i++) {
            if (n%i) continue;
            factors.push(i);
            while (n%i === 0) n /= i;
        }
        return factors;
    }

    function hint(n,d,stage) {
        const g = gcd(n,d);
        if (g === 1) return stage === 1
            ? 'Cherche les diviseurs de ' + n + ' autres que 1. Divisent-ils aussi ' + d + ' ?'
            : 'Teste ' + primeFactors(n).join(' puis ') + ' comme diviseur de ' + d + '.';
        const f = [10,5,2,9,3,7,11,13].find(x => g%x === 0) || g;
        if (stage > 1) return n + ' = ' + n/f + ' × ' + f + ' et ' + d + ' = ' + d/f +
            ' × ' + f + '. Essaie ' + f + '.';
        if (f === 10) return 'Les deux nombres se terminent par 0. Essaie 10.';
        if (f === 5) return 'Les deux nombres se terminent par 0 ou 5. Essaie 5.';
        if (f === 2) return 'Les deux nombres sont pairs. Essaie 2.';
        if (f === 3 || f === 9) return 'Additionne les chiffres de chaque nombre. Teste la divisibilité par ' + f + '.';
        return 'Quelle table contient ' + n + ' et ' + d + ' ? Explore les multiples de ' + f + '.';
    }

    function summary(items) {
        const count = test => items.filter(test).length;
        const clean = count(q => !q.errors);
        return {
            clean, single:count(q => q.steps === 1), assisted:count(q => q.helped),
            errors:items.reduce((n,q) => n + q.errors,0),
            stars:clean >= 9 ? 3 : clean >= 6 ? 2 : 1
        };
    }

    // Les anciennes clés fs_hs et fs_student appartiennent à l'appareil.
    // Ne jamais déduire le propriétaire des records du dernier prénom affiché.
    function fromLegacy(student, scores) {
        const name = typeof student?.name === 'string' ? student.name.trim().slice(0,30) : '';
        const classe = typeof student?.classe === 'string' ? student.classe.trim().slice(0,20) : '';
        const device = {};
        for (const level of [1,2,3]) {
            if (Number.isSafeInteger(scores?.[level]) && scores[level] > 0) device['classic'+level] = scores[level];
        }
        const players = name ? [{id:'p1',name,classe,records:{},history:[]}] : [];
        return {schema:1,players,device,active:players[0]?.id || '',lastClass:classe};
    }

    function remember(data, player, entry) {
        const key = entry.mode + entry.level;
        data.device[key] = Math.max(data.device[key] || 0, entry.score);
        if (!player) return;
        player.records[key] = Math.max(player.records[key] || 0, entry.score);
        player.history = [entry, ...player.history].slice(0,50);
    }

    return {rounds, levels, gcd, classic, decisionSet, explain, hint, summary, fromLegacy, remember};
})();
if (typeof module !== 'undefined') module.exports = Fractions;
