// Frac-Strike 1.1.0
(() => {
'use strict';
const {rounds:TOTAL_ROUNDS,levels,gcd} = Fractions;
const $ = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id,node]));
$.numpadBtns = document.querySelectorAll('.numpad-btn');
const levelCards = document.querySelectorAll('.level-card');
const S = {
    soundEnabled:true, level:1, mode:'classic', phase:'idle',
    currentChainSteps:[], divisorInput:'', roundResults:[], combo:0
};
const modeName = mode => mode === 'decision' ? 'Je simplifie ou je m’arrête ?' : 'Simplification';
const node = (type,text,css) => {
    const n = document.createElement(type);
    if (text !== undefined) n.textContent = text;
    if (css) n.className = css;
    return n;
};
function showScreen(screen) {
    for (const el of document.querySelectorAll('.screen')) el.classList.toggle('active',el === screen);
    screen.scrollTop = 0;
    if (screen !== $.welcomeScreen) screen.focus({preventScroll:true});
}

// Une échéance par action. L'aide suspend aussi les étapes intermédiaires et le passage au calcul suivant.
const timers = new Map();
let paused = false;
function cancel(key) {
    clearTimeout(timers.get(key)?.handle);
    timers.delete(key);
}
function cancelAll() {
    for (const key of timers.keys()) cancel(key);
}
function runTimer(key,t) {
    t.due = Date.now()+t.left;
    t.handle = setTimeout(() => {
        timers.delete(key);
        t.action();
    },t.left);
}
function later(key,ms,action) {
    cancel(key);
    const t = {left:ms,action};
    timers.set(key,t);
    if (!paused) runTimer(key,t);
}
function openHelp() {
    if (paused || S.phase === 'idle') return;
    if (S.phase === 'input') S.helped = true;
    paused = true;
    for (const t of timers.values()) {
        clearTimeout(t.handle);
        t.left = Math.max(0,t.due-Date.now());
    }
    $.gameScreen.classList.add('paused');
    $.helpModal.showModal();
    $.helpModal.scrollTop = 0;
    $.helpTitle.focus({preventScroll:true});
}
function resume() {
    if (!paused) return;
    paused = false;
    $.gameScreen.classList.remove('paused');
    for (const [key,t] of timers) runTimer(key,t);
    $.helpBtn.focus({preventScroll:true});
}

/* ========== AUDIO ========== */
var SFX=(function(){
    var ctx;
    function gc(){if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();return ctx}
    function t(f,d,ty,v){if(!S.soundEnabled)return;try{var c=gc(),o=c.createOscillator(),g=c.createGain();o.type=ty||'sine';o.frequency.value=f;g.gain.setValueAtTime(v||.15,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+d);o.connect(g);g.connect(c.destination);o.start(c.currentTime);o.stop(c.currentTime+d)}catch(e){}}
    return{
        click:function(){t(800,.04,'square',.07)},
        success:function(){t(523,.12);setTimeout(function(){t(659,.12)},80);setTimeout(function(){t(784,.16)},160)},
        perfect:function(){t(523,.1);setTimeout(function(){t(659,.1)},70);setTimeout(function(){t(784,.1)},140);setTimeout(function(){t(1047,.22)},210)},
        error:function(){t(220,.22,'sawtooth',.1)},
        strike:function(){t(380,.12,'triangle',.08)},
        levelUp:function(){[523,587,659,784,1047].forEach(function(f,i){setTimeout(function(){t(f,.1)},i*70)})}
    };
})();

