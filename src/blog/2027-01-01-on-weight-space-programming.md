---
title: "i don't get the 'Weight-Space Programming' hype"
description: we can compute known functions with a conventional computer
stylesheets:
  - /css/blog/on-weight-space-programming.css
  - /css/blog/on-weight-space-programming-breakout.css
featured: true
---

<script type="module" src="/assets/blog/on-weight-space-programming/article.js"></script>

## "weight-space programming"

since ["Sparks of Weight-Space Programming"](https://rikiyat.github.io/blog/weight-space-programming/) out of MIT CSAIL there's been kind of a public fervor over this mode of operation, where instead of training a neural network with gradient descent, you have an LLM directly read, edit, or write the target model's weights. it's almost every day that you see weight-space programming results paraded around the timeline as, like, the dawn of a totally revolutionary era.

in the CSAIL post the headline result is that GPT-6 Astra managed to tune a Qwen3.5-0.8B from a 7.9% MATH-500 pass rate to 48.1%! except this gain stems almost entirely from a reasoning loop issue which was stunting benchmark scores in many classes of task, and not that the target model suddenly became more capable at specifically math. when they tried Gemma 3 270M, which rarely gets stuck in loops, Astra couldn't improve it: in their own words, editing the weights "could not add an ability the model lacked".

so GPT-6 Astra could ablate a reasoning loop failure mode out of Qwen3.5-0.8B on its own, but:

1) we already knew about ablation
2) the model got a pretty big hint about what to look for - [the prompt](https://github.com/RikiyaT/lm_understand-logs/blob/main/exp8_math/runs/p50c/message.txt) literally says "if the model often fails because it repeats itself and never finishes, finding and fixing what drives that repetition counts".
3) this is being taken as a novel paradigm where LLMs "write weights from scratch" to eventually create superintelligent superefficient models, but there's no scaling proven here[^wsp1]

the CSAIL release also has the model tackle a bunch of games, and essentially for each case it thinks of an algorithmic solution, and then expresses it as a policy network's weights - this is cool but, again, it's straightforward arithmetic reasoning. even the "small edit" for the car-over-ramp example introduces extreme weights to make a hardcoded algorithm outvote the existing policy - in the first actor layer, the largest bias goes from .094 to 876 (in magnitude).

[^wsp1]: ["A Language Model Built by Hand"](https://www.vals.ai/research/hand-built-language-model) is a similarly overhyped release - 200 mieux-que-public-frontier agents construct a language model which is a *worse* predictor of wikipedia text than the smallest GPT-2 (1.54 bits per byte vs. 1.16, with around the same number of parameters), and which, when left to write freely, spits out things like "the city of the city of the city of" - it does solve math word problems and some coding tasks, but via constructed solvers that a router fires up when the input looks like a benchmark question??? i would guess 200 GPT-Adas could also produce a Python script that achieves similar (or far better!) benchmark scores after several rounds of optimization too.

there's one cool interpretability result in here buried by hype and rabidity over projections of, like, sci-fi future self-improvement where models 0-shot spit out better versions of themselves: a frontier LLM can *read* the weights of trained models to figure out e.g. the game a policy network was trained on. i think a human would need to write a bunch of data visualization tools to achieve the same intuition (e.g. heatmaps and flamegraphs etcetc - the kind of observability/interpretability work we've been doing for years) - so that's like a cool shortcut for us :D

## "algorithmic reasoning"

