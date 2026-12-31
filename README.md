# Splash Rush

[**Play in your browser**](https://splashrush.vercel.app/) · [Player guide](docs/how-to-play.md) · [Development notebook](docs/README.md) · [Contribute](CONTRIBUTING.md)

![A wave rolls through the waterfront arena at sunset](assets/coast.jpg)

Splash Rush is an arcade jet ski game for one or two players on the same screen. Catch a wave under the ball and you can lob the keeper. Hit the same shot on the way down and it skims the water. Our goal is to make the surface part of every play while keeping a match as easy to start as opening a web page.

## Pick a sport

| Sport | The challenge |
| --- | --- |
| Premier | Team up with a computer rider in two-minute, two-on-two football. A tie goes to golden goal. |
| Football | Beat a single opponent to three goals. Use the angle of your bow to put spin on a shot. |
| Reef | Bank the ball off eight floating obstacles or jump over them. |
| Volley | Read the shrinking ball shadow, line up a return and boost into a spike. First to five wins. |
| Circuit | Race through narrowing rings. Aim for the center to keep your score climbing. |
| Demolition | Spend limited charges to break armored forts before the clock runs out. |

**First ride** — Open the game in a desktop browser with WebGL 2 and hardware acceleration. Steer the SR-18 with **A/D**, accelerate with **W** and brake with **S**. Use **Shift** to boost, **Space** to jump and **Q** to use an item. A second player can join on the keyboard or a gamepad. [See all controls and scoring rules](docs/how-to-play.md).

The game starts in English. Settings also offers Spanish, French, Portuguese, German, Russian, Chinese, Japanese, Korean and Arabic.

## Recent milestones

- **[Xbox](https://splashrush.vercel.app/?pad=xbox) and [Switch Pro](https://splashrush.vercel.app/?pad=switch)** use the triggers for speed and the right stick for balance. Press the stick in to jump, then click again while leaning to redirect your flight. Use **RB** or **R** for an item and **Y** for ball cam. [Choose a controller profile](docs/how-to-play.md#set-up-a-gamepad).
- **[SR-18 free rotation](https://splashrush.vercel.app/sr18-v10/?ride=manual&camera=chase&jump=normal)** lets you lean into the first jump, roll all the way around and brake the rotation before landing. A second press speeds up a held turn. [Try a complete roll](docs/air-control.md#one-jump-or-two).
- **[SR-18 Hull thrust](https://splashrush.vercel.app/sr18-v9/?ride=manual&camera=ball&jump=normal)** carries a banked jump across the flight path of the ball. Counter the roll to change the shot and land level. [See the same pass with the earlier controls](docs/air-control.md#cutting-across-a-pass).
- **[SR-18 air control](https://splashrush.vercel.app/sr18-v8/?ride=manual&jump=flip)** lets you aim a second jump with the right stick or **IJKL**. Try a backward scoop in Volley, steer a boosted jump across a wave and level the hull before landing. [Compare both jump styles](docs/air-control.md).
- **[SR-18 camera turns and reverse](https://splashrush.vercel.app/sr18-v7/?ride=manual&camera=ball)** let you watch a pass behind you and back up to intercept. Switch views with **Y** or **C**. Hold the brake through a stop to reverse. [Try the maneuver](docs/ball-camera.md#switching-views-and-backing-up).
- **[SR-18 ball camera](https://splashrush.vercel.app/sr18-v6/?ride=manual&camera=ball)** follows passes over your shoulder in Football, Premier, Reef and Volley. Press **Y** on a standard gamepad or **C** on the keyboard to switch back to the rider. [Try both views](docs/ball-camera.md).
- **[SR-18 steering trial](https://splashrush.vercel.app/sr18-v5/)** puts the camera behind your craft. Use the left stick for the handlebars and the right stick for body weight, or choose automatic lean. [Compare the three control schemes](docs/helm.md).
- **[SR-18 handling study](https://splashrush.vercel.app/sr18-v4/)** raises unboosted top speed by 50%. Lean into corners to keep momentum and follow the arrow after a heavy hit. In solo football the camera widens to reveal your goal during a counterattack. [See the handling tests](docs/handling.md).
- **[Crest jumps](https://splashrush.vercel.app/sr18-v3/)** introduced analog throttle and braking, variable jump height, airborne boost and a speed reward for landing a crest jump. [See the controls and measurements](docs/crest-drive.md).
- **Language selection** brings the same game to ten languages. English is the default for new players.
- **High Tide (v5)** expanded the football field to 128 × 208 m. [Wave-sensitive shots](docs/ball-contact.md), [lighting for each venue](docs/lighting.md), a [rider introduction](docs/opening.md) and a [power-up roulette](docs/roulette.md) all share the match clock.
- **Open water** brought all six sports to three destinations, from calm practice water to breaking waves that can capsize a rider.

The [development notebook](docs/README.md) explains the design decisions and measurements. Follow [open issues](https://github.com/LeonMAG/splash-rush/issues) for planned work and [merged pull requests](https://github.com/LeonMAG/splash-rush/pulls?q=is%3Apr+is%3Amerged) for changes.

## Run offline

With Node.js and npm installed, run these commands from the repository root.

```sh
npm ci
npm test
npm run build
```

Open `dist/Splash-Rush.html` in Chrome or Edge for the original game. To build the current SR-18 with controller profiles, [generate the rider model in Blender](docs/sr18.md#reproduce-the-comparison) and run `node build.mjs --sr18 --wake --balance`. Open `dist/Splash-Rush-SR18-Wake-Balance.html`. Each standalone file includes the game, artwork, fonts, sound, physics and third-party notices.

## Credits

The team created the game code, scenery, riders, music, interface and effects for Splash Rush with AI assistance. The [cover illustration](assets/cover.png) was generated with OpenAI ImageGen using the [original prompt](docs/cover-prompt.txt). See [third-party notices](third-party/) for library and font licenses, and [the technology review](docs/libraries.md) for the role of each library.