// Les clés historiques restent lisibles. Un record de l'appareil ne devient jamais un record personnel.
const key = 'fs_profiles_v1';
let data, active = null, explicitNew = false, blocked = false;
function warn(text) {
    $.storageNotice.textContent = text;
    $.storageNotice.hidden = !text;
}
function readData() {
    try {
        const raw = localStorage.getItem(key);
        if (raw !== null) {
            const saved = JSON.parse(raw);
            if (saved?.schema !== 1 || !Array.isArray(saved.players) || !saved.device ||
                !saved.players.every(p => p && typeof p.name === 'string' && typeof p.classe === 'string' &&
                    Array.isArray(p.history) && p.records && p.id)) throw Error('Format inconnu');
            return saved;
        }
        return Fractions.fromLegacy(JSON.parse(localStorage.getItem('fs_student')),
            JSON.parse(localStorage.getItem('fs_hs')));
    } catch {
        blocked = true;
        warn('Sauvegarde inaccessible. Tes progrès resteront dans cet onglet. Les données existantes sont conservées.');
        return Fractions.fromLegacy();
    }
}
function persist() {
    if (blocked) return false;
    try {
        localStorage.setItem(key,JSON.stringify(data));
        warn('');
        return true;
    } catch {
        warn('Enregistrement impossible. Les nouveaux progrès restent dans cet onglet.');
        return false;
    }
}
const matching = (name,classe) => data.players.filter(p => p.name === name && p.classe === classe);
function profileName(p) {
    const list = matching(p.name,p.classe);
    return p.name + (p.classe ? ' · '+p.classe : '') + (list.length > 1 ? ' · n°'+(list.indexOf(p)+1) : '');
}
function fillProfiles() {
    $.profile.replaceChildren(new Option('Nouveau profil',''));
    for (const p of data.players) $.profile.add(new Option(profileName(p),p.id));
    $.profileRow.hidden = !data.players.length;
}
function showScores() {
    $.highScores.replaceChildren();
    function line(title,records) {
        const parts = [];
        const points = records['classic'+S.level];
        const right = records['decision'+S.level];
        if (points != null) parts.push(points.toLocaleString('fr-FR') + ' pts');
        if (right != null) parts.push('Décisions ' + right + '/10');
        if (!parts.length) return;
        const row = node('p');
        row.append(node('span',title),node('b',parts.join(' · ')));
        $.highScores.append(row);
    }
    if (active) line('Mon record',active.records);
    line('Record de l’appareil',data.device);
    $.highScores.hidden = !$.highScores.childElementCount;
    $.historyBtn.hidden = !active;
    $.profile.value = active?.id || '';
}
function setProfile(player,asNew=false) {
    active = player || null;
    explicitNew = asNew;
    $.studentName.value = active?.name || '';
    $.studentClass.value = active?.classe || '';
    $.identity.hidden = $.guestMode.checked;
    $.profileRow.hidden = !data.players.length || $.guestMode.checked;
    showScores();
}
function typedProfile() {
    const matches = matching($.studentName.value.trim(),$.studentClass.value.trim());
    if (!matches.includes(active)) active = !explicitNew && matches.length === 1 ? matches[0] : null;
    showScores();
}
function rememberPlayer() {
    const name = $.studentName.value.trim();
    const classe = $.studentClass.value.trim();
    if ($.guestMode.checked || !name) {
        active = null;
    } else {
        typedProfile();
        if (!active && !explicitNew && matching(name,classe).length > 1) {
            alert('Plusieurs profils portent ce prénom dans cette classe. Choisis ton profil dans la liste.');
            $.profile.focus();
            return false;
        }
        if (!active) {
            active = {id:'p'+(data.players.length+1),name,classe,records:{},history:[]};
            data.players.push(active);
            explicitNew = false;
            fillProfiles();
        }
    }
    data.active = active?.id || '';
    data.lastClass = active ? active.classe : '';
    data.guest = $.guestMode.checked;
    persist();
    showScores();
    return true;
}

async function importLegacy(file) {
    if (!file) return;
    $.legacyFile.value = '';
    try {
        if (file.size > 200000) throw Error();
        const raw = JSON.parse(await file.text());
        const unpack = x => typeof x === 'string' ? JSON.parse(x) : x;
        const old = Fractions.fromLegacy(unpack(raw.fs_student ?? raw),unpack(raw.fs_hs ?? raw));
        if (!old.players.length && !Object.keys(old.device).length) throw Error();
        for (const [k,v] of Object.entries(old.device)) data.device[k] = Math.max(v,data.device[k] || 0);
        const p = old.players[0];
        if (p && !matching(p.name,p.classe).length) {
            p.id = 'p'+(data.players.length+1);
            data.players.push(p);
        }
        fillProfiles();
        setProfile(active,explicitNew);
        $.importResult.textContent = persist() ? 'Import terminé. Les meilleurs records ont été conservés.' :
            'Import temporaire dans cet onglet.';
    } catch {
        $.importResult.textContent = 'Fichier non reconnu. Utilise une sauvegarde JSON avec fs_hs ou fs_student.';
    }
}

