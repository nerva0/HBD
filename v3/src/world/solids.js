import { CELL } from '../data/config.js?v=063';

// Коробки индексируются по пересечённым клеткам. Внутри клетки
// учитывается точная форма предмета, а не вся площадь клетки.
export class Solids {
  constructor(zone) {
    this.w = zone.w;
    this.bins = new Array(zone.w * zone.h);
    this.list = [];
    this.routes = new Set();
  }

  add(x,z,width,depth,high=false) {
    const a = {x,z,rx:width/2,rz:depth/2,high};
    this.list.push(a);
    for(let i=Math.floor((x-a.rx)/CELL); i<=Math.floor((x+a.rx)/CELL); i++) {
      for(let j=Math.floor((z-a.rz)/CELL); j<=Math.floor((z+a.rz)/CELL); j++) {
        (this.bins[j*this.w+i] ??= []).push(a);
        if(Math.abs((i+.5)*CELL-x)<=a.rx && Math.abs((j+.5)*CELL-z)<=a.rz) this.routes.add(i+','+j);
      }
    }
  }

  hit(x,z,r,highOnly=false) {
    for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++){
      for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++){
        const bin=this.bins[j*this.w+i];
        if(!bin) continue;
        for(const a of bin) {
          if(highOnly && !a.high) continue;
          const dx=Math.max(0,Math.abs(a.x-x)-a.rx);
          const dz=Math.max(0,Math.abs(a.z-z)-a.rz);
          if(dx*dx+dz*dz<=r*r) return true;
        }
      }
    }
    return false;
  }
}
