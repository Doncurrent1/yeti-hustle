// Install once, after the game script. All buttons keep Muse's own handlers.
(() => {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('alpine.css', document.currentScript.src);
  document.head.append(css);
  const byId = id => document.getElementById(id);
  const paths = {
    home:'M3 11l9-8 9 8v10h-6v-7H9v7H3Z',
    gigs:'M3 7h18v14H3z M8 7V4h8v3 M3 12h18m-9 0v3',
    bank:'M2 9l10-6 10 6H2Zm4 3v6m6-6v6m6-6v6M3 21h18',
    market:'M3 10l2-6h14l2 6q-2 5-6 1-3 4-6 0-4 4-6-1ZM5 14v7h14v-7',
    hangout:'M5 8h14l2 13H3ZM9 10V6a3 3 0 016 0v4',
    stadium:'M2 8a10 4 0 1020 0 10 4 0 10-20 0Zm0 0 3 10q7 4 14 0l3-10',
    phone:'M6 2h12v20H6zM11 18h2',
    gym:'M2 10v4m3-8v12m14-12v12m3-8v4M5 12h14',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    next:'M8 5l7 7-7 7'
  };
  const icon = key => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[key]+'"/></svg>';

  function cards(card) {
    card.scrollTop = 0;
    const title = card.querySelector('h2');
    if (!title) return;
    card.setAttribute('aria-label', title.textContent);
    const gym = [...card.querySelectorAll('.actionBtn')].find(b => b.querySelector('b')?.textContent.startsWith('Gym:'));
    if (gym) {
      const jump = document.createElement('button');
      jump.className = 'jump';
      jump.innerHTML = icon('gym')+' Go to gym';
      jump.onclick = () => gym.scrollIntoView({block:'center'});
      title.after(jump);
      gym.classList.add('workout');
    }
    const place = LOCATIONS.find(loc => loc.name === title.textContent)?.id;
    card.querySelectorAll('.actionBtn .ic').forEach(el => {
      el.innerHTML = icon(el.parentElement === gym ? 'gym' : place || 'next');
    });
    card.querySelectorAll('.medal').forEach((el,i) => {
      el.innerHTML = icon(['bank','phone','gigs','star','hangout','market','bank','home','star','stadium','phone','star'][i] || 'star');
      el.parentElement.dataset.status = el.closest('.locked') ? 'Locked' : 'Earned';
    });
    const phone = card.querySelector('.phoneHead');
    if (phone) phone.innerHTML = icon('phone')+' Burner phone';
    const score = card.querySelector('.scoreHero');
    if (score) score.insertAdjacentHTML('afterbegin','<strong>'+icon('star')+' SURVIVAL CARD</strong>');
  }

  function alpineTown() {
    OUTLINE.opacity=0;
    const sun=scene.children.find(o=>o.isDirectionalLight);
    return phase=>{
      if(!sun)return;
      sun.color.setHex({morning:0xfff1d5,afternoon:0xffc087,night:0x88aaff}[phase]);
      sun.intensity=phase==='night'?.48:1.42;
    };
  }

  function declutter() {
    const place = window.positionLabels;
    const point = new THREE.Vector3();
    window.positionLabels = () => {
      place();
      if (!playing || window.__noWebGL) return;
      point.copy(yeti.position).project(camera);
      const x = (1+point.x)*innerWidth/2, y = (1-point.y)*innerHeight/2;
      const unit = innerHeight/(camera.top-camera.bottom);
      const occupied = [{left:x-2*unit,right:x+2*unit,top:y-5*unit,bottom:y+unit},
        byId('hud').getBoundingClientRect(),byId('bottomBar').getBoundingClientRect()];
      if (byId('toast').classList.contains('show')) occupied.push(byId('toast').getBoundingClientRect());
      const list = Object.values(labelEls).map(el => [el,el.getBoundingClientRect()]);
      for (const [el,r] of list) {
        const hide = occupied.some(b => r.left < b.right+5 && r.right > b.left-5 && r.top < b.bottom+5 && r.bottom > b.top-5);
        el.style.visibility = hide ? 'hidden' : '';
        if (!hide) occupied.push(r);
      }
    };
  }

  function mount() {
    if (!window.yeti || !window.renderer) return;
    const lighting = alpineTown();
    declutter();
    byId('googleBtn').before(byId('playBtn'));
    if (byId('continueBtn').hidden) byId('playBtn').textContent = 'Play as Guest';
    byId('title').querySelector('.tag').textContent = '30 days. One mountain town. Make it yours.';
    byId('title').querySelector('.how').textContent = 'Take gigs, dodge scams and grow your savings before the season ends.';
    byId('title').querySelector('.foot').textContent = 'No login required  ·  Google is optional for testnet badges';
    byId('phoneBtn').firstChild.remove();
    byId('phoneBtn').insertAdjacentHTML('afterbegin',icon('phone'));
    [...byId('navRow').children].forEach((btn,i) => {
      btn.insertAdjacentHTML('afterbegin',icon(LOCATIONS[i].id));
    });
    const weather = document.createElement('div');
    weather.id = 'alpineWeather';
    weather.setAttribute('aria-hidden','true');
    byId('scene').append(weather);
    const phaseLabel = document.createElement('span');
    phaseLabel.className = 'phase';
    byId('statDay').append(phaseLabel);
    const meter = byId('energyBar');
    meter.setAttribute('role','progressbar');
    meter.setAttribute('aria-label','Energy');
    function refresh() {
      const phase = phaseForEnergy(S.energy);
      if(!document.body.classList.contains("living-weather"))lighting(phase);
      document.body.dataset.weather = S.weather;
      phaseLabel.textContent = phase+' · '+S.weather;
      meter.setAttribute('aria-valuenow',S.energy);
      byId('statEnergy').classList.toggle('low',S.energy<=25);
    }
    refresh();
    new MutationObserver(refresh).observe(byId('energyPct'),{childList:true});
    for (const id of ['panelCard','modalCard']) {
      const card = byId(id);
      new MutationObserver(() => cards(card)).observe(card,{childList:true});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount);
  else mount();
})();
