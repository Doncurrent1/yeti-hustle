// Install once, after the game script. All buttons keep Muse's own handlers.
(() => {
  const byId = id => document.getElementById(id);
  const paths = {
    home:'M3 11l9-8 9 8v10h-6v-7H9v7H3Z',
    gigs:'M3 7h18v14H3z M8 7V4h8v3 M3 12h18m-9 0v3',
    bank:'M2 9l10-6 10 6H2Zm4 3v6m6-6v6m6-6v6M3 21h18',
    market:'M3 10l2-6h14l2 6q-2 5-6 1-3 4-6 0-4 4-6-1ZM5 14v7h14v-7',
    hangout:'M5 8h14l2 13H3ZM9 10V6a3 3 0 016 0v4',
    stadium:'M2 8a10 4 0 1020 0 10 4 0 10-20 0Zm0 0 3 10q7 4 14 0l3-10',
    fishing:'M3 8c4-3 8-3 12 0l5-3v8l-5-3c-4 3-8 3-12 0ZM7 8h.01M3 17q3-2 6 0t6 0t6 0',
    square:'M3 21V10l9-6 9 6v11M2 21h20M8 21v-6h8v6M12 4V2',
    phone:'M6 2h12v20H6zM11 18h2',
    gym:'M2 10v4m3-8v12m14-12v12m3-8v4M5 12h14',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    next:'M8 5l7 7-7 7'
  };
  const icon = key => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+(paths[key]||paths.next)+'"/></svg>';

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
      // Ignore zero-size hidden labels and reserve real navigation controls.
      // The physical Board/Home CTA is the same button, never a duplicated
      // floating action; if its projected pin overlaps the hero, find the
      // closest safe on-screen slot instead of making the action inaccessible.
      if(typeof navigationUI!=='undefined')occupied.push(...(navigationUI?.occupiedRects?.()||[]));
      const solid=occupied.filter(r=>r.right>r.left&&r.bottom>r.top);
      const overlaps=(a,b)=>a.left<b.right+5&&a.right>b.left-5&&a.top<b.bottom+5&&a.bottom>b.top-5;
      const shown=Object.values(labelEls).filter(el=>!el.hidden&&el.style.display!=='none');
      for (const el of shown) {
        el.style.visibility='';
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        let hide=solid.some(b=>overlaps(r,b));
        if(hide&&el.classList.contains('here')){
          const w=r.width,h=r.height,mid=(r.left+r.right)/2,bottom=r.bottom,margin=8;
          const xs=[mid,innerWidth/2,w/2+margin,innerWidth-w/2-margin];
          const ys=[bottom,h+margin,innerHeight-margin,innerHeight*.62,innerHeight*.78];
          for(const b of solid){xs.push(b.left-w/2-7,b.right+w/2+7);ys.push(b.top-7,b.bottom+h+7);}
          let best=null,score=Infinity;
          for(const cx of xs)for(const by of ys){
            if(cx-w/2<margin||cx+w/2>innerWidth-margin||by-h<margin||by>innerHeight-margin)continue;
            const box={left:cx-w/2,right:cx+w/2,top:by-h,bottom:by};
            if(solid.some(b=>overlaps(box,b)))continue;
            const d=(cx-mid)**2+(by-bottom)**2;
            if(d<score){score=d;best={cx,by,box};}
          }
          if(best){el.style.left=best.cx+'px';el.style.top=best.by+'px';solid.push(best.box);hide=false;continue;}
          // A physical entrance must stay actionable, even if the only remaining slot overlaps the avatar.
          hide=false;
        }
        el.style.visibility=hide?'hidden':'';
        if(!hide)solid.push(r);
      }
    };
  }

  function mount() {
    if (!window.yeti || !window.renderer) return;
    const lighting = alpineTown();
    declutter();
    byId('phoneBtn').firstChild.remove();
    byId('phoneBtn').insertAdjacentHTML('afterbegin',icon('phone'));
    [...byId('navRow').children].forEach((btn,i) => {
      btn.insertAdjacentHTML('afterbegin',icon(LOCATIONS[i].id));
    });
    const weather = document.createElement('div');
    weather.id = 'alpineWeather';
    weather.setAttribute('aria-hidden','true');
    byId('scene').append(weather);
    // A miniature celestial readout remains visible even when the isometric
    // terrain fills the viewport and naturally occludes the far-plane sky.
    const celestial=document.createElement('i');celestial.className='visualCelestial';celestial.dataset.kind='sun';celestial.setAttribute('aria-hidden','true');byId('statDay').querySelector('.k')?.append(celestial);
    const phaseLabel = document.createElement('span');
    phaseLabel.className = 'phase';
    byId('statDay').append(phaseLabel);
    const meter = byId('energyBar');
    meter.setAttribute('role','progressbar');
    meter.setAttribute('aria-label','Energy');
    function refresh() {
      const phase = window.yetiVisualClock?.snapshot().phase || phaseForEnergy(S.energy);
      if(!document.body.classList.contains("living-weather"))lighting(phase==='evening'?'afternoon':phase);
      document.body.dataset.weather = S.weather;
      phaseLabel.textContent = phase+' · '+S.weather;phaseLabel.title='Visual time is separate from energy and settlement.';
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