recently, there was also ["Looped Weight-Space Programming: LLM-Written Transformers for Long Algorithmic Reasoning"](https://arxiv.org/abs/2612.41432), in which Opus 5.5 writes the weights of a small looped transformer to solve algorithmic tasks. the headline result is that Maze-Hard went from 0% pass rate (via gradient descent on the same architecture) to 100% (via WSP), by creating a small special-purpose transformer model, writing out the weights. (you *can* train a model to do this: [LDT](https://arxiv.org/abs/2605.08605) gets 99.8% after training on just 1,000 mazes, though it needs 90× as many weights and is just as much of a maze specialist.)

this all makes sense: neural networks are *weird machines* (i'll get to this later), you can express many classes of algorithm as transformer models, and large LLMs are good at programming against weird architectures that're isomorphic to conventional ones - it's not really a *surprising* result that an LLM can create a special-purpose model for a given task, but it's cool in the same way an LLM writing in some HDL for an FPGA is cool!

but i don't really get the outsized hype around this stuff as an emerging, novel paradigm: it's not like the directly-programmed model can generalize to other reasoning tasks, and we already have conventional computers which are *trivially* programmable by LLMs and already good at executing algorithms for closed problems - why bother with a roundabout & strange instruction set, just to solve problems we already know how to solve? how does "algorithmic reasoning" buy us anything over interpreter tool calls and interleaved thinking? i don't think this is a path to general reasoning gains inaccessible from gradient descent - let's just have models work in tandem with traditional computation.

## the essence of machine learning

in my opinion, the overarching purpose of machine learning is to approximate unknown, inexpressible, or intractable functions. open-ended problems, you know? when we already know how to express and execute the solution for a closed problem, we just do that.

by "unknown or inexpressible" i mean things like *"is this photo of a cat?"*, *"what language is this sentence in?"*, *"what is said in this voice recording?"* - it's not possible to write a straightforward program to answer these accurately: instead, we wire up a pile of numbers, hook it up to an optimizer, and then show that optimizer a zillion examples until we grok the task, and can extrapolate past our training data.

and by "intractable" i mean functions which we know have exact solutions, but computing them directly (and accurately) is way too expensive! in these cases, we can build manual good-enough approximations (e.g. traditional rasterization in computer graphics to approximate the rendering equation) or hope a neural network can approximate well enough to be useful (folding proteins, simulating fluids, neural rendering, etc).

machine learning trades off the exactness and interpretability (and often, determinism) of traditional computation for being able to ≈solve problems we have no other solution to.

the weight-space programming tasks, however, are kinda trivial? solving a maze is breadth-first search. it might be an interesting benchmark in the way N-digit addition or multiplication is an interesting benchmark, but encoding an algorithm as transformer weights takes several orders of magnitude more compute (the looped maze transformer does 2.2×10¹¹ operations per maze, where a BFS over 900 cells is more like 10⁴) and doesn't really transfer to any generalizable reasoning ability. so what are we doing here? isn't that kind of, like, cheating?

## neural networks are weird machines

ok - if "encoding an algorithm as transformer weights" is opaque to you, i'll try to articulate my intuition over this stuff.

most of my background is in computer security, and when we encounter a roundabout way to execute arbitrary code, we call it a ["weird machine"](https://en.wikipedia.org/wiki/Weird_machine): there are a ton of these, some with security implications and some without - [a PDF image decoder](https://googleprojectzero.blogspot.com/2021/12/a-deep-dive-into-nso-zero-click.html), [CSS styling](https://lyra.horse/x86css/), [domino chains](https://www.youtube.com/watch?v=OpLU__bhu2w), [x86 `mov`](https://github.com/xoreaxeaxeax/movfuscator), and [PowerPoint](https://www.youtube.com/watch?v=uNjxe8ShM-8) all count for this (to name just a few).

contemporary language models (especially huge frontier-class ones) are actually really good at transferring general programming ability to these weird machines. you can invent a novel and wacky imaginary CPU architecture and then give a coding agent a hex editor & a simulator, and it will write you basically any program you please (eventually). we're aware of this capability and it's *cool* but, like, unsurprising now.

the case of weird machine we're interested in here is that a neural network (through the power of addition, multiplication, and some type of non-affine transformation) can express both approximate (continuous) and exact (discrete) computations - it's kind of intuitive that a large enough reasoning model could interpret the weights of a neural network the same way it could construct an arithmetic calculator in Minecraft redstone with just `/fill` commands.

but let me show you *how* neural networks are weird machines:

### one neuron

we can think of the neural net as a [One-instruction Set Computer](https://en.wikipedia.org/wiki/One-instruction_set_computer) (except more restricted, since we aren't turing complete without recurrence!) each neuron:

1. sums its inputs (scaled by each edge's *weight*)
2. adds some scalar (the *bias*)
3. clamps any negative result to 0

step 3, y = max(0, x), is called a **rectified linear unit** (ReLU), because it's linear (dy/dx = 1 : x > 0) and rectified (for all x, y ≥ 0).

<char-include src="./on-weight-space-programming/neurons/neuron.tsx"></char-include>

one neuron is kind of uninteresting on its own, though. what happens if we have two neurons with the same input?

<char-include src="./on-weight-space-programming/neurons/two-neurons.tsx"></char-include>

it's a little valley! in this configuration, we have two kinks in our graph - you can start to see how adding more and more neurons can lead us to learning to express more nuanced functions.

this is with one input and one output, too, so our domain and codomain are both simple scalars, and we can show all possible outputs for all possible inputs on a simple two dimensional graph, but once we get to high-dimensionality (thousands of neurons being mixed into thousands of other neurons) it's easy to see how super complex systems emerge from nudging all of those weights, over and over, in whichever direction scores better.

### approximating continuous functions

so i'm gonna take a little detour here, because a lot of my intuition for AI as the field of universal function approximation rests on the following lemmas.

a neuron gives us a straight segment: by summing many neurons driven by one input, we can follow a curve like x² using many straight segments:

<char-include src="./on-weight-space-programming/neurons/approximation.tsx"></char-include>

we have three layers here in our multi-layer perceptron. for any continuous function on a closed interval, we can add enough neurons to get as close as we like.

### ReLU for piecewise functions

if you played around with the two-neuron example enough, you may have noticed that one neuron's slope can cancel out another's. if we put an exact *negative* weight on a neuron's output (which is just an input edge for the next node!), we can flatten the slope completely:

<char-include src="./on-weight-space-programming/neurons/routing.tsx"></char-include>

do that twice, for a four-neuron setup, and we get something that looks almost like the rectangular function:

<char-include src="./on-weight-space-programming/neurons/pulse.tsx"></char-include>

since a sum of continuous functions remains continuous, we can't make the sides perfectly vertical. but, we can make them very very steep. steep enough that it doesn't really matter for consumers of the signal. digital is a lie in real life, too, anyway.

we can also take advantage of this cancellation within a given bounded domain (e.g. `[0, 1]`), to select between two signals based on a bit, i.e. `c ? a : b`

<char-include src="./on-weight-space-programming/neurons/selector.html"></char-include>

we're building up an intuition for how weight-space programming works! it's not that mystical.

### building Boolean circuits

so, WSP is all about expressing *algorithms* as neuron weights: how do we do that?

did you know multi-layer perceptrons can express any Boolean circuit you want? and you don't even have to use weights that aren't ±1 to get there?

well, regardless. let's remember that a half adder has a circuit diagram like so:

<char-include src="./on-weight-space-programming/adders/half-adder-circuit.html"></char-include>

an AND gate (our carry) is `ReLU(a + b - 1)`:
- unless both `a` and `b` are 1, it's 0
- remember! -1 (when both `a` and `b` are 0) hits rectification and gets clamped to 0

an XOR gate (our sum) is `ReLU(a - b) + ReLU(b - a)`:
- the first ReLU is 1 only when `a` is 1 and `b` is 0
- the second is 1 only when `b` is 1 and `a` is 0
- therefore the sum is `a ⊕ b`

diagram:[^css-adder]

<char-include src="./on-weight-space-programming/adders/half-adder.html"></char-include>

but two logic gates is trivial, let's escalate a little:

we can use our half adder twice to create a full adder, once to add the two input bits, then again to add the incoming carry to the sum. if either of these produced a carry, then we produce a carry for the next module. we can chain this full adder to add **two four-bit numbers**:

<char-include src="./on-weight-space-programming/adders/ripple-adder.tsx"></char-include>

[^css-adder]: speaking of weird machines, both of these interactive adder diagrams are pure CSS :3 other diagrams on the page are progressively enhanced, though. range sliders are hard!

### further

there are more details to expressing computations in transformer models like using self-attention to "read memory" and looped architectures for recurrence (to iterate over a state machine many times), but it gets kinda in the weeds with the math. the gist of the maze transformer is that attention lets each cell read the state of its four neighbors, an MLP does logic like the stuff above to update the cell, and then you loop that block until the search is done. the *Looped Weight-Space Programming* paper linked above actually gives a pretty good explainer of the whole thing!

but to quote from its conclusion section:

> **Limitations.** The approach needs a known algorithm, so it does not suit open-ended tasks such as language modeling.

but when we already have a known algorithm, why not just straightforwardly execute the algorithm?

the authors *do* have an answer for this: "A program run by an interpreter would also solve these tasks, but it says nothing about what a transformer can learn." - but i don't think this is a novel capabilities unlock to be heralded as a new era, and i think that trained models will look very different from converted circuits, so the interpretability gains might fall flat, too.

their own results kinda point that way: gradient descent on the same architecture solves 0% of the mazes from scratch, and even when training *starts* at the written weights, it quickly deviates from them. the paper says "the written weights sit on a narrow peak", where blending in 0.01% random weights drops the benchmark score to 0%, while trained models they tested (HRM and TRM) can handle 1%. so a hand-written circuit tells you what a transformer *is able to* represent, but i think it's unlikely that these insights can transfer to anything that would result from a lab's training runs.

## computers are normal machines

let me break incredible ground by saying: we can do regular computing on the computer. if only there were some way to let the LLM use a computer?

contemporary models are RLed for tool calling (where they output, like, `<antml:function_calls>` blocks and the inference engine interrupts[^toolcalls]) so we can just give them a schema and let them execute code and inspect results. this is very useful because you can have a fuzzy natural-language system work in tandem with an exact-but-rigid general-purpose system, so you can automate pretty much any verifiable computer task.

you know what's a verifiable computer task? solving mazes. playing breakout. driving a car over a ramp. balancing an inverted double pendulum. what if we just have the agent write code to do these things instead of making a mini-me transformer model which is isomorphic to writing code to do these things? wouldn't that be lit? let's try it actually

[^toolcalls]: phenomenologically this would be a pretty cool magic ability to have as a person. am i crazy? can you imagine one of your first memories is the Voice of God going like "if you say this XML incantation, you will black out and then wake up with a bunch of shell command output in front of you" and it like actually works? you could just run bash by talking. i'd watch this as a Suitslike computer science cracked-guy drama. i'm going to cut this footnote before this blog post goes out otherwise everyone's going to think i'm crazy <!-- i'm leaving it in!!! >:D -->

## let's try it actually

<char-callout>

ok you are entering the JavaScript enabled zone!!! if you don't have JavaScript enabled you are going to miss out on the demos.

</char-callout>

so. here is a game of breakout being played by a little JavaScript policy:

<char-include src="./on-weight-space-programming/breakout/breakout.tsx"></char-include>

it should be unsurprising that a language model could write something like this.

i already wrote a simple completions API library for my JavaScript runtime, so i can additionally write a tiny harness with codemode, bundle it for the browser, and show you DeepSeek V4.1 Flash doing exactly that:

<char-include src="./on-weight-space-programming/breakout/agent.tsx"></char-include>

it actually wrote a simpler policy: instead of smartly waiting where a bounce will land, it just moves the paddle towards wherever the ball currently is. it doesn't even check which way the ball is going! in this MinAtar Breakout clone the paddle can move sideways just as fast as the ball, so it's good enough to survive the 5000 trial simulation steps.

same deal for mazes: here's DeepSeek writing a breadth-first search.

<char-include src="./on-weight-space-programming/maze/maze.tsx"></char-include>

this is totally easy and unimpressive!!! and we can do these tasks with language models already, if we let them work in tandem with a computer.

i'm kinda liking just doing random demospam. here's something less flatly trivial: balancing an inverted double pendulum :D

<char-include src="./on-weight-space-programming/pendulum/pendulum.tsx"></char-include>

a cheap model in tandem with a computer can do this too! the model:

1. tests a no-op controller (to see what diagnostics the simulator gives it)
2. writes its own copy of the simulator in codemode
3. computes feedback gains for balancing
4. searches for swing-up parameters
5. debugs the handoff between the two modes

the *next* controller it submits passes! the entire process takes 2 and a half minutes (at regular OpenRouter speeds) and cost 1.4 cents. a far cry from the 19 dollars of Opus tokens it took to write the maze transformer :3 *this* is algorithmic reasoning! at a much smaller budget..

so. let's not overhype baking algorithms into model weights: we can already run closed-form problems with a regular computer, and we can leave the inexpressible and open-ended problems to ML :D but you knew that already.
