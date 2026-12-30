import * as THREE from 'three';
import { places } from '../data/places.js';
import { toWorld, spawn } from '../data/campusMap.js';
import { buildWorld, blocked } from './world.js';

const START = toWorld(...spawn);

const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });

export class CampusScene {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.3, 1500);
    this.camera.position.set(0, 5.2, 12);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);
    this.clock = new THREE.Clock();
    this.keys = new Set();
    this.speed = 0;
    this.heading = Math.PI;
    this.distance = 0;
    this.stamina = 100;
    this.sprinting = false;
    this.braking = false;
    this.cameraMode = 0;
    this.boostTime = 0;
    this.pitch = -0.12; this.lean = 0; this.pedalPhase = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.waypoint = null;
    this.zoom = 1;
    Object.assign(this, buildWorld(this.scene));
    this.buildBike();
    this.buildCockpit();
    this.buildBeacon();
    this.resize();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.animate();
  }

  buildBike() {
    this.rider = new THREE.Group(); this.scene.add(this.rider);
    const frameMat=mat('#e0a63e',.42), rubber=mat('#202728'), metal=mat('#b8c4c0',.35), seatMat=mat('#27332f');
    const wheelGeo=new THREE.TorusGeometry(.72,.075,10,32);
    this.wheels=[];
    [-.82,.82].forEach(z=>{
      const wheel=new THREE.Mesh(wheelGeo,rubber); wheel.rotation.y=Math.PI/2; wheel.position.set(0,.82,z); wheel.castShadow=true; this.rider.add(wheel); this.wheels.push(wheel);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.18,12),metal); hub.rotation.x=Math.PI/2; hub.position.copy(wheel.position); this.rider.add(hub);
      for(let i=0;i<12;i++){const spoke=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.68,5),metal); spoke.position.copy(wheel.position); spoke.rotation.set(0,0,i*Math.PI/6); this.rider.add(spoke);}
    });
    const rod=(a,b,r=.055,m=frameMat)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,v.length(),8),m);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());o.castShadow=true;this.rider.add(o);};
    rod([0,1.1,-.82],[0,1.65,0]); rod([0,1.65,0],[0,1.1,.82]); rod([0,1.1,-.82],[0,1.1,.82]);
    rod([0,1.65,0],[0,1.7,.82],.045,metal); rod([0,1.7,.82],[0,1.65,.82],.045,metal);
    rod([0,1.65,0],[0,2.05,0],.045,metal); rod([-.45,2.05,0],[.45,2.05,0],.055,seatMat);
    // Simplified rider silhouette.
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.75,4,8),mat('#315f70')); body.position.set(0,2.25,-.05); body.rotation.x=-.35; body.castShadow=true; this.rider.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),mat('#b97851')); head.position.set(0,2.85,.02); this.rider.add(head);
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(.24,16,10,0,Math.PI*2,0,Math.PI/2),mat('#e2b64e')); helmet.position.set(0,2.94,.02); this.rider.add(helmet);
    this.rider.position.set(START.x,0,START.z); this.rider.rotation.y=this.heading;
  }

  resize(){const w=this.container.clientWidth||innerWidth,h=this.container.clientHeight||innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);}
  setKey(code,down){if(down)this.keys.add(code);else this.keys.delete(code);}
  setWaypoint(place){this.waypoint=place;this.beacon.visible=!!place;if(place)this.beacon.position.set(place.x,30,place.z);}
  buildBeacon(){this.beacon=new THREE.Mesh(new THREE.CylinderGeometry(1,1,60,16,1,true),new THREE.MeshBasicMaterial({color:'#ffd34d',transparent:true,opacity:.35,depthWrite:false,fog:false,side:THREE.DoubleSide}));this.beacon.visible=false;this.scene.add(this.beacon);}
  respawn(){this.boostTime=0;this.rider.position.set(START.x,0,START.z);this.heading=Math.PI;this.speed=0;this.rider.rotation.y=this.heading;}
  boost(seconds){this.boostTime=seconds;this.stamina=Math.min(100,this.stamina+35);if(this.speed>=0)this.speed=Math.max(this.speed,12);}
  toggleCamera(){this.cameraMode=(this.cameraMode+1)%3;return ['First person','Behind the cycle','Front view'][this.cameraMode];}
  // What the rider sees: handlebar, hands, arms and the front wheel.
  buildCockpit(){
    this.cockpit=new THREE.Group();this.scene.add(this.cockpit);
    this.handlebar=new THREE.Group();this.handlebar.position.z=1;this.cockpit.add(this.handlebar);
    const frame=mat('#e0a63e',.42),dark=mat('#202728'),metal=mat('#b8c4c0',.35),skin=mat('#b97851'),shirt=mat('#315f70');
    const rod=(a,b,r,m,parent=this.handlebar)=>{const A=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(A);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,v.length(),10),m);o.position.copy(A).addScaledVector(v,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());parent.add(o);};
    const ball=(x,y,z,r,m)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m);o.position.set(x,y,z);this.handlebar.add(o);return o;};
    rod([-.55,1.92,0],[.55,1.92,0],.035,metal);
    rod([0,1.92,0],[0,1.5,.08],.05,frame);
    rod([0,1.5,-.2],[0,1.5,1.05],.055,frame,this.cockpit);
    [-1,1].forEach(s=>{
      rod([s*.38,1.92,0],[s*.58,1.92,0],.055,dark);
      ball(s*.48,1.95,0,.085,skin);
      rod([s*.48,1.95,-.03],[s*.44,1.98,-.42],.06,skin);
      rod([s*.44,1.98,-.42],[s*.36,2.05,-.85],.085,shirt);
      rod([s*.08,1.5,.08],[s*.1,.82,.2],.035,frame);
    });
    ball(-.24,1.98,.02,.07,metal).scale.y=.6;   // bell
    this.frontWheel=new THREE.Group();this.frontWheel.position.set(0,.82,.2);this.handlebar.add(this.frontWheel);
    const tyre=new THREE.Mesh(new THREE.TorusGeometry(.72,.075,10,32),dark);tyre.rotation.y=Math.PI/2;this.frontWheel.add(tyre);
    for(let i=0;i<8;i++){const a=i*Math.PI/8,y=Math.cos(a)*.7,z=Math.sin(a)*.7;rod([0,y,z],[0,-y,-z],.012,metal,this.frontWheel);}
  }

  animate=()=>{requestAnimationFrame(this.animate);const dt=Math.min(this.clock.getDelta(),.04);this.update(dt);this.renderer.render(this.scene,this.camera);};
  update(dt){
    const forward=this.keys.has('KeyW')||this.keys.has('ArrowUp');
    const reverse=this.keys.has('KeyS')||this.keys.has('ArrowDown');
    const left=this.keys.has('KeyA')||this.keys.has('ArrowLeft');
    const right=this.keys.has('KeyD')||this.keys.has('ArrowRight');
    this.sprinting=(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'))&&forward&&this.stamina>1;
    this.braking=this.keys.has('Space');
    this.boostTime=Math.max(0,this.boostTime-dt);
    const boosted=this.boostTime>0, max=boosted?16.5:this.sprinting?15:9;
    const above=this.speed-max;                       // ease down after a boost instead of jolting
    if(above>0&&!reverse)this.speed=Math.max(max,this.speed-7*dt);
    else if(boosted&&!reverse)this.speed=Math.min(max,this.speed+22*dt);
    else if(forward)this.speed=Math.min(max,this.speed+(this.sprinting?8:5)*dt);
    else if(reverse)this.speed=Math.max(-3,this.speed-4*dt);
    else this.speed*=Math.pow(.94,dt*60);
    if(this.braking)this.speed*=Math.pow(.72,dt*60);
    if(Math.abs(this.speed)<.025||this.frozen)this.speed=0;
    if(this.sprinting)this.stamina=Math.max(0,this.stamina-23*dt);else this.stamina=Math.min(100,this.stamina+11*dt);
    const steer=(left?1:0)-(right?1:0);
    this.heading+=steer*dt*(.8+Math.min(Math.abs(this.speed)/7,1.5))*Math.sign(this.speed||1);
    this.rider.rotation.y=this.heading;
    const old=this.rider.position.clone();
    this.rider.position.x+=Math.sin(this.heading)*this.speed*dt;
    this.rider.position.z+=Math.cos(this.heading)*this.speed*dt;
    // Buildings, walls and the campus edge are solid; slide along them where possible.
    const p=this.rider.position;
    if(blocked(p.x,p.z)){
      if(!blocked(p.x,old.z))p.z=old.z; else if(!blocked(old.x,p.z))p.x=old.x; else p.copy(old);
      this.speed*=Math.pow(.9,dt*60);
    }
    this.distance+=old.distanceTo(this.rider.position);
    this.wheels.forEach(w=>w.rotation.x-=this.speed*dt/0.72);
    const fpp=this.cameraMode===0;
    this.rider.visible=!fpp; this.cockpit.visible=fpp;
    const fov=fpp?75+Math.max(0,this.speed-9)*1.3:65;          // slight rush when sprinting
    if(Math.abs(this.camera.fov-fov)>.05){this.camera.fov+=(fov-this.camera.fov)*Math.min(1,dt*6);this.camera.updateProjectionMatrix();}
    if(fpp){
      this.pedalPhase+=Math.abs(this.speed)*dt*1.1;
      const bob=this.calm?0:Math.sin(this.pedalPhase*2)*.025*Math.min(1,Math.abs(this.speed)/6);
      this.lean+=((this.calm?0:-steer*Math.min(1,Math.abs(this.speed)/9)*.05)-this.lean)*Math.min(1,dt*8);
      this.cockpit.position.copy(p); this.cockpit.rotation.y=this.heading;
      this.handlebar.rotation.y=steer*.22; this.frontWheel.rotation.x+=this.speed*dt/.72;
      this.camera.position.set(p.x,2.65+bob,p.z);
      this.camera.rotation.set(this.pitch,this.heading+Math.PI,this.lean,'YXZ');
    }else{
      const k=this.zoom, dir=this.cameraMode===2?1:-1, back=(this.cameraMode===2?5:9)*k;
      const desired=new THREE.Vector3(p.x+Math.sin(this.heading)*back*dir,(this.cameraMode===2?8:4.8)*k,p.z+Math.cos(this.heading)*back*dir);
      this.camera.position.lerp(desired,1-Math.pow(.001,dt));
      this.camera.lookAt(p.x,1.5,p.z);
    }
    this.gate.update(p,dt);
    this.nature(p,this.clock.elapsedTime);
    this.sun.position.set(p.x-60,90,p.z+45); this.sun.target.position.copy(p);
    this.labels.forEach(l=>l.visible=Math.hypot(l.position.x-p.x,l.position.z-p.z)<85);
    if(this.beacon.visible&&this.waypoint&&Math.hypot(p.x-this.waypoint.x,p.z-this.waypoint.z)<this.waypoint.r)this.beacon.visible=false;
    if(this.waypoint){const target=new THREE.Vector3(this.waypoint.x,1,this.waypoint.z);this.scene.userData.waypointDistance=this.rider.position.distanceTo(target);}
    this.onStats?.({speed:Math.round(Math.abs(this.speed)*3.6),stamina:Math.round(this.stamina),distance:this.distance,position:this.rider.position,waypointDistance:this.scene.userData.waypointDistance});
  }
  dispose(){window.removeEventListener('resize',this.onResize);this.renderer.dispose();this.container.innerHTML='';}
}
