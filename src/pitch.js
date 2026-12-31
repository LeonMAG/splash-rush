// Dimensions in metres, measured from the centre of the playing surface.
export const OPEN=Object.freeze({x:64,z:104,mouth:13,bar:10,post:.32,corner:14,fan:24});
export const LONG=Object.freeze({...OPEN,x:80,z:168,fan:40});

// Each side has four rotors, one and three half-lanes from midfield.
export function fanLane(field,z){
  const f=field.fan;
  return f*Math.max(-3,Math.min(3,2*Math.floor(z/(2*f))+1));
}
