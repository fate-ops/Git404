import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "./ui/button";
function ridge(seed: number, height: number) {
  let d = "M0 86";
  for (let x = 0; x < 270; x += 2) {
    const n =
      height +
      6 * Math.sin(x / 14 + seed) +
      4 * Math.cos(x / 8 + seed) +
      2 * Math.sin(x / 3) +
      Math.cos(x * 47) * 2 +
      Math.max(0, x - 211) / 4;
    d += "V" + Math.round(86 - n) + "h2";
  }
  return d + "V86Z";
}
export function Banner() {
  return (
    <section className="banner">
      <svg
        aria-hidden="true"
        viewBox="0 0 270 86"
        preserveAspectRatio="xMaxYMid slice"
        shapeRendering="crispEdges"
      >
        <defs>
          <radialGradient id="night">
            <stop stopColor="#502790" />
            <stop offset="1" stopColor="#18132a" />
          </radialGradient>
        </defs>
        <ellipse cx="162" cy="56" rx="144" ry="86" fill="url(#night)" />
        {Array.from({ length: 98 }, (_, i) => (
          <rect
            key={i}
            x={(i * 83) % 270}
            y={(i * i * 17 + i) % 68}
            width={i % 4 ? 0.6 : 1.1}
            height={i % 4 ? 0.6 : 1.1}
            fill={i % 3 ? "#8054ce" : "#ddcbff"}
          />
        ))}
        {[
          [70, 49],
          [115, 16],
          [219, 25],
          [192, 10],
          [139, 40],
          [239, 9],
          [202, 51],
          [95, 29],
        ].map(([x, y]) => (
          <path
            key={x}
            transform={"translate(" + x + " " + y + ")"}
            fill="#d6bbff"
            d="M0 -2h1v2h2v1H1v2H0V1h-2V0h2z"
          />
        ))}
        {["#553295", "#38206c", "#201539", "#100e1c"].map((fill, i) => (
          <path key={fill} fill={fill} d={ridge(i * 3, 29 - i * 7)} />
        ))}
        <g transform="translate(150 16) scale(1.5)">
          <path
            fill="#7142c3"
            d="M10 2h12v2h4v4h2v4h2v18h-5v-3h-4v-3h-2v3h-2v3h-4v-3h-2v-3H9v3H6v3H2V12h2V8h2V4h4z"
          />
          <path
            fill="#c4a2ff"
            d="M10 2h12v2h4v4h2v4h2v15h-5v-3h-4v-2h-2v3h-2v2h-4v-2h-2v-3H9v3H6v2H2V12h2V8h2V4h4z"
          />
          <path
            fill="#ede1ff"
            d="M10 2h12v2H10v2H8v3H6V4h4zM4 8h2v4H4zM2 12h2v10H2z"
          />
          <path
            fill="#24133f"
            d="M10 10h4v3h-3v3h3v3h-4v-2H7v-5h3zm8 0h4v2h3v5h-3v2h-4v-3h3v-3h-3z"
          />
        </g>
      </svg>
      <div>
        <h1>
          <span>404</span> — Identity Not Found.
        </h1>
        <p>Share code. Fork anything. Stay anonymous.</p>
        <Button asChild>
          <Link href="/new">
            <Plus />
            Create repository
          </Link>
        </Button>
      </div>
    </section>
  );
}