function showHistory() {
    if (!active) return;
    $.historyTitle.textContent = 'Historique · ' + profileName(active);
    $.historyList.replaceChildren();
    for (const g of active.history) {
        const row = node('details',undefined,'history-entry');
        const date = new Date(g.date).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});
        const score = g.mode === 'decision' ? g.score+'/10' : g.score+' pts';
        row.append(node('summary',date+' · '+levels[g.level]+' · '+score),node('small',modeName(g.mode)));
        row.append(node('p','Sans erreur · '+g.clean+'/10 — Avec aide · '+g.assisted+'/10'));
        if (g.mode === 'classic') row.append(node('p','En une division · '+g.single+'/10'));
        for (const r of g.items) row.append(node('div',r,'chain-note'));
        $.historyList.append(row);
    }
    if (!active.history.length) $.historyList.textContent = 'Termine ta première partie pour la retrouver ici.';
    $.historyModal.showModal();
    $.historyModal.scrollTop = 0;
}

function setLevel(level) {
    S.level = level;
    for (const card of levelCards) {
        const selected = Number(card.dataset.level) === level;
        card.classList.toggle('selected',selected);
        card.setAttribute('aria-pressed',String(selected));
    }
    showScores();
}
function updateProgress() {
    $.progressBar.replaceChildren();
    for (let i=0;i<TOTAL_ROUNDS;i++) {
        const result = S.roundResults[i];
        const css = result ? (result.errors ? 'retry' : 'done') : i === S.round-1 ? 'current' : '';
        $.progressBar.append(node('div',undefined,'progress-dot '+css));
    }
}
function updateHeader() {
    $.roundValue.textContent = S.round;
    $.scoreValue.textContent = S.mode === 'classic' ? S.score : S.score+'/10';
    $.comboBadge.hidden = S.mode === 'decision';
    $.comboValue.textContent = '×'+Math.max(1,S.combo);
    $.comboBadge.className = 'combo-badge'+(S.combo>=5?' fire':S.combo>=3?' hot':'');
    updateProgress();
}
function showFeedback(text,kind,duration) {
    cancel('message');
    $.feedback.textContent = text;
    $.feedback.className = 'feedback visible '+kind;
    if (duration) later('message',duration,clearFeedback);
}
function clearFeedback() {
    cancel('message');
    $.feedback.className = 'feedback';
    $.feedback.textContent = '';
}

/* ========== CHAIN BUILDING ========== */
function clearChain(){$.chain.innerHTML='';S.currentChainSteps=[]}

function addChainFraction(num,den,isIrreducible){
    var frac=document.createElement('div');
    frac.className='chain-frac entrance'+(isIrreducible?' irreducible':'');
    frac.innerHTML='<div class="cf-num">'+num+'</div><div class="cf-bar"></div><div class="cf-den">'+den+'</div>';
    frac.setAttribute('aria-label',num+' sur '+den);
    $.chain.appendChild(frac);
    S.currentChainSteps.push({type:'frac',num:num,den:den,final:!!isIrreducible});
    return frac;
}

function addChainDecomp(qNum,factor,qDen){
    var frac=document.createElement('div');
    frac.className='chain-frac entrance';
    frac.innerHTML=
        '<div class="cf-num"><span class="cf-quot">'+qNum+'</span><span class="cf-times">&times;</span><span class="cf-factor">'+factor+'</span></div>'+
        '<div class="cf-bar"></div>'+
        '<div class="cf-den"><span class="cf-quot">'+qDen+'</span><span class="cf-times">&times;</span><span class="cf-factor">'+factor+'</span></div>';
    $.chain.appendChild(frac);
    S.currentChainSteps.push({type:'decomp',factor:factor,qNum:qNum,qDen:qDen});
    return frac;
}

function addChainEqual(){
    var eq=document.createElement('div');
    eq.className='chain-eq';
    eq.textContent='=';
    $.chain.appendChild(eq);
}


