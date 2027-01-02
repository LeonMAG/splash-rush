// Splash Rush · «Salitre» — D major, 116 BPM, sixteenth-note grid.
// Each bar contains bass, muted guitar voicing, and [step, pitch, length] for pan.
const STEP = 60 / 116 / 4;
const SCORE = [
  [38, [57, 61, 66], [[2,66,2], [5,69,2], [8,71,3], [12,69,2], [14,76,2]]],
  [37, [57, 59, 64], [[1,73,4], [8,69,2], [11,66,2], [14,64,2]]],
  [35, [57, 62, 66], [[2,66,2], [5,69,2], [8,71,3], [12,74,3]]],
  [31, [55, 59, 66], [[0,71,5], [7,69,2], [10,67,4]]],
  [30, [57, 62, 64], [[2,66,2], [5,69,2], [8,74,3], [11,76,2], [14,78,3]]],
  [40, [55, 59, 62], [[2,76,3], [7,74,2], [10,71,4]]],
  [31, [55, 59, 64], [[0,69,2], [3,71,3], [7,74,3], [12,71,2]]],
  [33, [55, 61, 64], [[0,69,5], [10,64,2]]],
  [35, [57, 62, 66], [[0,71,4], [6,74,2], [9,73,2], [12,71,2]]],
  [30, [57, 61, 64], [[2,69,5], [11,64,2], [14,66,2]]],
  [31, [55, 59, 66], [[0,67,4], [6,71,2], [9,69,2], [12,67,2]]],
  [38, [57, 62, 64], [[2,66,5], [10,62,3]]],
  [40, [55, 59, 62], [[2,64,2], [5,67,2], [8,71,3], [14,74,3]]],
  [30, [57, 62, 66], [[3,69,3], [8,66,2], [11,69,2], [14,74,3]]],
  [31, [55, 59, 64], [[2,76,3], [7,74,2], [10,71,3], [14,69,2]]],
  [33, [55, 61, 64], [[1,73,3], [6,76,2], [8,74,5]]]
];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const unit = x => Math.max(0, Math.min(1, x || 0));
const cooldown = {unsteady:.36,righted:.52,rollTick:.024,rollStart:.06,loot:.08,tap:.035, turbo:.21, wave:1.2, splash:.13, pickup:.07, win:1, lose:1,
  break:.072, clear:.6, bumper:.13};

