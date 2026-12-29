// Speeds are metres per second. Course sizes set the scale for every
// model. Each craft can trade top speed against launch or stability without
// changing the arena, the controls or the size of the turbo tank.
export const SR18=Object.freeze({
  id:'SR-18',
  stability:1,
  boostRestart:24,        // reserve needed after emptying the tank
  acceleration:1.26,      // cruising speeds per second from rest
  boostAcceleration:2.45,
  speedRatio:1.5,         // full throttle relative to cruise
  waterTrim:.22,          // maximum pitch demand against the water, radians
  airRoll:4.8,            // roll / pitch rates at full stick, radians per second
  airPitch:4.65,
  secondSpin:1.75,        // full-stick angular rate after the second jump
  spinHold:.15,           // seconds to hold a braked angle before leveling
  jumpTilt:.60,           // share of lateral thrust at the waterline
  airRighting:4.6,        // leveling rate with the right stick centered
  airLift:8,              // vertical and lateral boost authority, m/s²
  airStrafe:16,
  jumpSpeed:3,            // initial vertical speed, m/s
  jumpJet:56,             // sustained thrust while held, m/s²
  jumpBonus:3.4,          // one-shot spring pickup, m/s
  flipSpeed:11.2,         // full-stick roll, m/s
  maxAirSpeed:17,         // upward speed after a second press, m/s
  doubleLift:8.6,         // second jump impulse, m/s
  hullThrust:11.4,        // upright deck impulse, m/s
  hullTiltGain:3.8,       // additional m/s at a sideways deck normal
  hullRunUp:4.4,          // additional m/s at full speed and tilt
  hullTorque:.24,         // rad/s per m/s of off-axis thrust
  hullJetDrag:.48,        // lateral damping per second under boost in flight
  reverseRatio:.50,       // full reverse relative to unboosted top speed
  reverseDelay:.16,       // seconds holding the brake near rest
  reverseRate:4.5,        // approach to requested reverse speed per second
  steering:8,             // map steering response per second
  helmRate:5.35,          // full lock, radians per second at rest
  helmTaper:.22,          // fraction of yaw rate lost at top speed
  helmGrip:.60,           // fraction of yaw followed by a level hull
  carve:.60,              // share of yaw transferred into momentum at full lean
  brakeDrag:6.4,          // water drag per second at full brake
  coastDrag:1.05
});

function course(cruise,boostSpeed,overdriveSpeed,runUp,drain,recharge){
  return Object.freeze({cruise,boostSpeed,overdriveSpeed,runUp,drain,recharge});
}
// Smaller pools have shorter straights. A larger run-up rate brings the
// upper part of the throttle curve within reach on the smaller courts.
//                         cruise  boost  item  run-up/s drain/s refill/s
export const courses=Object.freeze({
  pitch:          course(21.50,  38.5,    47,     .92,    28,   19),
  circuit:        course(15.65,  26.8,    31,    1.15,    34,   16),
  court:          course(12.45,  21.8,  25.5,    1.65,    34,   16)
});

// Resolve once per match. A restart can reuse the same immutable tune.
export function driveStats(m,craft=SR18){
  const course=m.open&&m.mode===1?courses.pitch:
    m.premier||m.open&&m.mode!==0?courses.circuit:courses.court;
  return Object.freeze({...course,...craft,topSpeed:course.cruise*craft.speedRatio});
}