function scrollChainRight() {
    $.chainScroll.scrollLeft = $.chainScroll.scrollWidth;
}
function buildMiniChain(steps){
    var container=document.createElement('div');
    container.className='mini-chain';
    for(var i=0;i<steps.length;i++){
        if(i>0){
            var eq=document.createElement('div');
            eq.className='chain-eq';eq.textContent='=';
            container.appendChild(eq);
        }
        var step=steps[i];
        if(step.type==='frac'){
            var frac=document.createElement('div');
            frac.className='chain-frac'+(step.final?' irreducible':'');
            frac.innerHTML='<div class="cf-num">'+step.num+'</div><div class="cf-bar"></div><div class="cf-den">'+step.den+'</div>';
            container.appendChild(frac);
        }else if(step.type==='decomp'){
            var frac2=document.createElement('div');
            frac2.className='chain-frac';
            frac2.innerHTML=
                '<div class="cf-num"><span class="cf-quot">'+step.qNum+'</span><span class="cf-times">&times;</span><span class="cf-factor struck">'+step.factor+'</span></div>'+
                '<div class="cf-bar"></div>'+
                '<div class="cf-den"><span class="cf-quot">'+step.qDen+'</span><span class="cf-times">&times;</span><span class="cf-factor struck">'+step.factor+'</span></div>';
            container.appendChild(frac2);
        }
    }
    return container;
}