export function createSound() {
  let ctx, mix, fx, white, strings, bass, pan, engine;
  let muted = false, musicOn = true, ride = null, song = null, step = 0;
  const recent = new Map();

  function bus(dest, level = 1, position = 0) {
    const node = ctx.createGain();
    node.gain.value = level;
    if (position && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = position;
      node.connect(panner);
      panner.connect(dest);
    } else node.connect(dest);
    return node;
  }

  function unlock() {
    if (!ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      try { ctx = new Audio({latencyHint:'interactive'}); } catch { return; }
      mix = ctx.createDynamicsCompressor();
      mix.threshold.value = -11;
      mix.knee.value = 8;
      mix.ratio.value = 8;
      mix.attack.value = .002;
      mix.release.value = .14;
      mix.connect(bus(ctx.destination, .84));
      fx = bus(mix);
      white = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 2.73), ctx.sampleRate);
      const data = white.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wave = a => ctx.createPeriodicWave(new Float32Array(a.length), new Float32Array(a));
      strings = wave([0, 1, .53, .17, .08, .11, .04, .035]);
      bass = wave([0, 1, .36, .18, .085, .04]);
      pan = wave([0, 1, .28, .04, .09, .018]);
      engine = wave([0, .56, .95, .4, .31, .12, .23, .065, .11, .07, .04, .02, .035]);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      return ctx.resume().catch(() => {}); // A later gesture can retry on mobile.
    }
  }

  function oscillator(type, frequency) {
    const osc = ctx.createOscillator();
    if (typeof type === 'string') osc.type = type;
    else osc.setPeriodicWave(type);
    osc.frequency.value = frequency;
    return osc;
  }

  function noiseSource() {
    const src = ctx.createBufferSource();
    src.buffer = white;
    src.loop = true;
    return src;
  }

  function band(frequency, q) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  }

  function envelope(dest, t, level, length, attack) {
    const env = bus(dest, 0);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(level * .018, t + length * .92);
    env.gain.linearRampToValueAtTime(0, t + length);
    return env;
  }

  function tone(dest, t, type, from, to, level, length, attack = .004, glide = .45) {
    const osc = oscillator(type, from);
    if (from !== to) {
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + length * glide);
    }
    osc.connect(envelope(dest, t, level, length, attack));
    osc.start(t);
    osc.stop(t + length);
  }

  function wash(dest, t, from, to, level, length, attack = .003, q = .8) {
    const src = noiseSource(), filter = band(from, q);
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length * .8);
    src.connect(filter);
    filter.connect(envelope(dest, t, level, length, attack));
    src.start(t, Math.random() * white.duration);
    src.stop(t + length);
  }

  // A soft steel-pan body with a short, slightly inharmonic strike.
  function mallet(dest, t, midi, level, length) {
    const f = hz(midi);
    tone(dest, t, pan, f * 1.012, f, level, length, .005, .045);
    tone(dest, t, 'sine', f * 3.97, f * 4.04, level * .2, .085, .002);
  }

  function playStep(s, t) {
    const bar = (s >> 4) % SCORE.length, i = s % 16;
    const [root, chord, notes] = SCORE[bar];
    const {beat, guitar, melody, echo, hats} = song;
    const breakBar = bar === 7 || bar === 15;
    const sparse = bar >= 8 && bar < 12;
    const answer = s >= 256;
    if (i === 0 || i === 6 || (i === 8 && !sparse) || (i === 14 && bar % 2 && !breakBar)) {
      tone(beat, t, 'sine', 155, 53, i === 0 ? .145 : .115, .31, .002, .15);
      wash(beat, t, 1550, 370, .062, .046);
    }
    if (i === 4 || i === 12) {
      tone(beat, t, 'triangle', 295, 175, .058, .123, .002);
      wash(beat, t, 2160, 1080, .146, .135, .001);
      wash(beat, t + .013, 3500, 2100, .083, .16);
    }
    if (i % 2 === 0 || (!sparse && i % 4 === 3)) {
      const open = i % 4 === 2;
      wash(hats, t, 8100, 5650, open ? .049 : .022, open ? .13 : .062, .003, 1.15);
    }
    if (breakBar && i >= 12) {
      tone(beat, t, 'sine', 365 - (i-12)*49, 200 - (i-12)*31, .079, .166);
      return;
    }
    if (i === 0 || i === 6 || i === 10 || i === 14) {
      const accent = bar === 1 ? 45 : root + 7; // Return to A over the C# inversion.
      const pitch = i === 6 ? root + 12 : i === 10 ? accent :
        i === 14 ? SCORE[(bar + 1) % SCORE.length][0] : root;
      const f = hz(pitch);
      tone(beat, t, bass, f * 1.028, f, i === 0 ? .118 : .093, i === 0 ? .69 : .33, .009, .1);
    }
    if (i === 2 || i === 11 || (i === 7 && !sparse) || (i === 14 && answer)) {
      chord.forEach((note, j) => {
        const f = hz(note);
        tone(guitar, t + j * .008, strings, f, f, i === 7 ? .023 : .032, i === 11 ? .33 : .21);
      });
    }
    for (const [at, pitch, duration] of notes) {
      if (i !== at || (answer && sparse && i > 5)) continue;
      const note = answer && sparse ? pitch - 12 : pitch;
      mallet(melody, t, note, .078, duration * STEP + .14);
      mallet(echo, t + 3 * STEP, note, .015, .35);
    }
  }

  // Use the audio clock, not frame intervals. Keep the next subdivision across rallies.
  function score(now) {
    if (!song) {
      const output = bus(mix, 0);
      output.gain.setTargetAtTime(1, now, .025);
      const beat = bus(output);
      song = {output, beat, guitar:bus(beat, 1, -.32), hats:bus(beat, 1, .26),
        melody:bus(beat, 1, .09), echo:bus(beat, 1, -.47), next:now + .015};
    }
    if (song.next < now - STEP) {
      const missed = Math.ceil((now - song.next) / STEP);
      step = (step + missed) % 512;
      song.next += missed * STEP;
    }
    while (song.next < now + .16) {
      playStep(step, Math.max(now, song.next) + (step % 2 ? .009 : 0));
      song.next += STEP;
      step = (step + 1) % 512;
    }
  }

  // A pulsing exhaust, a low water jet and two independent bands of spray.
  function startRide(now) {
    const output = bus(mix, 0), rpm = oscillator(engine, 35);
    const body = bus(output, 0), sources = [rpm];
    rpm.connect(body);
    rpm.start(now);
    function stream(dest, frequency, q, position) {
      const src = noiseSource(), filter = band(frequency, q), gain = bus(dest, 0, position);
      src.connect(filter);
      filter.connect(gain);
      src.start(now, Math.random() * white.duration);
      sources.push(src);
      return {freq:filter.frequency, level:gain.gain};
    }
    // Low-frequency turbulence takes the hard edge off a perfectly steady RPM.
    stream(rpm.frequency, 13, .7, 0).level.value = 76;
    const jet = stream(output, 310, .65, 0);
    const spray = [stream(output, 900, .61, -.64), stream(output, 1000, .68, .64)];
    output.gain.setTargetAtTime(.39, now, .048);
    return {output, rpm:rpm.frequency, volume:body.gain, jet, spray, sources, next:now};
  }

  function drive(t, speed, boost, air, carve) {
    if (!ride) ride = startRide(t);
    if (t < ride.next) return;
    ride.next = t + .026;
    const rev = Math.sqrt(speed), wet = 1 - .89 * air;
    ride.rpm.setTargetAtTime(35 + 57 * rev + 15 * boost + 18 * air, t, .077);
    ride.volume.setTargetAtTime((.029 + .048 * speed + .018 * boost) * (1 - .26 * air), t, .061);
    ride.jet.freq.setTargetAtTime(255 + 440 * speed + 160 * boost, t, .08);
    ride.jet.level.setTargetAtTime((.08 + .19 * speed) * wet, t, .055);
    ride.spray.forEach(({freq, level}, i) => {
      const swell = Math.sin(t * 1.73 + i * 1.8) + .5 * Math.sin(t * 3.37 - i);
      const outside = Math.max(0, i ? -carve : carve);
      freq.setTargetAtTime(920 + 1930 * speed + 530 * boost + 170 * swell + 1260 * outside, t, .09);
      level.setTargetAtTime((.023 + .006 * swell + .078 * speed + .02 * boost + .16 * outside) * wet, t, .06);
    });
  }

  function fade(node) {
    const t = ctx.currentTime;
    node.gain.setTargetAtTime(0, t, .018);
    node.gain.setValueAtTime(0, t + .15);
  }

  function stopSong() {
    if (!song) return;
    fade(song.output);
    // Undo lookahead so a short pause doesn't eat the next beat.
    const pending = Math.max(0, Math.ceil((song.next - ctx.currentTime) / STEP) - 1);
    step = (step + 512 - pending) % 512;
    song = null;
  }

  function stopRide() {
    if (!ride) return;
    fade(ride.output);
    for (const src of ride.sources) src.stop(ctx.currentTime + .15);
    ride = null;
  }

  function mute(value) {
    if (muted === !!value) return;
    muted = !!value;
    if (!ctx || !muted) return;
    stopRide();
    stopSong();
    fade(fx);
    fx = bus(mix); // No old victory notes or spray tails when unmuting.
    recent.clear();
  }

  function music(value) {
    musicOn = !!value;
    if (!musicOn) stopSong();
  }

  function update(_dt, {playing, speed, boost, air, carve} = {}) {
    if (!ctx || muted) return;
    if (!playing) {
      stopRide();
      stopSong();
      return;
    }
    const now = ctx.currentTime;
    drive(now, unit(speed), boost ? 1 : 0, unit(air), carve || 0);
    if (musicOn) score(now);
  }

  function event(name, team = 0, field = null) {
    if (!ctx || muted) return;
    // A chain reaction may topple dozens of blocks in a single frame.
    const t = ctx.currentTime, key = name === 'break' ? name : name + ':' + team;
    if (t - recent.get(key) < (cooldown[name] || .055)) return;
    recent.set(key, t);
    const side = field?.pan ?? (team === 1 ? .3 : team === 0 ? -.3 : 0);
    const local = () => bus(fx, field?.volume ?? 1, side);
    const vary = .965 + Math.random() * .07;
    const chime = (notes, interval, level, tail) => notes.forEach((n, i) =>
      mallet(fx, t + interval * i, n, level, i === notes.length-1 ? tail : interval * 2.7));

    switch (name) {
      case 'walkout': {
        // A two-beat sting in the same key as the music. A short swell
        // leaves room for the first countdown number and the starter.
        const left=bus(fx,.76,-.55),right=bus(fx,.76,.55);
        tone(fx,t,bass,147,73,.2,.6,.011);
        wash(left,t,340,2700,.19,.66,.23,.72);
        wash(right,t+.05,510,4900,.17,.76,.29,.8);
        for(const [i,n] of [57,62,69,74].entries()){
          const t0=t+.089*i,f=hz(n);
          tone(i%2?left:right,t0,strings,f*.968,f,.106,.47,.026,.13);
          mallet(fx,t0,n+12,.072,.33);
        }
        break;
      }
      case 'wipe': {
        const left=bus(fx,1,-.56),right=bus(fx,1,.56);
        wash(left,t,430,4800,.21,.17,.053,.67);
        wash(right,t+.045,5200,380,.24,.199,.046,.74);
        tone(fx,t+.084,'sine',345,65,.112,.156,.003);
        break;
      }
      case 'rollStart': {
        const out=local();
        tone(out,t,'sine',275,790,.147,.122,.003,.84);
        wash(out,t,1200,6200,.16,.135,.009,1.3);
        break;
      }
      case 'rollTick': {
        const out=local(),i=Math.max(0,Math.min(8,(field?.step??1)-1));
        const note=[66,69,71,74,76,78,81,83,85][i];
        const f=hz(note);
        // Brief, pitched ratchet teeth. No future tooth is scheduled,
        // so pausing or losing the crate cannot leave a phantom reveal.
        tone(out,t,'triangle',f*1.28,f,.165+.007*i,.065+.004*i,.002,.16);
        wash(out,t,5300,2100,.105,.027,.001,1.55);
        break;
      }
      case 'loot': {
        const out=local();
        tone(out,t,bass,220,110,.095,.24,.002);
        mallet(out,t,74,.11,.3);
        mallet(out,t+.029,81,.089,.29);
        mallet(out,t+.068,86,.112,.42);
        wash(out,t,1900,7600,.108,.26,.057,1.4);
        break;
      }
      case 'tap':
        tone(fx, t, 'sine', 830, 565, .114, .087, .002);
        tone(fx, t + .017, 'sine', 1500, 1210, .046, .069);
        break;
      case 'count':
        tone(fx, t, pan, 660, 660, .15, .235, .012);
        break;
      case 'go':
        tone(fx, t, strings, 878, 880, .125, .41, .009);
        tone(fx, t + .066, pan, 1174, 1174, .135, .57, .012);
        wash(fx, t, 900, 5200, .15, .39, .041);
        break;
      case 'turbo': {
        const out = local();
        wash(out, t, 295, 4900, .35, .63, .125);
        wash(out, t + .135, 4800, 1350, .16, .69, .065);
        tone(out, t, 'triangle', 88, 392, .115, .54, .032, .76);
        break;
      }
      case 'unsteady': {
        const out=local();
        for(const at of [t,t+.095]){
          wash(out,at,2900,410,.3,.11);
          tone(out,at,'triangle',324,140,.165,.13,.004);
        }
        break;
      }
      case 'righted': {
        const out=local();
        wash(out,t,640,3700,.19,.18,.012);
        tone(out,t,'sine',530,1140,.12,.23,.004,.48);
        break;
      }
      case 'perfect': {
        const out=local();
        wash(out,t,1100,8200,.23,.23,.015);
        tone(out,t,'sine',510,1530,.14,.25,.006,.56);
        tone(out,t+.077,'triangle',1040,2280,.054,.21,.012);
        break;
      }
      case 'landBoost': {
        const out=local();
        wash(out,t+.04,370,3700,.3,.38,.064);
        tone(out,t+.02,'triangle',79,290,.14,.33,.03,.82);
        break;
      }
      case 'crateBreak': {
        const out=local();
        wash(out,t,5400,430,.33,.16);
        tone(out,t,'triangle',355,95,.17,.107,.002);
        wash(out,t+.047,2850,530,.27,.12);
        break;
      }
      case 'jump': {
        const out = local();
        wash(out, t, 630, 3300, .22, .37, .032);
        tone(out, t, pan, 247 * vary, 742 * vary, .092, .38, .036, .74);
        break;
      }
      case 'capsize':
      case 'splash': {
        const out = local();
        if(field?.force!==undefined){
          const power=field.force;
          tone(out,t,'sine',172,45,.28*power,.19+.14*power,.002,.22);
          wash(out,t,980,240,.42*power,.21,.003);
        }
        tone(out, t, 'sine', 155 * vary, 53, .15, .27);
        wash(out, t, 425, 1260, .45, .52, .022);
        wash(out, t + .035, 3800, 720, .23, .82, .058);
        for (let i = 0; i < 5; i++) {
          const f = 445 + Math.random() * 680;
          tone(out, t + .113 + .053 * i + .03 * Math.random(), 'sine', f, f * 1.52, .036, .086);
        }
        break;
      }
      case 'knockout':
      case 'armor':
      case 'clash':
        tone(fx,t,'sine',248,44,.34,.44,.002);
        wash(fx,t,5900,250,.48,.48,.006);
        tone(fx,t+.04,'triangle',565,124,.09,.36);
        break;
      case 'bump':
        tone(local(),t,'triangle',128*vary,43,.16,.17,.002);
        wash(fx,t,1900,420,.15,.155,.003);
        break;
      case 'hullThrust': {
        // A short pressure pulse followed by spray dispersing into air.
        const out=local();
        tone(out,t,'sine',156*vary,44,.235,.17,.002,.29);
        wash(out,t,1280,260,.32,.115,.002,.68);
        wash(out,t+.012,5200,1100,.22,.26,.022,.86);
        break;
      }
      case 'fan':
      case 'use':
      case 'dodge':
        wash(local(),t,350,4100,.26,.38,.04);
        tone(local(),t,'sine',177,470,.08,.23);
        break;
      case 'overtime':
        chime([62,69,74,81],.15,.135,1.1);
        break;
      case 'hit':
      case 'launch':
      case 'smash': {
        const out = local(), hard = name === 'smash';
        if(field?.force!==undefined){
          tone(out,t,'sine',215,55,field.force*.29,.186,.001,.22);
          wash(out,t,5240,610,field.force*.39,.062,.001);
        }
        tone(out, t, 'sine', 342 * vary, (hard ? 92 : 151) * vary, hard ? .29 : .205, .192, .001, .24);
        tone(out, t, 'triangle', 596 * vary, 354, .112, .073, .001);
        wash(out, t, 2910, 810, hard ? .42 : .29, .115, .001);
        if (hard) {
          tone(out, t + .018, 'sine', 115, 49, .19, .29);
          wash(out, t + .02, 4700, 660, .24, .38, .033);
        }
        break;
      }
      case 'reload':
      case 'surf':
      case 'pickup':
        chime([74, 81, 86], .067, .117*(field?.volume??1), .37);
        break;
      case 'catch':
      case 'block':
      case 'respawn':
      case 'bumper': {
        const out = local();
        tone(out, t, 'sine', 177 * vary, 492 * vary, .185, .19, .002, .66);
        tone(out, t + .052, pan, 625 * vary, 510 * vary, .087, .201);
        wash(out, t, 2040, 495, .23, .102);
        break;
      }
      case 'break': {
        const out = bus(fx, 1, (Math.random() - .5) * .75);
        const pitch = .87 + Math.random() * .28;
        // A hollow box, a brittle leading edge and one loose piece falling.
        tone(out, t, 'sine', 168 * pitch, 56, .19, .185, .002, .31);
        tone(out, t, 'triangle', 366 * pitch, 225 * pitch, .075, .082, .001);
        wash(out, t, 3200 * pitch, 1050, .28, .096, .001);
        wash(out, t + .052 * pitch, 1510, 710, .124, .096, .002, 2);
        break;
      }
      case 'clear':
        chime([69, 74, 78, 81, 86], .082, .13, .68);
        tone(fx, t, bass, 146, 73, .152, .38);
        wash(fx, t, 510, 3660, .17, .51, .123);
        break;
      case 'breaker':
        wash(local(),t,260,2800,.47,.29,.092,.55);
        wash(local(),t+.045,1200,6500,.23,.22,.115);
        break;
      case 'waterSlam': {
        const out=local();
        tone(out,t,'sine',196,38,.57,.53,.003,.17);
        wash(out,t,6100,410,.39,.19,.003,.61);
        wash(out,t+.12,1700,180,.34,.92,.032,.64);
        wash(out,t,410,85,.65,.62,.003,.55);
        wash(out,t,4800,790,.33,.76,.012);
        for(let i=0;i<17;i++){
          const bead=bus(out,1,Math.sin(i*4.3)*.84);
          const f=540+920*Math.abs(Math.sin(i*7.1));
          tone(bead,t+.06+i*.052,'sine',f,f*1.72,.048,.067,.002,.9);
          wash(bead,t+.06+i*.052,2800,640,.105,.15);
        }
        break;
      }
      case 'flapOpen':
      case 'flapLock': {
        const out=local(),lock=name==='flapLock';
        wash(out,t,lock?5700:2900,860,.33,.073,.001);
        tone(out,t,'triangle',lock?810:460,134,.19,.075,.001);
        wash(out,t+.027,2400,680,.14,.047,.001);
        if(lock)tone(out,t,'sine',126,52,.28,.25);
        break;
      }
      case 'backwash':
        wash(local(),t,2600,320,.27,.54,.07);
        break;
      case 'goalCrowd':
        wash(fx,t,740,2140,.32,1.75,.25);
        wash(fx,t+.1,2480,530,.27,2.1,.3);
        tone(fx,t,bass,113,55,.19,.65);
        break;
      case 'point':
        chime(team === 1 ? [71, 74, 78, 76] : [69, 74, 78, 81], .103, .14, .63);
        tone(local(), t, bass, 146, 73, .13, .4);
        break;
      case 'win':
      case 'lose': {
        const won = name === 'win';
        chime(won ? [66,69,71,74,76,78,81,86] : [74,73,69,66,64,59], won ? .116 : .172, .15, .93);
        const end = t + (won ? .812 : .86);
        for (const n of won ? [50,57,66,73] : [47,54,62]) {
          tone(fx, end, strings, hz(n), hz(n), .082, 1.18, .019);
        }
        wash(fx, end, won ? 5400 : 1550, 780, .17, .89, .04);
        stopSong();
        step = 0;
        break;
      }
      case 'wave':
        wash(bus(fx, 1, -.6), t, 260, 2040, .38, 2.12, .48, .55);
        wash(bus(fx, 1, .6), t + .26, 1520, 405, .32, 2.48, .59, .58);
        wash(fx, t + .47, 3860, 770, .12, 1.62, .18);
        break;
      default: return;
    }
    if (song && ['point','smash','go','pickup','clear','loot','walkout'].includes(name)) {
      const gain = song.beat.gain;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(.55, t, .015);
      gain.setTargetAtTime(1, t + .14, .12);
    }
  }

  return {unlock, mute, music, event, update};
}
