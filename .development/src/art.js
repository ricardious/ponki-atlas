const mark =
  '<svg width="29" height="23" viewBox="0 0 29 23" fill="var(--red)"><path d="M5 17L24 6" stroke="var(--red)" stroke-width="2"/><circle cx="5" cy="17" r="4"/><circle cx="24" cy="6" r="4" fill="var(--nav)" stroke="var(--red)" stroke-width="2"/></svg>';
const networkArt = `<path d="M12 59 53 33 99 55 143 28 M53 33V9 M99 55V85 M12 59 55 82 99 55 M53 33 96 8 143 28V72L99 98" stroke-dasharray="3 3" opacity=".55"/>
<path d="M12 59 53 33 99 55 143 28M53 33V9 M99 55V85"/>
${[
  [12, 59],
  [53, 33],
  [99, 55],
  [143, 28],
  [99, 85],
  [53, 9],
  [55, 82],
  [96, 8],
]
  .map(
    ([x, y], i) =>
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      (i < 4 ? 4 : 2.5) +
      '" fill="' +
      (i === 1 ? "currentColor" : "var(--face)") +
      '"/>',
  )
  .join("")}
<circle cx="53" cy="33" r="10" opacity=".45"/>`;
const booksArt = [34, 17, 0]
  .map(
    (y, i) => `<g transform="translate(0 ${y})">
 <path d="M24 32 80 6 134 31 134 40 78 66 24 41Z" fill="var(--face)"/>
 <path d="M24 32 80 6 134 31 78 57Z" fill="currentColor" fill-opacity="${i == 2 ? 0.16 : 0.04}"/>
 <path d="M78 57V66M82 60 130 37 M34 28 88 52" opacity=".7"/></g>`,
  )
  .join("");
export { mark, networkArt, booksArt };