function start(mode) {
    if (!rememberPlayer()) return;
    cancelAll();
    const decision = mode === 'decision';
    Object.assign(S,{score:0,combo:0,maxCombo:0,round:0,roundResults:[],mode,
        questions:decision ? Fractions.decisionSet(S.level) : []});
    $.gameScreen.classList.toggle('decision',decision);
    $.decisionPanel.hidden = !decision;
    document.querySelector('.divisor-area').hidden = decision;
    document.querySelector('.numpad-area').hidden = decision;
    $.prompt.textContent = decision ? 'Je simplifie ou je m’arrête ?' : 'Trouve un diviseur commun';
    showScreen($.gameScreen);
    nextRound();
}
function menu() {
    cancelAll();
    S.phase = 'idle';
    setProfile(active);
    showScreen($.welcomeScreen);
}
function inputEnabled() {
    return S.phase === 'input' && !paused;
}
function setPhase(phase) {
    S.phase = phase;
    for (const btn of $.numpadBtns) btn.disabled = phase !== 'input';
    $.hintBtn.hidden = phase !== 'input';
    $.decisionChoices.hidden = phase !== 'input';
    $.nextBtn.hidden = true;
    $.reason.hidden = true;
}
function nextRound() {
    cancelAll();
    if (S.round === TOTAL_ROUNDS) return finish();
    const q = S.mode === 'decision' ? S.questions[S.round] : Fractions.classic(S.level);
    Object.assign(S,{round:S.round+1,currentNum:q.num,currentDen:q.den,steps:0,mistakes:[],helped:false});
    clearChain();
    addChainFraction(q.num,q.den,false);
    $.chainScroll.scrollLeft = 0;
    setPhase('input');
    updateHeader();
    resetHint();
    setInput('');
    document.querySelector('.game-body').scrollTop = 0;
}
function resetHint() {
    S.hintStage = 0;
    $.hintBtn.textContent = 'Un indice';
    clearFeedback();
}
function scheduleHint() {
    cancel('hint');
    if (S.mode === 'classic' && inputEnabled()) later('hint',8000,showHint);
}
function showHint() {
    if (!inputEnabled()) return;
    cancel('hint');
    S.helped = true;
    S.hintStage = Math.min(2,S.hintStage+1);
    showFeedback(Fractions.hint(S.currentNum,S.currentDen,S.hintStage),'hint');
    $.hintBtn.textContent = S.hintStage === 1 ? 'Un autre indice' : 'Revoir l’indice';
}
function setInput(value) {
    S.divisorInput = value;
    $.divisorDisplay.textContent = value || '?';
    $.divisorDisplay.classList.toggle('active',!!value);
    clearFeedback();
    scheduleHint();
}
function digit(d) {
    if (S.divisorInput.length < 3) {
        SFX.click();
        setInput(S.divisorInput+d);
    }
}
function submit() {
    if (!inputEnabled() || S.mode !== 'classic') return;
    const d = Number(S.divisorInput);
    if (!S.divisorInput || d < 2 || S.currentNum%d || S.currentDen%d) {
        let msg = 'Entre un nombre.';
        if (S.divisorInput) {
            S.mistakes.push(d);
            S.combo = 0;
            updateHeader();
            msg = d < 2 ? 'Le diviseur doit être au moins égal à 2.' : d+' ne divise pas les deux termes.';
        }
        setInput('');
        showFeedback(msg,'error',2500);
        SFX.error();
        return;
    }
    cancel('hint');
    setPhase('animation');
    S.steps++;
    setInput('');
    const n = S.currentNum/d, den = S.currentDen/d;
    addChainEqual();
    const decomp = addChainDecomp(n,d,den);
    scrollChainRight();
    later('strike',350,() => {
        for (const item of decomp.querySelectorAll('.cf-factor')) item.classList.add('struck');
        SFX.strike();
    });
    later('reduce',850,() => {
        S.currentNum = n;
        S.currentDen = den;
        addChainEqual();
        addChainFraction(n,den,gcd(n,den) === 1);
        scrollChainRight();
    });
    later('evaluate',1250,() => {
        if (gcd(n,den) === 1) return endClassic();
        setPhase('input');
        resetHint();
        showFeedback('Continue, tu peux encore simplifier.','info',2500);
        scheduleHint();
    });
}
function record(choice) {
    const first = S.currentChainSteps[0];
    const label = first.num+'/'+first.den;
    const errors = S.mistakes.length;
    const r = {label,choice,steps:S.steps,helped:S.helped,errors,
        refused:S.mistakes.slice(0,8),chain:S.currentChainSteps.slice()};
    S.roundResults.push(r);
    updateHeader();
    return r;
}
function endClassic() {
    setPhase('feedback');
    const direct = S.steps === 1 && !S.mistakes.length;
    S.score += (direct ? 300 : 100)*Math.max(1,S.combo);
    S.combo++;
    S.maxCombo = Math.max(S.maxCombo,S.combo);
    record();
    const text = S.mistakes.length ? 'Bien corrigé !' : direct ? 'En une division !' : 'Bravo, sans erreur !';
    showFeedback(text,'success');
    if (direct) SFX.perfect(); else SFX.success();
    later('next',1400,nextRound);
}
function decide(choice) {
    if (!inputEnabled() || S.mode !== 'decision') return;
    setPhase('feedback');
    const n = S.currentNum, d = S.currentDen;
    const reduce = gcd(n,d) > 1;
    const correct = reduce === choice;
    if (correct) { S.score++; SFX.success(); }
    else { S.mistakes.push(choice); SFX.error(); }
    record(choice);
    showFeedback(correct ? 'Bien vu !' : reduce ? 'Tu peux encore simplifier.' : 'Tu peux t’arrêter.',
        correct ? 'success' : 'error');
    $.reason.textContent = Fractions.explain(n,d);
    $.reason.hidden = false;
    $.nextBtn.textContent = S.round === TOTAL_ROUNDS ? 'Voir mon bilan' : 'Continuer';
    $.nextBtn.hidden = false;
    $.nextBtn.focus({preventScroll:true});
}
function detail(r) {
    const help = r.helped ? ' · Avec aide' : '';
    if (S.mode === 'decision') {
        return r.label + ' · ' + (r.choice ? 'Je simplifie' : 'Je m’arrête') +
            (r.errors ? ' · À revoir' : ' · Juste') + help;
    }
    const route = r.chain.filter(x => x.type === 'decomp').map(x => '÷ '+x.factor).join(' puis ');
    const errs = r.errors ? ' · '+r.errors+' essai'+(r.errors>1?'s':'')+' refusé'+(r.errors>1?'s':'')+
        ' ('+r.refused.join(', ')+(r.errors>8?'…':'')+')' : ' · Sans erreur';
    return r.label+' · '+route+errs+help;
}
function stat(label,value) {
    const row = node('div');
    row.append(node('span',label),node('span',value,'stat-hl'));
    $.certStats.append(row);
}
function finish() {
    if (S.phase !== 'feedback') return;
    S.phase = 'idle';
    cancelAll();
    const stats = Fractions.summary(S.roundResults);
    const date = new Date();
    const classic = S.mode === 'classic';
    const items = S.roundResults.map(detail);
    Fractions.remember(data,active,{...stats,date:date.toISOString(),mode:S.mode,level:S.level,score:S.score,items});
    persist();
    $.certTitle.textContent = ['','Série terminée !','Bien joué !','Excellent !'][stats.stars];
    $.certBadge.textContent = ['','✓','🌟','🏆'][stats.stars];
    $.certStudent.textContent = active ? profileName(active) : 'Invité';
    $.certDate.textContent = date.toLocaleDateString('fr-FR')+' · '+levels[S.level]+' · '+modeName(S.mode);
    $.certStars.replaceChildren();
    $.certStars.setAttribute('aria-label',stats.stars+(stats.stars === 1 ? ' étoile' : ' étoiles')+' sur 3');
    for (let i=0;i<3;i++) $.certStars.append(node('span','★','star'+(i<stats.stars?' earned':'')));
    $.finalScore.textContent = S.score+(classic ? '' : '/10');
    $.certStats.replaceChildren();
    stat(classic ? 'Sans erreur' : 'Décisions justes',stats.clean+'/10');
    if (classic) {
        stat('En une division',stats.single+'/10');
        stat('Essais refusés',stats.errors);
        stat('Meilleure série','×'+S.maxCombo);
    }
    stat('Avec aide',stats.assisted+'/10');
    $.certStats.append(node('small','2 étoiles dès 6 réussites sans erreur, 3 dès 9.'));
    $.chainsRecap.replaceChildren(node('h3',classic ? 'Chaînes d’égalités' : 'Mes décisions','chains-recap-title'));
    S.roundResults.forEach((r,i) => {
        const card = node('div',undefined,'mini-chain-card');
        card.append(node('strong',items[i],'chain-note'));
        if (classic) card.append(buildMiniChain(r.chain));
        else card.append(node('p',Fractions.explain(r.chain[0].num,r.chain[0].den)));
        $.chainsRecap.append(card);
    });
    showScreen($.resultScreen);
    SFX.levelUp();
}

