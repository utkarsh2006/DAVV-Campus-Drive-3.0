import './style.css';
import { CampusScene } from './scenes/CampusScene.js';
import { places } from './data/places.js';
import { mapSvg, mapPercent } from './mapView.js';
import './addon.js';
import { startPlay } from './play/play.js';
import { gaugeSvg, updateGauge } from './gauge.js';

const app=document.querySelector('#app');
app.innerHTML=`
  <main class="game-shell">
    <div id="world" class="world"></div>
    <header class="topbar">
      <a class="brand" href="#" aria-label="DAVV Explorer home"><span class="brand-mark">D</span><span>DAVV <b>EXPLORER</b><small>TAKSHASHILA · INDORE</small></span></a>
      <div class="top-actions"><span class="live-dot"></span><span class="build-tag">CAMPUS SIMULATOR <b>2.0</b></span><button id="mapButton" class="icon-button" title="Open campus map (M)">⌖ <span>MAP</span></button></div>
    </header>
    <section class="dash" aria-label="Speedometer">
      ${gaugeSvg()}
      <div class="dash-read"><strong id="speed">0</strong><em>KM/H</em><span id="compass">N 000°</span></div>
      <div class="dash-row">
        <div><small>TRIP</small><b><span id="distance">0.00</span> km</b></div>
        <div><small>PLACES</small><b><span id="found">0</span>/${places.length}</b></div>
      </div>
      <div class="dash-stamina"><small>STAMINA</small><div class="meter"><i id="staminaBar"></i></div></div>
    </section>
    <section class="intro" id="intro">
      <div class="eyebrow"><span></span> OPEN-WORLD CAMPUS RIDE</div>
      <h1>YOUR CAMPUS.<br><i>YOUR</i> ADVENTURE.</h1>
      <p>Grab your cycle and explore a 3D-inspired Takshashila campus. Discover landmarks, set GPS waypoints and ride at your own pace.</p>
      <button id="startButton" class="primary-button">START RIDING <span>↗</span></button>
      <div class="disclaimer">DEMO WORLD · LAYOUT TRACED FROM THE CAMPUS MAP</div>
    </section>
    <aside class="place-card" id="placeCard"><small>NEARBY LANDMARK</small><strong id="placeName">Main Gate</strong><p id="placeDescription">Start your ride and explore the campus.</p></aside>
    <footer class="controls-hint"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> RIDE</span><span><kbd>SHIFT</kbd> SPRINT</span><span><kbd>SPACE</kbd> BRAKE</span><span><kbd>M</kbd> MAP</span><span><kbd>C</kbd> CAMERA</span><span><kbd>B</kbd> BELL</span><span><kbd>R</kbd> RESPAWN</span></footer>
    <section class="map-overlay" id="mapOverlay" aria-label="Campus map">
      <div class="map-panel"><div class="map-head"><div><small>DAVV · INDORE</small><h2>Campus map</h2></div><button id="closeMap" class="close-button" aria-label="Close map">×</button></div>
        <p class="map-note">Layout traced from the campus map by Santosh Kansal and the IT Centre, DAVV. Select a landmark to set a GPS waypoint.</p>
        <div class="map-canvas" id="mapCanvas">${mapSvg()}<div class="map-you" id="mapYou">YOU</div><div class="map-pins" id="mapPins"></div></div>
        <div class="place-list" id="placeList"></div>
        <div class="map-legend"><span><i class="you-dot"></i> YOU</span><span><i class="pin-dot"></i> LANDMARK</span></div>
      </div>
    </section>
    <div class="toast" id="toast"></div>
  </main>`;

const world=document.querySelector('#world');
const game=new CampusScene(world);
const $=id=>document.getElementById(id);
let started=false,toastTimer;
const found=new Set();
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1900);}
function openMap(){ $('mapOverlay').classList.add('open'); }
function closeMap(){ $('mapOverlay').classList.remove('open'); }
function setWaypoint(p){game.setWaypoint(p);$('placeName').textContent=p.name;$('placeDescription').textContent=p.description;closeMap();toast(`GPS waypoint set: ${p.name}`);}
places.forEach(p=>{
  const pin=document.createElement('button');pin.className='map-pin';Object.assign(pin.style,mapPercent(p.x,p.z));pin.title=p.name;pin.setAttribute('aria-label',`Set waypoint: ${p.name}`);pin.addEventListener('click',()=>setWaypoint(p));$('mapPins').append(pin);
  const item=document.createElement('button');item.className='place-row';item.innerHTML=`<span class="place-symbol">⌖</span><span><b>${p.name}</b><small>${p.type}</small></span><span class="place-arrow">↗</span>`;item.addEventListener('click',()=>setWaypoint(p));$('placeList').append(item);
});
$('startButton').addEventListener('click',()=>{started=true;$('intro').classList.add('hidden');world.focus?.();toast('Ride started · Explore the campus!');});
$('mapButton').addEventListener('click',openMap);$('closeMap').addEventListener('click',closeMap);
$('mapOverlay').addEventListener('click',e=>{if(e.target===$('mapOverlay'))closeMap();});
window.addEventListener('keydown',e=>{
  if(e.target.matches?.('input, select'))return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.code==='KeyM'||e.code==='Escape'){if($('mapOverlay').classList.contains('open'))closeMap();else openMap();return;}
  if(e.code==='KeyR'){game.respawn();toast('Back at the main gate.');return;}
  if(e.code==='KeyC'){toast(`Camera: ${game.toggleCamera()}`);return;}
  if(e.code==='KeyB'){toast('🔔 Bicycle bell!');return;}
  game.setKey(e.code,true);
});
window.addEventListener('keyup',e=>game.setKey(e.code,false));
window.addEventListener('blur',()=>game.keys.clear());
// Pointer drag to look around; wheel zooms the chase camera.
let dragging=false,lastX=0,lastY=0;
world.addEventListener('pointerdown',e=>{if(e.button===0){dragging=true;lastX=e.clientX;lastY=e.clientY;world.setPointerCapture(e.pointerId);}});
world.addEventListener('pointermove',e=>{if(!dragging||$('mapOverlay').classList.contains('open'))return;const dx=e.clientX-lastX;lastX=e.clientX;lastY=e.clientY;game.heading-=dx*.003;game.pitch=Math.max(-.7,Math.min(.5,game.pitch-(e.clientY-lastY)*.003));lastY=e.clientY;game.rider.rotation.y=game.heading;});
world.addEventListener('pointerup',()=>dragging=false);world.addEventListener('pointercancel',()=>dragging=false);
world.addEventListener('wheel',e=>{game.zoom=Math.min(5,Math.max(.6,game.zoom*(e.deltaY>0?1.1:.9)));},{passive:true});
startPlay(game);
game.onStats=({speed,stamina,distance,position})=>{
  updateGauge(speed,game.heading,game.sprinting);$('distance').textContent=(distance/1000).toFixed(2);$('staminaBar').style.width=`${stamina}%`;
  Object.assign($('mapYou').style,mapPercent(position.x,position.z));
  if(started)places.forEach(p=>{if(!found.has(p.id)&&Math.hypot(position.x-p.x,position.z-p.z)<p.r){found.add(p.id);$('found').textContent=found.size;toast(`Discovered: ${p.name}`);}});
  if(started){let nearest=places.reduce((best,p)=>{const d=Math.hypot(position.x-p.x,position.z-p.z);return d<best.d?{p,d}:best;},{p:places[0],d:Infinity});if(nearest.d<nearest.p.r+6){$('placeName').textContent=nearest.p.name;$('placeDescription').textContent=nearest.p.description;}}
};
