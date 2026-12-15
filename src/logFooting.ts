import * as T from "three";

// Keep a stationary copy of the transforms. Geometry is shared with the visible log.
export function logFooting(model:T.Object3D, centerX:number, centerZ:number, width:number, top:number, clearance:number) {
  const surface=model.clone(true);
  surface.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  function heightAt(offset:number){
    let height=0;
    for(const dz of [-.07,0,.07]){
      ray.ray.origin.set(centerX+offset,top+clearance+1,centerZ+dz);
      const hit=ray.intersectObject(surface,true)[0];
      if(hit)height=Math.max(height,hit.point.y-clearance);
    }
    return height||top;
  }
  return {width,deck:top,heightAt};
}