for (const card of levelCards) card.onclick = () => setLevel(Number(card.dataset.level));
for (const field of [$.studentName,$.studentClass]) field.oninput = typedProfile;
$.profile.onchange = () => setProfile(data.players.find(p => p.id === $.profile.value),!$.profile.value);
$.changeBtn.onclick = () => {
    setProfile(null);
    data.active = '';
    data.lastClass = '';
    persist();
    $.studentName.focus();
};
$.guestMode.onchange = () => {
    setProfile(null);
    data.guest = $.guestMode.checked;
    data.active = '';
    data.lastClass = '';
    persist();
};
$.historyBtn.onclick = showHistory;
$.dataBtn.onclick = () => { $.importResult.textContent = ''; $.dataModal.showModal(); };
$.importBtn.onclick = () => $.legacyFile.click();
$.legacyFile.onchange = () => importLegacy($.legacyFile.files[0]);
$.playBtn.onclick = () => start('classic');
$.decisionBtn.onclick = () => start('decision');
$.replayBtn.onclick = () => start(S.mode);
$.quitBtn.onclick = $.menuBtn.onclick = menu;
$.hintBtn.onclick = showHint;
$.helpBtn.onclick = openHelp;
$.helpModal.onclose = resume;
for (const modal of document.querySelectorAll('dialog')) {
    modal.querySelector('.modal-close').onclick = () => modal.close();
    modal.onclick = e => {
        if (e.target !== modal) return;
        const b = modal.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close();
    };
}
$.simplifyBtn.onclick = () => decide(true);
$.stopBtn.onclick = () => decide(false);
$.nextBtn.onclick = () => {
    if (!paused && S.phase === 'feedback' && S.mode === 'decision') nextRound();
};
$.soundBtn.onclick = () => {
    S.soundEnabled = !S.soundEnabled;
    $.soundIcon.textContent = S.soundEnabled ? '🔊' : '🔇';
    $.soundBtn.setAttribute('aria-pressed',String(S.soundEnabled));
};
for (const btn of $.numpadBtns) {
    btn.onclick = () => {
        if (!inputEnabled() || S.mode !== 'classic') return;
        if (btn.dataset.digit !== undefined) digit(btn.dataset.digit);
        else if (btn.dataset.action === 'clear') setInput('');
        else submit();
    };
}
document.addEventListener('keydown',e => {
    if (paused || S.phase === 'idle' || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; }
    if (S.mode !== 'classic' || !inputEnabled()) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); digit(e.key); }
    else if (e.key === 'Enter') {
        if (e.target.closest('button') && !S.divisorInput) return;
        e.preventDefault();
        submit();
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setInput(e.key === 'Delete' ? '' : S.divisorInput.slice(0,-1));
    }
});

data = readData();
fillProfiles();
$.guestMode.checked = !!data.guest;
setProfile(data.players.find(p => p.id === data.active));
if (!active && !data.guest) $.studentClass.value = data.lastClass || '';
setLevel(1);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'})
        .catch(() => warn('Le jeu est disponible en ligne. Rouvre-le avec une connexion pour préparer le mode hors connexion.'));
}
})();
