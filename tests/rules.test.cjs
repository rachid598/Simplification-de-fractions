const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const F = require('../rules.js');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('les trois niveaux classiques produisent des fractions simplifiables', () => {
    for (const level of [1,2,3]) {
        for (let i=0; i<500; i++) {
            const {num,den} = F.classic(level);
            assert(num > 0 && num < den);
            const g = F.gcd(num,den);
            assert(g >= 2 && F.gcd(num/g,den/g) === 1);
            if (level === 1) assert(den < 100 && g <= 10);
            if (level === 2) assert([10,25,50].includes(g));
            if (level === 3) assert(den <= 200);
        }
    }
});

test('dix décisions distinctes, cinq de chaque sorte à chaque niveau', () => {
    for (const level of [1,2,3]) {
        const qs = F.decisionSet(level);
        assert.equal(qs.length,10);
        assert.equal(new Set(qs.map(q => q.num+'/'+q.den)).size,10);
        const reducible = qs.filter(({num,den}) => {
            assert(num > 1 && num < den && den <= [0,30,100,200][level]);
            for (let n=2; n<=num; n++) if (num%n === 0 && den%n === 0) return true;
            return false;
        });
        assert.equal(reducible.length,5);
    }
});

test('la correction indique le résultat ou explique pourquoi il faut s’arrêter', () => {
    assert.match(F.explain(50,75),/divisibles par 25.*2\/3/);
    assert.match(F.explain(6,9),/2\/3/);
    assert.match(F.explain(9,14),/3.*irréductible/);
    assert.match(F.explain(6,35),/2 et 3.*irréductible/);
    assert.match(F.explain(2,3),/irréductible/);
});

test('les deux indices couvrent 7, 11 et 13 sans donner un faux diviseur', () => {
    for (const f of [2,3,5,7,9,10,11,13]) {
        assert(F.hint(2*f,3*f,1).includes(String(f)));
        assert(F.hint(2*f,3*f,2).includes(2*f+' = 2 × '+f));
        assert(F.hint(2*f,3*f,2).includes(3*f+' = 3 × '+f));
    }
    assert.doesNotMatch(F.hint(9,14,2),/Essaie/);
});

function series(clean,steps) {
    return Array.from({length:10},(_,i) => ({errors:i<clean?0:1, steps, helped:i===0}));
}
test('dix corrections en une division ne valent pas dix réponses sans erreur', () => {
    assert.deepEqual(F.summary(series(0,1)),{clean:0,single:10,errors:10,assisted:1,stars:1});
});
test('deux étapes justes sont pleinement reconnues', () => {
    assert.deepEqual(F.summary(series(10,2)),{clean:10,single:0,errors:0,assisted:1,stars:3});
});
test('étoiles aux seuils annoncés, même règle dans les deux modes', () => {
    for (const [clean,stars] of [[0,1],[5,1],[6,2],[8,2],[9,3],[10,3]]) {
        for (const steps of [0,1,2]) assert.equal(F.summary(series(clean,steps)).stars,stars);
    }
});

test('les records historiques restent collectifs et le dernier profil est repris', () => {
    const student = {name:'Sam',classe:'6e A'};
    const scores = {1:12300,2:5000,3:600};
    const old = F.fromLegacy(student,scores);
    assert.equal(old.active,old.players[0].id);
    assert.equal(old.players[0].name,student.name);
    assert.equal(old.players[0].classe,student.classe);
    assert.deepEqual(old.players[0].records,{});
    assert.deepEqual(old.device,{classic1:12300,classic2:5000,classic3:600});
    assert.equal(F.fromLegacy(null,scores).players.length,0);
    assert.equal(F.fromLegacy().players.length,0);
});

test('séparation des records par mode, niveau et personne, invité sans profil', () => {
    const data = F.fromLegacy({name:'Sam',classe:'6e A'},{1:5000});
    const p = data.players[0];
    const other = F.fromLegacy({name:'Sam',classe:'6e B'}).players[0];
    F.remember(data,p,{mode:'classic',level:1,score:400});
    F.remember(data,p,{mode:'decision',level:1,score:9});
    F.remember(data,other,{mode:'classic',level:1,score:600});
    F.remember(data,null,{mode:'classic',level:2,score:8800});
    assert.deepEqual(p.records,{classic1:400,decision1:9});
    assert.deepEqual(other.records,{classic1:600});
    assert.deepEqual(data.device,{classic1:5000,decision1:9,classic2:8800});
    assert.equal(p.history.length,2);
});
test('l’historique garde les 50 parties récentes et conserve les anciens records', () => {
    const data = F.fromLegacy({name:'Sam'});
    const p = data.players[0];
    for (let i=1;i<=53;i++) F.remember(data,p,{mode:'classic',level:1,score:1000-i});
    assert.equal(p.history.length,50);
    assert.equal(p.history[0].score,947);
    assert.equal(p.records.classic1,999);
});

for (const base of ['/', '/Simplification-de-fractions/']) {
    test('démarrage, ressources et caches isolés sous '+base, async () => {
        const scope = 'https://example.test'+base;
        const manifest = JSON.parse(read('manifest.json'));
        assert.equal(new URL(manifest.start_url,scope).href,scope);
        assert.equal(new URL(manifest.scope,scope).href,scope);
        const listeners = {};
        const paths = [];
        const deleted = [];
        const current = 'fracstrike-'+base+'-'+manifest.version;
        const old = 'fracstrike-'+base+'-1.0.0';
        const self = {registration:{scope},addEventListener:(type,fn)=>listeners[type]=fn,
            skipWaiting:async()=>{},clients:{claim:async()=>{}}};
        const caches = {
            open: async name => {
                assert.equal(name,current);
                return {addAll:async requests=>requests.forEach(req=>paths.push(req.url))};
            },
            keys:async()=>['another-site-v1','fracstrike-v3',old,current,'fracstrike-/other/-1.1.0'],
            delete:async k=>deleted.push(k)
        };
        vm.runInNewContext(read('service-worker.js'),{self,caches,URL,Request});
        for (const type of ['install','activate']) {
            let done;
            listeners[type]({waitUntil(task){done=task}});
            await done;
        }
        assert.deepEqual(deleted,base==='/'?['fracstrike-v3',old]:[old]);
        assert(paths.every(url=>url.startsWith(scope)));
        for (const url of paths) assert(read(new URL(url).pathname.slice(base.length)||'index.html').length);
        const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"/g)];
        assert.equal(scripts.length,2);
        for (const [,script] of scripts) assert(paths.includes(new URL(script,scope).href));
    });
}
