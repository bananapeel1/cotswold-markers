/** The drawn hand that shows where to tap. Its fingertip sits on the point it is placed at. */
export default function TapHand({ how }: { how: "hint" | "press" }) {
  return (
    <span className={`p-hand ${how}`} aria-hidden="true">
      <svg viewBox="0 0 100 150" width="100" height="150">
        <path className="cuff" d="M33 121 Q58 113 84 118 L90 150 L34 150 Z" />
        <path
          className="skin"
          d="M31 18 C31 5 47 4 48 17 L49 60 C52 53 62 54 63 62 L64 67 C67 61 76 62 77 70 L78 75 C81 70 90 72 90 80 C91 92 90 104 85 119 C70 126 50 127 36 122 C30 112 21 101 13 91 C6 82 15 73 24 80 L32 87 Z"
        />
        <path className="line" d="M49 60 L49.5 78 M63.500 66 L64 81 M77.500 75 L77.500 86 M35 13 C37 9 43 9 44 14" />
      </svg>
    </span>
  );
}
