const FACES = ["U", "D", "R", "L", "F", "B"];
const SUFFIXES = ["", "'", "2"];

// A practical random-move 3x3 scramble generator. Consecutive turns never use
// the same face, and opposite faces are kept from repeating in the same axis.
export function generateScramble(length = 20) {
  const moves = [];
  let previousFace = "";
  let previousAxis = "";
  while (moves.length < length) {
    const face = FACES[Math.floor(Math.random() * FACES.length)];
    const axis = "UD".includes(face) ? "y" : "RL".includes(face) ? "x" : "z";
    if (face === previousFace || (axis === previousAxis && "UDRLFB".indexOf(face) > "UDRLFB".indexOf(previousFace))) continue;
    moves.push(face + SUFFIXES[Math.floor(Math.random() * SUFFIXES.length)]);
    previousFace = face;
    previousAxis = axis;
  }
  return moves.join(" ");
}
