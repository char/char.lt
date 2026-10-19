---
title: "oxide on the desk: keyboard firmware via Hubris"
description: in which i actually just trick you into learning about USB keyboards
unlisted: true
stylesheets:
  - /css/blog/fakeshot-github.css
  - /css/blog/keyboard-matrix.css
---

<!--

plan:
- intro: i wrote firmware for my keyboard which runs on hubris
- keyboards: show and tell time
	- pictures of most of my boards if i can find them
	- video of me typing on the hs60 because it looks nice
	- introduce the board we're going to work on
- QMK
	- portable custom keyboard firmware for many chips (AVR / ARM)
	- feature-rich & community driven
	- uses ChibiOS HAL for ARM
- the board
	- Keychron Q65 Max, really nice keyboard
	- keychron have a fork of QMK that runs on their board
	- has bluetooth (i am a little scared of bluetooth so i'm ignoring this completely)
	- has 2.4GHz wireless (future adventure? astra can add wireless support i didn't merge it bc i don't know the hardware super well)
	- runs an STM32F401 something: has an MPU, is basically already supported, perfect for Hubris!!
- hubris
	- hubris is a message-passing kernel for embedded systems
	- core value is robustness/reliability (deployed not babysat)
	- oxide make very cool shit. i admire them
- how to be keyboard firmware
	- bring up the hardware
	- scan the matrix
	- report the keys
	- bonuses (lighting)
- scanning the matrix
	- talk about anti-ghosting here
	- really want interactive diagrams. maybe we can do some css-only stuff :D
	- we have to scan column-wise because of the diode layout. it would be so swag if we could scan row2col because it would only be like 5 settle() waits but the columnar scan only takes like 320µs anyway so it's fine
- applying the keymap
	- matrix positions -> bindings. bindings can either be regular usb reports
	- talk about thin layer definitions and `const fn` and shit

- doing USB
	- talk about 6KRO and NKRO
- doing RGB
	- just talk about reactivity i guess
- recap + conclusion

-->

hi! in my free time i've been writing custom firmware packages for various keyboards that run on [Hubris](https://github.com/oxidecomputer/hubris), the operating system that runs the Oxide Computer service processor. i've outwardly _wanted_ to do this since at least mid-2024 (longer than I've had these current keyboards!), and [i even put it on my homepage!](https://diffshub.com/char/char.lt/commit/b6c4632b771e10f8dda9611a20b59b7e88d67b78#target=src/index.md&start=A50) but i was really busy .. until now!! :3

unfortunately for you, dear reader, before we get into any of that i will be subjecting you to keyboard show-and-tell. let's start with the show

## mechanical keyboards

TODO:
youtube embed: https://youtu.be/kO-A8rVJDOM
figcaption: "an old video of me typing on my HS60 v3"

i've been really into mechanical keyboards for a long time. (i might have to chalk that up to spending too many of my formative teenage years on reddit :/) but i've always used QMK on my mechanical keyboards! i always put my keymaps on a public repo so I can grab them later, so i can super easily enumerate the boards I've had:
- [Satan GH60](https://github.com/char/qmk-satan-half-kh-hacker/blob/master/keymap.c) (my first ever custom keyboard.. i messed up the soldering sooo bad on it)
- [KBDFans DZ60](https://github.com/char/qmk-dz60-half-kh-hacker/blob/master/keymap.c) (i had a split spacebar here!!)
- [Mechboards HS60 v3 (ISO)](https://github.com/char/qmk-hs60v3iso-half-kh-hacker) (i think this is the first time i did a custom rgbmatrix setup)
- [Mechboards HS60 v3 (ANSI)](https://github.com/char/qmk-hs60v3ansi-charlotte) (i built this for my girlfriend, but it broke)
- [Keychron Q2 (ISO)](https://github.com/char/qmk-keychron-q2-charlotte) (my girlfriend has this one now!!)
- [Keychron Q2 Pro (ANSI)](https://github.com/char/qmk-keychron-q2-pro-ansi-charlotte) (my other girlfriend has this now!!!)
- [Keychron Q65 Max (ANSI)](https://github.com/char/qmk-keychron-q65-max-ansi-char) - this is the board that runs Hubris now!!

## the board

we're going to be writing firmware for the Keychron Q65 Max. it has a QMK port on the [wireless_playground branch of Keychron's QMK fork](https://github.com/Keychron/qmk_firmware/tree/wireless_playground) (in keyboards/keychron/q65_max)!

(TODO: picture of the keyboard)

it runs some STM32F401xC chip, and has some SNLED27351 lighting drivers for the under-switch RGB matrix. it's really fortunate that it's got an STM32F4, because Hubris has 'second-tier' support for this stuff already, thanks to some development boards shipping these specific chips :D

since we have a reference implementation in Keychron's `wireless_playground`, we can look inside and see the matrix's wires: 🖥️🐈

<figure class="github-fakeshot">
<div class="blob-card">
  <a class="blob-crumbs" href="https://github.com/Keychron/qmk_firmware/blob/wireless_playground/keyboards/keychron/q65_max/info.json#L23-L27" aria-label="keyboards/keychron/q65_max/info.json in Keychron/qmk_firmware (wireless_playground branch) on GitHub">
    <span class="branch-pill" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M9.5 3.25a2.25 2.25 0 1 1 3 2.122V6A2.5 2.5 0 0 1 10 8.5H6a1 1 0 0 0-1 1v1.128a2.251 2.251 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.5 0v1.836A2.493 2.493 0 0 1 6 7h4a1 1 0 0 0 1-1v-.628A2.25 2.25 0 0 1 9.5 3.25Zm-6 0a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Zm8.25-.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM4.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z"/></svg>wireless_playground</span><span class="crumb">qmk_firmware</span><span>/</span><span class="crumb">keyboards</span><span>/</span><span class="crumb">keychron</span><span>/</span><span class="crumb">q65_max</span><span>/</span><strong>info.json</strong>
  </a>
  <div class="blob-box" role="img" aria-label="lines 23 to 27 of keyboards/keychron/q65_max/info.json: matrix_pins has cols C6, C7, C8, A14, A15, C10, C11, C13, C14, C15, C0, C1, C2, C3, A0, A1 and rows D2, B3, B4, B5, B6, with diode_direction ROW2COL.">
    <div aria-hidden="true">
      <div class="blob-toolbar">
        <div class="blob-toolbar-group">
          <span class="blob-segmented"><span class="active">Code</span><span class="muted">Blame</span></span>
          <span class="blob-meta">80 lines (80 loc) · 2.11 KB</span>
        </div>
        <div class="blob-toolbar-group">
          <span class="blob-segmented"><span>Raw</span><span><svg viewBox="0 0 16 16" fill="currentColor"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg></span><span><svg viewBox="0 0 16 16" fill="currentColor"><path d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"/><path d="M7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.749.749 0 1 1 1.06 1.06l-3.25 3.25a.749.749 0 0 1-1.06 0L4.22 6.78a.749.749 0 1 1 1.06-1.06l1.97 1.969Z"/></svg></span></span>
        </div>
      </div>
      <div class="blob-code scrolled">
        <div class="blob-line"><span>21</span><pre>        <span class="key">"send_string"</span> : <span class="lit">true</span></pre></div>
        <div class="blob-line"><span>22</span><pre>    },</pre></div>
        <div class="blob-line highlighted"><span>23</span><pre>    <span class="key">"matrix_pins"</span>: {</pre></div>
        <div class="blob-line highlighted"><span>24</span><pre style="--wrap-indent: 17ch">        <span class="key">"cols"</span>: [<span class="str">"C6"</span>, <span class="str">"C7"</span>, <span class="str">"C8"</span>, <span class="str">"A14"</span>, <span class="str">"A15"</span>, <span class="str">"C10"</span>, <span class="str">"C11"</span>, <span class="str">"C13"</span>, <span class="str">"C14"</span>, <span class="str">"C15"</span>, <span class="str">"C0"</span>, <span class="str">"C1"</span>, <span class="str">"C2"</span>, <span class="str">"C3"</span>, <span class="str">"A0"</span>, <span class="str">"A1"</span>],</pre></div>
        <div class="blob-line highlighted"><span>25</span><pre style="--wrap-indent: 17ch">        <span class="key">"rows"</span>: [<span class="str">"D2"</span>, <span class="str">"B3"</span>, <span class="str">"B4"</span>, <span class="str">"B5"</span>, <span class="str">"B6"</span>]</pre></div>
        <div class="blob-line highlighted"><span>26</span><pre>    },</pre></div>
        <div class="blob-line highlighted"><span>27</span><pre>    <span class="key">"diode_direction"</span>: <span class="str">"ROW2COL"</span>,</pre></div>
        <div class="blob-line"><span>28</span><pre>    <span class="key">"encoder"</span>: {</pre></div>
      </div>
    </div>
  </div>
</div>
</figure>

the matrix is connected in the QMK-default convention of row2col, so we'll drive the column pins and sense the rows. it kinda sucks that we have so many more pins to drive than to sense, but i guess it makes placing the diodes on the board easier since there's no row-wise staggering to deal with.

it's unfortunate that A14 is taken up by the switch matrix, since it has a secondary function as the SWCLK pin for SWD: so we aren't able to use Humility to debug our hardware bringup with full keyboard functionality without doing some rework :( so I skipped it

## QMK

QMK ("Quantum Mechanical Keyboard") is portable firmware for many input devices (keyboards, mice, MIDI; both AVR and ARM!) and I've used it on my custom keyboards since my very first. it's feature-rich and community driven, but it weighs a lot and i have had issues with some of its shortcomings: for example, since it only sends one key per USB report, it upsets chording on games like osu!mania or Clone Hero[^kbpollrate]; & since matrix scan operations are expensive it's hard to just crank the polling rate up to a high frequency and simultaneously find time to do high update-rate lighting effects without taxing the board's processor.

[^kbpollrate]: see [Keyboard polling rate matters - tokaku](https://youtu.be/heZVmr9fyng) !! it's actually gaming keyboard canon at this point ..

## Hubris

hubris is a message-passing kernel with synchronous IPC: when you pass a message to a task, the sender blocks until the recepient replies. this is pretty cool, because in certain cases a task handoff can look similar to a regular call (plus )

for the purpose of powering some keyboard firmware, it actually fits pretty well: we can have a task for reading the key matrix and queueing key reports, a task for serving reports on USB polls, and a task for reactively updating the RGB matrix based on the keyboard state :D

(diagram showing how the tasks fit together: input does most of the work, and calls "set_reports" on the usb task. additionally, rgb calls "get_matrix" on the input task and also "leds" on the usb task because it needs to show caps lock state)

## aside: out-of-tree hubris applications

<char-callout>

in the course of writing this section i was informed about [exhubris](https://github.com/cbiffle/exhubris), which is basically Hubris except writing an out-of-tree application isn't The Nightmare Zone. i'd unfortunately already written the keyboard firmware by then, but learn from my mistakes!!

</char-callout>

to get a Hubris app started you usually just throw it in the `apps` dir in the monorepo, and then pull in the tasks you need. this is pretty slick if you work at oxide computer on oxide computers, but i'm not really working on a service processor for a compute sled in a rackscale computer; i'm making a keyboard. on my desk for my paws. and i don't really want to maintain a soft-fork of the Hubris monorepo just for keyboard things either, so we are going to need to figure out how to do this out-of-tree.

<!--
to run Hubris out-of-tree without forking the monorepo, there are four main hoops to jump through:

first, the Cargo workspace (`Cargo.toml`): we pull `kern`, `userlib`, `build-util`, and `xtask` directly from `github.com/oxidecomputer/hubris` as git dependencies — specifically _without_ pinning a `rev` in `Cargo.toml`! `idol-runtime` (from `oxidecomputer/idolatry`) depends on those exact same Hubris crates by URL without a `rev`, and Cargo only unifies them into one crate graph if our dependency spec matches and lets `Cargo.lock` do the pinning. we also have to carry a `[patch.crates-io]` override for `ssmarshal` pointing at the fork Hubris expects, and set `default-members = ["lib/*"]` so plain `cargo test` runs host-side unit tests on our pure-Rust crates (`hid`, `keyboard`, `usb-device`) while the embedded binaries stay managed by `xtask`.

second, wrapping `xtask`: Hubris images aren't built with `cargo build` — Hubris's `xtask::dist::package` compiles the kernel and every task separately, lays out MPU memory regions from `app.toml`/`memory.toml`/`chip.toml`, generates Idol IPC stubs and notification masks, and links the whole thing into `final.bin`. we alias `cargo xtask` to a tiny local wrapper (`tools/xtask`) that delegates straight to Hubris's `xtask::dist::package`. the funniest monorepo assumption we have to paper over here is that Hubris's `xtask` expects four linker scripts (`kernel-link.x`, `task-link.x`, `task-rlink.x`, `task-tlink.x`) to live in `./build/` in the working tree — so our wrapper shells out to `cargo metadata`, finds Hubris's `xtask` checkout inside Cargo's git cache, and copies those four `.x` files into `./build/` before building!

third, rolling the minimal system glue that would normally come from the monorepo:
- **`apps/q65-max` (`kernel`):** configures the STM32F401 clock tree (tearing down whatever PLL the DFU ROM left active, spinning up the 16MHz external crystal to 48MHz matching QMK's `mcuconf.h`), enables the GPIO/OTG/SPI1 peripheral clocks, and calls `kern::startup::start_kernel(48_000)`. it also has a `pre_init` hook that cleans up leftover DFU interrupts and checks a reserved 256-byte RAM slot (`0x2000_fffc`) for `0xb007_10ad` so pressing a key combo can reboot straight back into STM32's DFU ROM bootloader without touching a reset button.
- **`tasks/jefe` (priority 0):** Hubris's supervisor task. on Oxide's rack hardware `jefe` handles fault recovery and power sequencing; here it's ~20 lines that handles one IPC (`ENTER_BOOTLOADER`, which writes `0xb007_10ad` and calls `kipc::system_restart()`) and otherwise trusts that our keyboard tasks will simply never crash.
- **`tasks/idle` (priority 4):** literally `loop { cortex_m::asm::wfi(); }` so the CPU sleeps whenever nothing needs running.
- **`chips/stm32f401/` & `boards/q65-max.toml`:** `memory.toml` (256KiB flash, 64KiB SRAM minus the 256-byte `reboot-flag` carve-out), `chip.toml` (MMIO windows for `usb` with IRQ 67, `gpio`/`gpioa`/`gpiob`, `spi1`, and `reboot-flag`), plus an empty `boards/q65-max.toml` just to keep `xtask` happy since we flash over USB DFU with `dfu-util` rather than OpenOCD.

finally, editor tooling (`rust-analyzer`): stock `rust-analyzer` gets totally lost on Hubris repos because every task builds with different `HUBRIS_*` env vars, generated Idol stubs in `OUT_DIR`, and an ARM target. Hubris's `xtask` actually ships `xtask::lsp::run` and `xtask::rust_analyzer::run` helpers to synthesize the right workspace config per `<app.toml>:<task>`, so our wrapper forwards `cargo xtask lsp` and `cargo xtask rust-analyzer`, and pairing that with [vscode-hubris](https://git.t4t.associates/char-slop/vscode-hubris) gets real diagnostics and go-to-definition working across tasks.
-->

- **workspace & git deps (`Cargo.toml`):** pull `kern`, `userlib`, `build-util`, and `xtask` from `oxidecomputer/hubris` by URL *without* `rev` (so Cargo unifies them with `idol-runtime`'s git deps and pins via `Cargo.lock`), carry Hubris's `[patch.crates-io]` override for `ssmarshal`, and set `default-members = ["lib/*"]` so bare `cargo test` tests the pure-Rust crates on the host
- **thin `xtask` wrapper (`tools/xtask`):** delegates to Hubris's `xtask::dist::package` to build the kernel + tasks + MPU layout into `final.bin` — with a hack that uses `cargo metadata` to find Hubris's git checkout and copy `kernel-link.x` / `task-*link.x` into `./build/` where Hubris's `xtask` hardcodes them
- **minimal `kernel` + `jefe` + `idle` + chip/board TOMLs:**
  - `kernel` (`apps/q65-max`): tears down the DFU ROM's PLL, brings the 16MHz HSE crystal up to 48MHz, enables GPIO/OTG/SPI1 clocks, starts Hubris (plus `pre_init` to clean up DFU interrupts and catch `0xb007_10ad` at `0x2000_fffc` to hop back into the ROM DFU bootloader)
  - `jefe` (priority 0): ~20-line supervisor that handles `ENTER_BOOTLOADER` (`0xb007_10ad` + `kipc::system_restart()`)
  - `idle` (priority 4): `loop { cortex_m::asm::wfi(); }`
  - `chips/stm32f401/{chip,memory}.toml` (flash/RAM + `reboot-flag` carve-out + MMIO peripherals/USB IRQ 67) and an empty `boards/q65-max.toml` (since we flash with `dfu-util`)
- **editor tooling:** forward `cargo xtask lsp` and `cargo xtask rust-analyzer <app.toml>:<task>` to Hubris's `xtask`, paired with [vscode-hubris](https://git.t4t.associates/char-slop/vscode-hubris), so `rust-analyzer` understands per-task env vars and generated Idol stubs

## being keyboard firmware

### scanning the matrix

at all times, the keyboard needs to know which keys are pressed. a keyswitch just closes a given electrical connection when pressed down, but since we have ≈70 keyswitches and far less than 70 GPIO pins, we matrix the switches into rows and columns (where each switch connects a row to a column) and figure out which rows and columns are connected together.

we pull all the row pins up high by default (via pull-up resistors) and then to scan each column we drive its pin low. when the low output connects to a row pin, the connection wins over the weak pull-up and it can be sensed as low :D

one caveat: since a switch conducts in both directions, pressing three corners of a rectangle can create a circuitous path through all three switches, implying a fourth 'ghost' key - to avoid this, we interpose a diode between the input and the switch: this way, input current can't flow "backward" along a row/column to find a different switch to route through.

<figure class="key-ghosting">
<div class="ghosting-controls">
  <label class="ghosting-diodes"><input type="checkbox" autocomplete="off"> with diodes</label>
  <label class="ghosting-direction"><input type="checkbox" autocomplete="off"> (pedantic mode)</label>
</div>
<svg viewBox="0 0 480 360" role="img" xmlns="http://www.w3.org/2000/svg">
  <g class="wires">
    <path d="M230 35 V285 M400 35 V285 M170 60 V90 H230 M340 60 V90 H400 M340 190 V220 H400 M170 190 V220 H180 L210 202 M220 220 H230" />
    <path class="continuation" d="M230 12 V35 M400 12 V35 M230 285 V308 M400 285 V308 M75 60 H105 M440 60 H466 M75 190 H105 M440 190 H466" />
  </g>
  <path class="detour" d="M105 60 H170 V90 H230 V285" />
  <path class="detour continuation" d="M230 285 V308" />
  <path class="detour ghost" d="M340 190 V220 H400 V90 H340 V60" />
  <path class="wire-clearance" d="M220 60 Q230 40 240 60 M390 60 Q400 40 410 60 M220 190 Q230 170 240 190 M390 190 Q400 170 410 190" />
  <path class="wires" d="M170 60 H220 Q230 40 240 60 H390 Q400 40 410 60 H440 M105 190 H220 Q230 170 240 190 H390 Q400 170 410 190 H440" />
  <path class="detour ghost" d="M340 60 H240 Q230 40 220 60 H170 M105 190 H220 Q230 170 240 190 H340" />
  <g class="junctions">
    <circle cx="170" cy="60" r="3" />
    <circle cx="340" cy="60" r="3" />
    <circle cx="230" cy="90" r="3" />
    <circle cx="400" cy="90" r="3" />
    <circle cx="170" cy="190" r="3" />
    <circle cx="340" cy="190" r="3" />
    <circle cx="230" cy="220" r="3" />
    <circle cx="400" cy="220" r="3" />
  </g>
  <g class="contacts">
    <circle cx="180" cy="90" r="3" />
    <circle cx="220" cy="90" r="3" />
    <circle cx="350" cy="90" r="3" />
    <circle cx="390" cy="90" r="3" />
    <circle cx="180" cy="220" r="3" />
    <circle cx="220" cy="220" r="3" />
    <circle cx="350" cy="220" r="3" />
    <circle cx="390" cy="220" r="3" />
  </g>
  <g class="diodes diode-only">
    <path class="active" d="M164 71 H176 L170 81 Z M164 81 H176" />
    <path d="M334 71 H346 L340 81 Z M334 81 H346 M334 201 H346 L340 211 Z M334 211 H346 M164 201 H176 L170 211 Z M164 211 H176" />
  </g>
  <path class="arrows low-direction" aria-hidden="true" d="M133 55 L125 60 L133 65 M225 275 L230 267 L235 275" />
  <path class="arrows ghost low-direction" aria-hidden="true" d="M133 185 L125 190 L133 195 M395 157 L400 165 L405 157 M272 55 L280 60 L272 65" />
  <path class="arrows current-direction" aria-hidden="true" d="M125 55 L133 60 L125 65 M225 267 L230 275 L235 267" />
  <path class="arrows ghost current-direction" aria-hidden="true" d="M125 185 L133 190 L125 195 M395 165 L400 157 L405 165 M280 55 L272 60 L280 65" />
  <g class="labels" text-anchor="middle">
    <text x="32" y="54">row</text>
    <text x="32" y="76" class="active-label">(active)</text>
    <text x="32" y="185">row</text>
    <text x="32" y="207" class="active-label ghost">(ghost)</text>
    <text x="32" y="207" class="muted-label diode-only">(inactive)</text>
    <text x="145" y="95" class="active-label">A</text>
    <text x="315" y="95" class="ghost-label">B</text>
    <text x="315" y="225" class="ghost-label">C</text>
    <text x="145" y="225">D</text>
    <text x="145" y="247" class="muted-label">(not held)</text>
    <text x="230" y="334">col</text>
    <text x="230" y="356" class="active-label">(driven)</text>
    <text x="400" y="334">col</text>
    <text x="400" y="356" class="muted-label">(not driven)</text>
  </g>
</svg>
<figcaption>

without diodes, you would encounter a "ghost press" at D when switches A, B, and C are held: the current flows from the column, through A, B, C, then directly into the row (implying D is held when it isn't!).

</figcaption>
</figure>

so, to collect a scan over the entire matrix we just need to iterate every column, drive its pin low, wait a little for electrics to settle, and then sense on all the row pins!

<figure class="key-matrix">
<div class="key-matrix-grid">
  <div class="mcu">microcontroller</div>
  <div class="columns" role="radiogroup" aria-label="driven column">
    <div class="column" data-column="0">
      <label class="pin">col 0 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span><input type="radio" name="key-matrix-column" aria-label="col 0" checked></label>
      <div class="wire"></div>
    </div>
    <div class="column" data-column="1">
      <label class="pin">col 1 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span><input type="radio" name="key-matrix-column" aria-label="col 1"></label>
      <div class="wire"></div>
    </div>
    <div class="column" data-column="2">
      <label class="pin">col 2 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span><input type="radio" name="key-matrix-column" aria-label="col 2"></label>
      <div class="wire"></div>
    </div>
    <div class="column" data-column="3">
      <label class="pin">col 3 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span><input type="radio" name="key-matrix-column" aria-label="col 3"></label>
      <div class="wire"></div>
    </div>
  </div>
  <div class="row" data-row="0">
    <div class="pin">row 0 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span></div>
    <div class="wire"></div>
    <label class="key" data-column="0"><input type="checkbox" aria-label="key at row 0, col 0"></label>
    <label class="key" data-column="1"><input type="checkbox" aria-label="key at row 0, col 1"></label>
    <label class="key" data-column="2"><input type="checkbox" aria-label="key at row 0, col 2"></label>
    <label class="key" data-column="3"><input type="checkbox" aria-label="key at row 0, col 3"></label>
  </div>
  <div class="row" data-row="1">
    <div class="pin">row 1 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span></div>
    <div class="wire"></div>
    <label class="key" data-column="0"><input type="checkbox" aria-label="key at row 1, col 0"></label>
    <label class="key" data-column="1"><input type="checkbox" aria-label="key at row 1, col 1" checked></label>
    <label class="key" data-column="2"><input type="checkbox" aria-label="key at row 1, col 2" checked></label>
    <label class="key" data-column="3"><input type="checkbox" aria-label="key at row 1, col 3"></label>
  </div>
  <div class="row" data-row="2">
    <div class="pin">row 2 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span></div>
    <div class="wire"></div>
    <label class="key" data-column="0"><input type="checkbox" aria-label="key at row 2, col 0"></label>
    <label class="key" data-column="1"><input type="checkbox" aria-label="key at row 2, col 1"></label>
    <label class="key" data-column="2"><input type="checkbox" aria-label="key at row 2, col 2"></label>
    <label class="key" data-column="3"><input type="checkbox" aria-label="key at row 2, col 3"></label>
  </div>
  <div class="row" data-row="3">
    <div class="pin">row 3 <span class="pin-level"><span class="hi">HI</span><span class="lo">LO</span></span></div>
    <div class="wire"></div>
    <label class="key" data-column="0"><input type="checkbox" aria-label="key at row 3, col 0"></label>
    <label class="key" data-column="1"><input type="checkbox" aria-label="key at row 3, col 1"></label>
    <label class="key" data-column="2"><input type="checkbox" aria-label="key at row 3, col 2" checked></label>
    <label class="key" data-column="3"><input type="checkbox" aria-label="key at row 3, col 3"></label>
  </div>
</div>
<figcaption>

a 4×4 row2col key matrix. to scan, we drive each column pin low and sense via the row pins. [^css-diagram]

</figcaption>
</figure>
<script type="module" src="/assets/blog/keyboard-firmware/key-matrix.js"></script>

[^css-diagram]: these are actually CSS-based interactive diagrams :D i really recommend you watch [CSS Clicker Training](https://media.ccc.de/v/39c3-css-clicker-training-making-games-in-a-styling-language) to *actually* learn how to do this but basically the strat is that you can use `:has()` as a kind of "wireless transmission" for CSS selectors (e.g. `#parent:has(#my-input:checked) #child { color: magenta }`) to plumb state from a given input to an arbitrary other element :3

in code, we just put our matrix in a small bitmap (one bit per column in each row - i store it as a `[u16; 5]`) and scanning is pretty easy:

```rust
pub type Matrix = [u16; 5];

pub fn scan() -> Matrix {
  let mut matrix = Matrix::default();
  for (column, col_pin) in COLUMN_PINS.into_iter().enumerate() {
    col_pin.drive_low();
    settle();
    for (row, row_pin) in ROW_PINS.into_iter().enumerate() {
      if row_pin.is_low() {
        matrix[row] |= 1 << column;
      }
    }
    col_pin.release();
  }
  matrix
}

#[inline]
fn settle() {
  // compiles to 3 cycles per count, so this is 10µs at 48MHz
  for _ in 0..160 {
    core::hint::spin_loop();
  }
}

// (elsewhere):
const ROW_PINS: [Pin; 5] = [
  Pin(GPIOD, 2), Pin(GPIOB, 3), Pin(GPIOB, 4), Pin(GPIOB, 5), Pin(GPIOB, 6),
];
const COLUMN_PINS: [Pin; 16] = [
  Pin(GPIOC, 6),  Pin(GPIOC, 7),  Pin(GPIOC, 8),  Pin(GPIOA, 14),
  Pin(GPIOA, 15), Pin(GPIOC, 10), Pin(GPIOC, 11), Pin(GPIOC, 13),
  Pin(GPIOC, 14), Pin(GPIOC, 15), Pin(GPIOC, 0),  Pin(GPIOC, 1),
  Pin(GPIOC, 2),  Pin(GPIOC, 3),  Pin(GPIOA, 0),  Pin(GPIOA, 1),
];
```

we'll also need to eager-debounce the switches at a reasonable cooldown of 5ms or so, since they'll briefly make and break contact several times during a keystroke. but we all learned to do this reflexively from ROBLOX's `BasePart.Touched` events in big '09 anyway, right?

### applying the keymap

what we don't know yet is what a switch in a matrix position _means_. we have to somehow map from "this button is pressed down" into data that goes into a USB report - so here's the plan:

the simplest keymap is a grid matching the switch matrix, with a binding for each position. most bindings are keys to report to the computer, but they can also do things on the keyboard itself: switch layers, control lights, enter the bootloader, etc.

```rust
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Binding {
  Empty,
  /// fall through to the underlying layer
  Transparent,
  Key(Key),
  // consumer control is literally a different HID usage page,
  // so i have it as its own variant here .
  // i use this for media keys so it's "Media"
  Media(Consumer),
  /// momentary layer activation
  Mo(Layer),
  /// toggle layer activation
  Tg(Layer),
  /// key when tapped, layer while held
  TapHold(Key, Layer),
  Bootloader,
}
```

TODO: this should have a wrapping element that just turns it into an alt text desc for screen readers, since this code is basically unreadable

```rust
pub const BASE: Grid = [
  [Media(PlayPause), Key(Escape), Key(Digit1), Key(Digit2), Key(Digit3), Key(Digit4), Key(Digit5), Key(Digit6), Key(Digit7), Key(Digit8), Key(Digit9), Key(Digit0), Key(Minus), Key(Equal), Key(Backspace), Key(Delete)],
  [Key(F19), Key(Tab), Key(Q), Key(W), Key(E), Key(R), Key(T), Key(Y), Key(U), Key(I), Key(O), Key(P), Key(LeftBracket), Key(RightBracket), Key(Backslash), Key(Home)],
  [Key(F20), TapHold(CapsLock, FKey), Key(A), Key(S), Key(D), Key(F), Key(G), Key(H), Key(J), Key(K), Key(L), Key(Semicolon), Key(Apostrophe), Key(Enter), Key(End), XXX],
  [Key(F21), Key(LeftShift), XXX, Key(Z), Key(X), Key(C), Key(V), Key(B), Key(N), Key(M), Key(Comma), Key(Dot), Key(Slash), Key(RightShift), Key(Up), Key(PrintScreen)],
  [Key(F22), Key(LeftControl), Key(LeftGui), Key(LeftAlt), XXX, XXX, XXX, Key(Space), XXX, XXX, Key(RightAlt), Mo(Nav), Key(RightControl), Key(Left), Key(Down), Key(Right)],
];
```

### layers

one grid isn’t quite enough, though. i want to hold a function key to turn WASD into arrow keys or make the number row act as F1–F12. this is where layers come in: alternative bindings that override the base layer when active.

layers usually keep most bindings the same, so defining a whole new grid for a few changes would be tedious. instead, i describe the changes relative to the base layout:

```rust
const NAV: Grid = layer(
  &BASE,
  &[
    (Key(Escape), Key(Grave)),
    (Key(Backspace), Key(Delete)), 
    (Key(Tab), Key(PrintScreen)),
    (Key(W), Key(Up)),
    (TapHold(CapsLock, FKey), Tg(Ext)),
    (Key(A), Key(Left)),
    (Key(S), Key(Down)), 
    (Key(D), Key(Right)),
  ],
);
```

layer is a `const fn` that constructs a new grid with replaced bindings from the underlying grid (& transparent bindings everywhere that there's no replacement). this lets me do "replace W with Up" instead of writing out a whole grid of transparents à la QMK.

when a switch is pressed, we look through the active layers from highest to lowest priority, falling back to the base layout. crucially, we remember the binding we chose until the switch is released. if i hold the nav key, press W for Up, and release nav first, the held key should stay as Up, not suddenly become W again!

### tap-hold

some bindings also depend on timing. my caps lock key sends Caps Lock on tap, but enables the function layer when held for 200ms. until we determine which one happened, later key events may need to wait, since pressing a number means something different if that layer is about to activate.

applying the keymap isn’t quite a stateless lookup, then. we track active layers, remember what each held switch does, and resolve any pending tap/hold decisions. that state lets us produce the set of keyboard keys and media controls to send to the computer.

### talking USB HID

so now we know which keys we want to tell the computer about. how do we do that?

USB has a universal "Human Interface Device" class for physical input devices (keyboards, mice, joysticks, drawing tablets, etc) - so we just have to register one of these and then we can start sending key reports!

since regional settings are within the purview of the operating system, HID doesn't actually send characters.  it sends "Usages" (e.g. the `0x04` value means "the key in the `A` position of a US keyboard" in the `0x07` "Keyboard/Keypad" page). so this is what our "report descriptor" we send on device initialization looks like:

```rust
const KEYBOARD_REPORT_DESCRIPTOR: &[u8] = &[
  USAGE_PAGE,      0x01, // Generic Desktop
  USAGE,           0x06, // Keyboard "Application Usage"
  COLLECTION,      0x01, // Application
    LOGICAL_MIN,   0,
    LOGICAL_MAX,   1,
    REPORT_SIZE,   1,    // 1 bit per usage

    // we report all these mods as keys (non-contiguous with the other range)
    USAGE_PAGE,    0x07, // Keyboard/Keypad
    USAGE_MIN,     0xe0, // LeftControl
    USAGE_MAX,     0xe7, // RightGui
    REPORT_COUNT,  8,
    INPUT,         DATA | VARIABLE,

    // we report all these keys as well (112 bits = 14 bytes)
    USAGE_PAGE,    0x07, // Keyboard/Keypad
    USAGE_MIN,     0x04, // A
    USAGE_MAX,     0x73, // F24
    REPORT_COUNT,  112,
    INPUT,         DATA | VARIABLE,

    // it's standard that you report all the LEDs since you have 1 byte anyway
    USAGE_PAGE,    0x08, // LEDs
    USAGE_MIN,     0x01, // NumLock
    USAGE_MAX,     0x05, // Kana
    REPORT_COUNT,  5,
    OUTPUT,        DATA | VARIABLE,

    // need to pad to a byte; {Num,Caps,Scroll}Lock+Compose+Kana is 5 bits so +3 = 8
    REPORT_COUNT,  3,
    OUTPUT,        CONSTANT,
  END_COLLECTION,
];
```

(in the actual firmware code i build this up from structs and enums and `const fn`s, but it's worse for demonstrating what's going on)

we respond to each poll with a report of which keys are currently held rather than any kind of stream of key down / key up events (the OS will synthesize these UI events from diffing the reports over time). this is nice because it lets us hold less state on the end of the small device.

this report-as-state-snapshot model fits Hubris pretty nicely, because we can just hand the held keys from the keyboard input task to the USB task in one IPC call, rather than executing many cross-task calls or deal with memory lending to send a stream of events.

```rust
// this is called via IPC from the input task
fn set_reports(&mut self, reports: Reports) {
  let prev = core::mem::replace(&mut self.device.reports, reports);
  if reports.keyboard != prev.keyboard {
    self.refresh(Interface::Keyboard);
  }
  if reports.consumer != prev.consumer {
    self.refresh(Interface::Consumer);
  }
}

fn refresh(&mut self, iface: Interface) {
  match &mut self.pending[iface as usize] {
    Pending::InFlight { stale } => *stale = true,
    Pending::Idle => self.send(iface),
  }
}

// this is called when the host polls and grabs the queued packet
fn on_in_complete(&mut self, iface: Interface) {
  let done = core::mem::replace(&mut self.pending[iface as usize], Pending::Idle);
  if let Pending::InFlight { stale: true } = done {
    self.send(iface);
  }
}
```

we also expose a second HID interface (which is why we have `iface` params here) for the "Consumer" usage page (`0x0C`) with a 1-byte report that lets us report `PlayPause` / `VolumeUp` / `VolumeDown` for the rotary encoder:

(TODO: code block with a report descriptor for the consumer endpoint)

#### 6KRO vs NKRO ("boot protocol" vs "report protocol")

the descriptor above gets us "N-key rollover", where we have a 15-byte bitmap (1 modifier byte + 14 bytes for key bits `A..F24`) - since each key has its own bit in the report, you can press every key on the keyboard simultaneously without any problems.

the catch is that a lot of firmware (BIOS/UEFI) doesn't want to ship a full HID descriptor parser, so for mashing F12 at startup we'll need to also implement the hardcoded 8-byte fallback protocol that's defined in the HID spec, the "boot protocol" - this gives us "6-key rollover", because you can only press 6 keys at once. it has:

- 1 byte of modifier bits (`LeftControl`..=`RightGui`)
- 1 reserved byte (`0x00`)
- 6 bytes of held key usages (`[u8; 6]`)

if you use all 6 key usage bytes (by holding 7 non-modifier keys at once) the keyboard should fill all 6 bytes with `0x01` (`ERROR_ROLLOVER`) until something is released.

if a BIOS ever sends us `SET_PROTOCOL(Boot)`, we just squash our normal bitmap down to the predefined protocol format:

```rust
// 8 mod bits + 1 bit per key from `A` to `F24` = 120 bits = 15 bytes
// this is our "NKRO format"
pub struct KeyboardReport(pub [u8; 15]);

impl KeyboardReport {
  pub fn press(&mut self, key: Key) {
    match key as u8 {
      // mods (0xE0 is LeftControl)
      usage @ 0xe0.. => self.0[0] |= 1 << (usage - 0xe0),

      // regular keys
      usage => {
        let bit = usage - 0x04; // we start at `A` which is 0x04
        self.0[1 + usize::from(bit / 8)] |= 1 << (bit % 8);
      }
    }
  }

  // construct a 6KRO "boot protocol" report from our NKRO data:
  pub fn to_boot(&self) -> [u8; 8] {
    let mut report = [0; 8];
    report[0] = self.0[0]; // we can fill the mods byte normally

    let mut slot = 2;
    for bit in 0u8..112 {
      if self.0[1 + usize::from(bit / 8)] & (1 << (bit % 8)) != 0 {
        // if we have more keys than available slots, then
        if slot == 8 {
          report[2..].fill(Key::ERROR_ROLLOVER);
          return report;
        }
        report[slot] = bit + 0x04;
        slot += 1;
      }
    }

    report
  }
}
```

### doing RGB

<!--
my taste in keyboard lighting is pretty specific: i want the board completely dark at rest, except when i press a key it lights up in blue-violet and smoothly fades back out (plus a steady light under Caps Lock when it's active).

on Q65 Max, the under-switch LEDs are driven by two SNLED27351 chips hanging off `SPI1`, each with 192 PWM channels. this is where splitting the firmware into Hubris tasks pays off _so_ hard:

- `usb` runs at **priority 1**
- `input` runs at **priority 2** (every 1ms)
- `rgb` runs at **priority 3** (every 8ms, ~125Hz)

pushing two 192-byte frames over a 3MHz SPI bus takes a bit over a millisecond of wall time — in a single-loop firmware, that's right up against your 1000Hz scan budget! in Hubris, `rgb` can cheerfully chug away on SPI transfers at priority 3 while `input` and `usb` preempt it whenever a 1ms tick or USB interrupt fires. lighting effects literally _cannot_ add input jitter :D

the `rgb` task loop ends up super cosy: every 8ms it asks `usb.is_awake()` whether the host is configured and not suspended. if nobody's looking, it puts the LED drivers into software shutdown and clears any lingering hits; otherwise it grabs the debounced `Matrix` via `input.keys()` and the Caps Lock state via `usb.leds()`:
-->

- reactive per-key lighting: dark at rest, blue-violet fade on press, steady Caps Lock indicator
- two SNLED27351 drivers on `SPI1` (192 PWM channels each; ~1ms+ to push a full frame at 3MHz)
- task priorities (`usb` = 1, `input` = 2 at 1kHz, `rgb` = 3 at ~125Hz / 8ms): `input` and `usb` preempt `rgb` mid-SPI transfer, so lighting can't cause scan/poll jitter
- `rgb` polls `usb.is_awake()` (shuts down drivers + clears hits on suspend) and pulls `input.keys()` + `usb.leds()`

```rust
loop {
  let now = sys_get_timer().now;
  if usb.is_awake() {
    lighting.update(input.keys(), now);
    let frame = lighting.frame(now, usb.leds().is_lit(Led::CapsLock));
    if shown != Some(frame) {
      drivers.show(&frame);
      if shown.is_none() {
        drivers.enable(true);
      }
      shown = Some(frame);
    }
  } else if shown.is_some() {
    drivers.enable(false);
    lighting.clear();
    shown = None;
  }
  sleep_until(now + FRAME_MS);
}
```

<!--
tracking `shown: Option<Frame>` gives us a huge win for free: once the last keypress finishes fading out (~510ms later), `shown == Some(frame)` stays true and we send **zero** SPI traffic while the board sits idle.

for the fade itself, human eyes perceive brightness nonlinearly — linearly ramping PWM duty cycle from `255` down to `0` looks like it hangs bright for ages and then drops off a cliff at the end — so we run the fade value through a `const`-generated CIE 1931 lightness lookup table (ripped straight from QMK :3) so the decay looks buttery smooth.
-->

- diffing against `shown: Option<Frame>` means zero SPI traffic once fades settle
- `const`-generated CIE 1931 lightness LUT (from QMK) so brightness fades look linear to human eyes
