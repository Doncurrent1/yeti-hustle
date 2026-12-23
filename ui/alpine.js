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
    const town = scene.children.find(group => group.isGroup && group.children[0]?.geometry?.parameters?.width === 21);
    const palette = new Map([[0x4ecb5d,0xc3e2ee],[0x7a4a28,0x507594],[0x5d3820,0x294965],
      [0xf2ead8,0x93b9ce],[0xa259e6,0x26677a],[0xf25ba4,0xdc6650]]);
    town?.traverse(obj => {
      const color = obj.material?.color;
      if (color && palette.has(color.getHex())) color.setHex(palette.get(color.getHex()));
    });
    OUTLINE.opacity = .22;
    // Snow caps and faceted ridges outside the playable island.
    for (let i = -6; i <= 6; i++) {
      const h = 6 + 2.7*Math.cos(i*4);
      const x = i*3-13, z = -13-i*3;
      scene.add(cone(6,h,i%2 ? 0xa2c4d9 : 0x89afcf,x,h/2-6,z,6),
                cone(2.55,h*.42,0xf6fbff,x,h*.79-5.94,z,6));
    }
    for (const [x,z,h] of [[-9,-8,4],[-7,-9,3],[-9,4,3],[7,-9,4],[9,-8,2.6],[8,7,3],[-7,8,3.5],[6,9,2]]) {
      scene.add(cone(.26,1.7,0x694e43,x,.7,z));
      for (let j=0;j<2;j++) {
        const r = h*(.3-j*.08), y = h*(.45+j*.23);
        scene.add(cone(r,h*.54,0x1e6a66,x,y,z),cone(r*.78,h*.43,0xf2faff,x,y+h*.07,z));
      }
    }
    // A separate depth pass keeps the animated rig and equipped items above roofs.
    const front = new THREE.Scene();
    const light = new THREE.DirectionalLight(0xfff6df,1.3);
    light.position.set(5,10,8);
    front.add(yeti, light, new THREE.HemisphereLight(0xebffff,0x587489,1.1));
    yeti.scale.setScalar(1.13);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1,1.09,36),new THREE.MeshBasicMaterial({color:0xffcf51}));
    ring.rotation.x = -Math.PI/2;
    front.add(ring);
    // Clamp the projected player inside the clear area without moving any world targets.
    const projected = new THREE.Vector3();
    const chrome = {top:0,bottom:0};
    const measure = new ResizeObserver(() => {
      chrome.top = byId('hud').getBoundingClientRect().bottom;
      chrome.bottom = byId('bottomBar').getBoundingClientRect().top;
      document.documentElement.style.setProperty('--hud-bottom',chrome.top+'px');
    });
    for (const id of ['hud','bottomBar']) measure.observe(byId(id));
    const render = renderer.render.bind(renderer);
    renderer.render = (world, view) => {
      if (world === scene && playing && chrome.bottom > chrome.top) {
        view.updateMatrixWorld();
        projected.copy(yeti.position).project(view);
        const scale = innerHeight/(view.top-view.bottom);
        const x = (1+projected.x)*innerWidth/2, y = (1-projected.y)*innerHeight/2;
        const limit = 2*scale;
        view.translateX((x-clamp(x,limit,innerWidth-limit))/scale);
        view.translateY((clamp(y,chrome.top+5*scale,chrome.bottom-scale)-y)/scale);
      }
      render(world, view);
      if (world !== scene) return;
      ring.position.copy(yeti.position);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try { renderer.clearDepth(); render(front,view); }
      finally { renderer.autoClear = clear; }
    };
    const sun = scene.children.find(o => o.isDirectionalLight);
    return phase => {
      sun.color.setHex({morning:0xfff3df,afternoon:0xffc087,night:0x82aaff}[phase]);
      sun.intensity = phase === 'night' ? .43 : 1.25;
    };
  }

  function declutter() {
    const place = window.positionLabels;
    const point = new THREE.Vector3();
    window.positionLabels = () => {
      place();
      if (!playing) return;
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
      lighting(phase);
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
