import type { State } from "./minatar-game.ts";

export function boardRenderer(board: Element) {
  const ballGlyph = board.querySelector<SVGRectElement>(".breakout-ball")!;
  const trailGlyph = board.querySelector<SVGRectElement>(".breakout-trail")!;
  const paddleGlyph = board.querySelector<SVGRectElement>(".breakout-paddle")!;
  const brickGlyphs = Array.from(board.querySelectorAll(".breakout-brick"));

  return (state: State) => {
    ballGlyph.setAttribute("x", String(state.ballX));
    ballGlyph.setAttribute("y", String(state.ballY));
    trailGlyph.setAttribute("x", String(state.lastX));
    trailGlyph.setAttribute("y", String(state.lastY));
    paddleGlyph.setAttribute("x", String(state.paddle));
    brickGlyphs.forEach((glyph) => {
      glyph.toggleAttribute(
        "data-present",
        !!state.bricks[+(glyph as SVGElement).dataset.index!],
      );
    });
  };
}
